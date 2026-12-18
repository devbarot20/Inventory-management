'use strict';

const crypto = require('crypto');
const mongoose = require('mongoose');
const ApiError = require('../../errors/ApiError');
const { SiteSettings } = require('../../models');
const { runAuditedMutation } = require('../admin.service');
const { getResource } = require('./cms.resources');

function assertObjectId(id) {
  if (!mongoose.isValidObjectId(id)) throw ApiError.badRequest('Invalid id');
}

function safeInt(v, fallback) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

async function list(resourceName, query = {}) {
  const cfg = getResource(resourceName);
  if (!cfg) throw ApiError.notFound('CMS resource not found');
  const page = Math.max(1, safeInt(query.page, 1));
  const limit = Math.min(100, Math.max(1, safeInt(query.limit, 20)));
  const skip = (page - 1) * limit;
  const filter = {};
  if (query.status) filter.status = query.status;
  if (cfg.legal && query.type) filter.type = query.type;
  filter.deletedAt = { $in: [null, undefined] }; // never expose soft-deleted by default
  if (query.search) {
    const s = String(query.search).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ title: { $regex: s, $options: 'i' } }, { name: { $regex: s, $options: 'i' } }, { slug: { $regex: s, $options: 'i' } }, { question: { $regex: s, $options: 'i' } }];
  }
  const [items, total] = await Promise.all([
    cfg.model.find(filter).sort({ sortOrder: 1, createdAt: -1 }).skip(skip).limit(limit),
    cfg.model.countDocuments(filter),
  ]);
  return { items, total, page, totalPages: Math.ceil(total / limit) };
}

async function getById(resourceName, id) {
  const cfg = getResource(resourceName);
  if (!cfg) throw ApiError.notFound('CMS resource not found');
  assertObjectId(id);
  const item = await cfg.model.findById(id);
  if (!item || item.deletedAt) throw ApiError.notFound('Content not found');
  return item;
}

async function create(resourceName, data, admin, meta = {}) {
  const cfg = getResource(resourceName);
  if (!cfg) throw ApiError.notFound('CMS resource not found');
  const payload = { ...data, createdBy: admin._id, updatedBy: admin._id };
  if (payload.status === 'published' && !cfg.publish) throw ApiError.badRequest('Resource is not publishable');
  if (payload.status === 'published') payload.publishedAt = payload.publishedAt || new Date();

  return runAuditedMutation({
    adminId: admin._id,
    adminEmail: admin.email,
    action: 'CMS_CREATE',
    targetId: admin._id,
    targetEmail: admin.email,
    details: { resource: resourceName, before: null, after: summarize(payload) },
    ipAddress: meta.ipAddress || null,
    userAgent: meta.userAgent || null,
  }, async () => cfg.model.create(payload));
}

function summarize(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const copy = { ...obj };
  for (const k of ['body', 'message', 'replyNotes']) if (typeof copy[k] === 'string' && copy[k].length > 500) copy[k] = copy[k].slice(0, 500) + '…';
  return copy;
}

function tombstoneUnique(value, id) {
  const suffix = `-deleted-${String(id)}`;
  const base = String(value || 'item');
  const maxBase = Math.max(1, 120 - suffix.length);
  return `${base.slice(0, maxBase)}${suffix}`.toLowerCase();
}

async function update(resourceName, id, data, admin, meta = {}) {
  const cfg = getResource(resourceName);
  if (!cfg) throw ApiError.notFound('CMS resource not found');
  assertObjectId(id);
  const existing = await cfg.model.findById(id);
  if (!existing || existing.deletedAt) throw ApiError.notFound('Content not found');
  // Defensive guard: generic updates must never mutate protected fields even if validation is bypassed.
  for (const k of ['status','publishedAt','createdBy','updatedBy','deletedAt','approval','key','slug','type','version','_id','id']) {
    if (Object.prototype.hasOwnProperty.call(data, k)) delete data[k];
  }
  const before = summarize(existing.toJSON());
  return runAuditedMutation({
    adminId: admin._id,
    adminEmail: admin.email,
    action: 'CMS_UPDATE',
    targetId: existing._id,
    targetEmail: admin.email,
    details: { resource: resourceName, before, patch: summarize(data) },
    ipAddress: meta.ipAddress || null,
    userAgent: meta.userAgent || null,
  }, async () => {
    Object.assign(existing, data, { updatedBy: admin._id });
    await existing.save();
    return existing;
  });
}

async function remove(resourceName, id, admin, meta = {}) {
  const cfg = getResource(resourceName);
  if (!cfg) throw ApiError.notFound('CMS resource not found');
  assertObjectId(id);
  const existing = await cfg.model.findById(id);
  if (!existing || existing.deletedAt) throw ApiError.notFound('Content not found');
  if (cfg.singletonKey) {
    throw ApiError.badRequest('Singleton content cannot be deleted; update it instead');
  }
  const before = summarize(existing.toJSON());
  return runAuditedMutation({
    adminId: admin._id, adminEmail: admin.email, action: 'CMS_DELETE', targetId: existing._id, targetEmail: admin.email,
    details: { resource: resourceName, before }, ipAddress: meta.ipAddress || null, userAgent: meta.userAgent || null,
  }, async () => {
    existing.deletedAt = new Date();
    existing.status = 'archived';
    existing.updatedBy = admin._id;
    // Safe slug/key reuse policy: preserve the soft-deleted record but free unique identifiers
    // by tombstoning them with the record id. No destructive index changes.
    if (typeof existing.slug === 'string' && existing.slug) existing.slug = tombstoneUnique(existing.slug, existing._id);
    if (typeof existing.key === 'string' && existing.key) existing.key = tombstoneUnique(existing.key, existing._id);
    if (cfg.legal && typeof existing.version === 'string' && existing.version) existing.version = tombstoneUnique(existing.version, existing._id);
    await existing.save();
    return { success: true };
  });
}

async function approveLegal(id, data, admin, meta = {}) {
  const cfg = getResource('legal');
  assertObjectId(id);
  const existing = await cfg.model.findById(id);
  if (!existing || existing.deletedAt) throw ApiError.notFound('Content not found');
  if (existing.status === 'published' || existing.status === 'archived') {
    throw ApiError.badRequest('Only draft or in_review legal documents can be approved');
  }
  const before = { status: existing.status, approval: existing.approval ? existing.approval.toJSON?.() || existing.approval : null };
  const approval = {
    approvedBy: admin._id,
    approvedAt: new Date(),
    approvalType: data.approvalType,
    note: data.note || '',
  };
  return runAuditedMutation({
    adminId: admin._id,
    adminEmail: admin.email,
    action: 'CMS_LEGAL_APPROVE',
    targetId: existing._id,
    targetEmail: admin.email,
    details: { resource: 'legal', before, after: { status: 'in_review', approval: { ...approval, approvedBy: String(admin._id) } } },
    ipAddress: meta.ipAddress || null,
    userAgent: meta.userAgent || null,
  }, async () => {
    existing.approval = approval;
    existing.status = 'in_review';
    existing.updatedBy = admin._id;
    await existing.save();
    return existing;
  });
}

async function publish(resourceName, id, admin, meta = {}) {
  const cfg = getResource(resourceName);
  if (!cfg || !cfg.publish) throw ApiError.notFound('CMS resource not found');
  assertObjectId(id);
  const existing = await cfg.model.findById(id);
  if (!existing || existing.deletedAt) throw ApiError.notFound('Content not found');
  if (cfg.legal) {
    const approval = existing.approval || {};
    if (!approval.approvedAt || !approval.approvedBy || !approval.approvalType) {
      throw ApiError.badRequest('Legal document must be explicitly approved before publish');
    }
    if (!['in_review', 'published'].includes(existing.status)) {
      throw ApiError.badRequest('Legal document must be in review before publish');
    }
  }
  return runAuditedMutation({
    adminId: admin._id, adminEmail: admin.email, action: 'CMS_PUBLISH', targetId: existing._id, targetEmail: admin.email,
    details: { resource: resourceName, before: { status: existing.status, publishedAt: existing.publishedAt } }, ipAddress: meta.ipAddress || null, userAgent: meta.userAgent || null,
  }, async () => {
    existing.status = 'published';
    existing.publishedAt = existing.publishedAt || new Date();
    existing.updatedBy = admin._id;
    await existing.save();
    return existing;
  });
}

async function unpublish(resourceName, id, admin, meta = {}) {
  const cfg = getResource(resourceName);
  if (!cfg || !cfg.publish) throw ApiError.notFound('CMS resource not found');
  assertObjectId(id);
  const existing = await cfg.model.findById(id);
  if (!existing || existing.deletedAt) throw ApiError.notFound('Content not found');
  return runAuditedMutation({
    adminId: admin._id, adminEmail: admin.email, action: 'CMS_UNPUBLISH', targetId: existing._id, targetEmail: admin.email,
    details: { resource: resourceName, before: { status: existing.status, publishedAt: existing.publishedAt } }, ipAddress: meta.ipAddress || null, userAgent: meta.userAgent || null,
  }, async () => {
    existing.status = 'draft';
    existing.updatedBy = admin._id;
    await existing.save();
    return existing;
  });
}

async function getSettings() {
  const doc = await SiteSettings.findOne({ key: 'default' });
  return doc || { key: 'default' };
}

async function upsertSettings(data, admin, meta = {}) {
  const beforeDoc = await SiteSettings.findOne({ key: 'default' }).lean();
  return runAuditedMutation({
    adminId: admin._id, adminEmail: admin.email, action: 'CMS_SETTINGS_UPDATE', targetId: admin._id, targetEmail: admin.email,
    details: { before: beforeDoc ? { ...beforeDoc, _id: undefined } : null, afterKeys: Object.keys(data || {}) }, ipAddress: meta.ipAddress || null, userAgent: meta.userAgent || null,
  }, async () => {
    const doc = await SiteSettings.findOneAndUpdate(
      { key: 'default' },
      { $set: { ...data, key: 'default', updatedBy: admin._id } },
      { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true },
    );
    return doc;
  });
}

function issuePreviewGrant(resourceName, id, admin) {
  const cfg = getResource(resourceName);
  if (!cfg) throw ApiError.notFound('CMS resource not found');
  // Phase 04 foundation: issue opaque grant metadata only; no URL secret.
  // Exchange/session enforcement is a Phase 03-verified follow-up before production use.
  const grantId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  return { grantId, resource: resourceName, contentId: id, adminId: String(admin._id), expiresAt, singleUse: true, note: 'Exchange/session verification required before production preview rendering.' };
}

module.exports = { list, getById, create, update, remove, publish, unpublish, approveLegal, getSettings, upsertSettings, issuePreviewGrant };
