'use strict';
const mongoose = require('mongoose');
const { z } = require('zod');
const ApiError = require('../../errors/ApiError');
const env = require('../../config/env');
const { ContactEnquiry, JobApplication, MediaAsset } = require('../../models');
const { runAuditedMutation } = require('../../services/admin.service');
const cloudinary = require('../../services/cms/cloudinary.service');

function meta(req) { return { ipAddress: req.ip, userAgent: req.headers['user-agent'] || null }; }
function safeInt(v, f) { const n = parseInt(v,10); return Number.isFinite(n)&&n>0?n:f; }
function assertObjectId(id) { if (!mongoose.isValidObjectId(id)) throw ApiError.badRequest('Invalid id'); }
const enquiryUpdateSchema = z.object({ status: z.enum(['new','read','replied','archived']).optional(), replyNotes: z.string().trim().max(5000).optional() }).strict().refine(v => v.status !== undefined || v.replyNotes !== undefined, { message: 'No valid fields to update' });
const applicationUpdateSchema = z.object({ status: z.enum(['new','reviewing','rejected','hired']).optional(), replyNotes: z.string().trim().max(5000).optional() }).strict().refine(v => v.status !== undefined || v.replyNotes !== undefined, { message: 'No valid fields to update' });
const documentAccessSchema = z.object({ expiresIn: z.coerce.number().int().min(30).max(300).optional().default(300) }).strict();

async function list(Model, req, extra={}) {
  const page=Math.max(1,safeInt(req.query.page,1)); const limit=Math.min(100,Math.max(1,safeInt(req.query.limit,20))); const skip=(page-1)*limit;
  const filter={ deletedAt: { $in:[null,undefined] }, ...extra };
  if (req.query.status) filter.status=req.query.status;
  const [items,total]=await Promise.all([Model.find(filter).sort({createdAt:-1}).skip(skip).limit(limit), Model.countDocuments(filter)]);
  return { items, total, page, totalPages: Math.ceil(total/limit) };
}

exports.listEnquiries = async (req,res,next)=>{ try{ res.json(await list(ContactEnquiry, req)); } catch(e){ next(e);} };
exports.updateEnquiry = async (req,res,next)=>{ try{
  assertObjectId(req.params.id);
  const item=await ContactEnquiry.findById(req.params.id); if(!item||item.deletedAt) throw ApiError.notFound('Enquiry not found');
  const before={status:item.status, replyNotes:item.replyNotes};
  const data=enquiryUpdateSchema.parse(req.body);
  const updated=await runAuditedMutation({adminId:req.user._id,adminEmail:req.user.email,action:'CMS_ENQUIRY_UPDATE',targetId:item._id,targetEmail:item.email,details:{before,after:data},...meta(req)}, async()=>{ Object.assign(item,data); await item.save(); return item; });
  res.json({item:updated});
} catch(e){ next(e);} };

exports.deleteEnquiry = async (req,res,next)=>{ try{
  assertObjectId(req.params.id);
  const item=await ContactEnquiry.findById(req.params.id); if(!item||item.deletedAt) throw ApiError.notFound('Enquiry not found');
  await runAuditedMutation({adminId:req.user._id,adminEmail:req.user.email,action:'CMS_ENQUIRY_DELETE',targetId:item._id,targetEmail:item.email,details:{subject:item.subject},...meta(req)}, async()=>{ item.deletedAt = new Date(); await item.save(); return {deleted:true}; });
  res.json({ok:true});
} catch(e){ next(e);} };

exports.listApplications = async (req,res,next)=>{ try{ res.json(await list(JobApplication, req)); } catch(e){ next(e);} };
exports.updateApplication = async (req,res,next)=>{ try{
  assertObjectId(req.params.id);
  const item=await JobApplication.findById(req.params.id); if(!item||item.deletedAt) throw ApiError.notFound('Application not found');
  const before={status:item.status, replyNotes:item.replyNotes};
  const data=applicationUpdateSchema.parse(req.body);
  const updated=await runAuditedMutation({adminId:req.user._id,adminEmail:req.user.email,action:'CMS_APPLICATION_UPDATE',targetId:item._id,targetEmail:item.email,details:{before,after:data},...meta(req)}, async()=>{ Object.assign(item,data); await item.save(); return item; });
  res.json({item:updated});
} catch(e){ next(e);} };

exports.deleteApplication = async (req,res,next)=>{ try{
  assertObjectId(req.params.id);
  const item=await JobApplication.findById(req.params.id); if(!item||item.deletedAt) throw ApiError.notFound('Application not found');
  await runAuditedMutation({adminId:req.user._id,adminEmail:req.user.email,action:'CMS_APPLICATION_DELETE',targetId:item._id,targetEmail:item.email,details:{job:item.job,resumeMediaId:item.resumeMediaId||null},...meta(req)}, async()=>{ item.deletedAt = new Date(); await item.save(); return {deleted:true}; });
  res.json({ok:true});
} catch(e){ next(e);} };

async function findCvDocument(id) {
  assertObjectId(id);
  const media = await MediaAsset.findOne({
    _id: id,
    visibility: 'private',
    storageProvider: 'cloudinary',
    pendingDeletion: { $ne: true },
    deletedAt: { $in: [null, undefined] },
  });
  if (!media) throw ApiError.notFound('CV document not found');

  // Prevent IDOR against any other private asset: only CVs attached to a live
  // application are reachable through these endpoints.
  const application = await JobApplication.findOne({
    resumeMediaId: media._id,
    deletedAt: { $in: [null, undefined] },
  }).select('email job');
  if (!application) throw ApiError.notFound('CV document not found');

  return { media, application };
}

// Admin-only action: authorization has already been enforced by cms.routes.js.
exports.getDocumentAccessUrl = async (req,res,next)=>{ try{
  const { expiresIn } = documentAccessSchema.parse(req.body || {});
  const { media, application } = await findCvDocument(req.params.id);
  const access = await runAuditedMutation({
    adminId: req.user._id,
    adminEmail: req.user.email,
    action: 'CV_VIEW',
    targetId: media._id,
    targetEmail: application.email,
    details: { applicationId: application._id, expiresIn },
    ...meta(req),
  }, () => cloudinary.getSignedAccessUrl({
    storageKey: media.storageKey,
    mimeType: media.mimeType,
    expiresIn,
  }));

  res.set('Cache-Control', 'no-store');
  res.set('Referrer-Policy', 'no-referrer');
  res.json({ url: access.url, expiresAt: access.expiresAt });
} catch(e){ next(e);} };

exports.deleteDocument = async (req,res,next)=>{ try{
  const { media, application } = await findCvDocument(req.params.id);
  await runAuditedMutation({
    adminId: req.user._id,
    adminEmail: req.user.email,
    action: 'CV_DELETE',
    targetId: media._id,
    targetEmail: application.email,
    details: { applicationId: application._id },
    ...meta(req),
  }, async () => {
    try {
      await cloudinary.deleteAsset({ storageKey: media.storageKey });
    } catch (err) {
      media.pendingDeletion = true;
      await media.save();
      throw err;
    }
    media.deletedAt = new Date();
    media.pendingDeletion = false;
    await media.save();
    return { deleted: true };
  });

  res.json({ ok: true });
} catch(e){ next(e);} };

exports.listMedia = async (req,res,next)=>{ try{
  const page=Math.max(1,safeInt(req.query.page,1)); const limit=Math.min(100,Math.max(1,safeInt(req.query.limit,20))); const skip=(page-1)*limit;
  const filter={ visibility: 'public', deletedAt: { $in:[null,undefined] } }; if(req.query.folder) filter.folder=req.query.folder;
  const [items,total]=await Promise.all([MediaAsset.find(filter).sort({createdAt:-1}).skip(skip).limit(limit), MediaAsset.countDocuments(filter)]);
  res.json({items,total,page,totalPages:Math.ceil(total/limit)});
} catch(e){ next(e);} };

exports.revalidate = async (req,res,next)=>{ try{
  const tags = Array.isArray(req.body?.tags)
    ? req.body.tags
        .filter(t => typeof t === 'string' && t.length <= 64 && !/[\r\n\t]/.test(t))
        .map(t => t.trim())
        .filter(Boolean)
        .slice(0, 50)
    : [];
  const secret = process.env.CMS_REVALIDATE_SECRET;
  // FRONTEND_URL overrides APP_URL; env.appUrl carries the normalized CORS_ORIGIN fallback.
  const nextUrl = process.env.FRONTEND_URL || process.env.APP_URL || env.appUrl;
  const forwarded = { attempted: false, ok: false };

  // Optional integration: forward tags to a Next.js revalidation endpoint when configured.
  // Safe by default (no-op when not configured). No secrets are returned.
  if (secret && nextUrl) {
    forwarded.attempted = true;
    try {
      const endpoint = new URL('/api/revalidate', nextUrl).toString();
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-cms-revalidate-secret': secret },
        body: JSON.stringify({ tags }),
        signal: AbortSignal.timeout(5000),
      });
      forwarded.ok = resp.ok;
      forwarded.status = resp.status;
    } catch {
      forwarded.ok = false;
      forwarded.error = 'request_failed';
    }
  }

  const note = forwarded.attempted && !forwarded.ok
    ? 'Revalidation forwarding failed. Check frontend revalidation configuration.'
    : secret && nextUrl
      ? 'Revalidation request attempted for configured frontend endpoint.'
      : 'Revalidation endpoint accepted tags. Configure FRONTEND_URL/APP_URL and CMS_REVALIDATE_SECRET to forward to Next.js.';

  res.status(202).json({ ok: true, tags, forwarded, note });
} catch(e){ next(e);} };
