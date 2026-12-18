'use strict';
const mongoose = require('mongoose');
const { z } = require('zod');
const ApiError = require('../../errors/ApiError');
const { ContactEnquiry, JobApplication, MediaAsset } = require('../../models');
const { runAuditedMutation } = require('../../services/admin.service');

function meta(req) { return { ipAddress: req.ip, userAgent: req.headers['user-agent'] || null }; }
function safeInt(v, f) { const n = parseInt(v,10); return Number.isFinite(n)&&n>0?n:f; }
function assertObjectId(id) { if (!mongoose.isValidObjectId(id)) throw ApiError.badRequest('Invalid id'); }
const enquiryUpdateSchema = z.object({ status: z.enum(['new','read','replied','archived']).optional(), replyNotes: z.string().trim().max(5000).optional() }).strict().refine(v => v.status !== undefined || v.replyNotes !== undefined, { message: 'No valid fields to update' });
const applicationUpdateSchema = z.object({ status: z.enum(['new','reviewing','rejected','hired']).optional(), replyNotes: z.string().trim().max(5000).optional() }).strict().refine(v => v.status !== undefined || v.replyNotes !== undefined, { message: 'No valid fields to update' });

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

exports.listApplications = async (req,res,next)=>{ try{ res.json(await list(JobApplication, req)); } catch(e){ next(e);} };
exports.updateApplication = async (req,res,next)=>{ try{
  assertObjectId(req.params.id);
  const item=await JobApplication.findById(req.params.id); if(!item||item.deletedAt) throw ApiError.notFound('Application not found');
  const before={status:item.status, replyNotes:item.replyNotes};
  const data=applicationUpdateSchema.parse(req.body);
  const updated=await runAuditedMutation({adminId:req.user._id,adminEmail:req.user.email,action:'CMS_APPLICATION_UPDATE',targetId:item._id,targetEmail:item.email,details:{before,after:data},...meta(req)}, async()=>{ Object.assign(item,data); await item.save(); return item; });
  res.json({item:updated});
} catch(e){ next(e);} };

exports.listMedia = async (req,res,next)=>{ try{
  const page=Math.max(1,safeInt(req.query.page,1)); const limit=Math.min(100,Math.max(1,safeInt(req.query.limit,20))); const skip=(page-1)*limit;
  const filter={ visibility: 'public' }; if(req.query.folder) filter.folder=req.query.folder;
  const [items,total]=await Promise.all([MediaAsset.find(filter).sort({createdAt:-1}).skip(skip).limit(limit), MediaAsset.countDocuments(filter)]);
  res.json({items,total,page,totalPages:Math.ceil(total/limit)});
} catch(e){ next(e);} };

exports.revalidate = async (req,res,next)=>{ try{
  const tags = Array.isArray(req.body?.tags) ? req.body.tags.filter(t=>typeof t==='string').map(t=>t.trim()).filter(Boolean).slice(0,50) : [];
  const secret = process.env.CMS_REVALIDATE_SECRET;
  const nextUrl = process.env.FRONTEND_URL || process.env.APP_URL;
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
      });
      forwarded.ok = resp.ok;
      forwarded.status = resp.status;
    } catch {
      forwarded.ok = false;
      forwarded.error = 'request_failed';
    }
  }

  res.status(202).json({
    ok: true,
    tags,
    forwarded,
    note: secret && nextUrl
      ? 'Revalidation request attempted for configured frontend endpoint.'
      : 'Revalidation endpoint accepted tags. Configure FRONTEND_URL/APP_URL and CMS_REVALIDATE_SECRET to forward to Next.js.',
  });
} catch(e){ next(e);} };
