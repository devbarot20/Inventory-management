'use strict';

const ApiError = require('../../errors/ApiError');
const cms = require('../../services/cms/cms.service');
const { getCreateSchema, getUpdateSchema, settingsSchema, legalApprovalSchema } = require('../../validators/cms.validator');
const { getResource } = require('../../services/cms/cms.resources');

function meta(req) { return { ipAddress: req.ip, userAgent: req.headers['user-agent'] || null }; }

function ensureResource(req) {
  const cfg = getResource(req.params.resource);
  if (!cfg) throw ApiError.notFound('CMS resource not found');
  return cfg;
}

exports.list = async (req, res, next) => { try { ensureResource(req); res.json(await cms.list(req.params.resource, req.query)); } catch (e) { next(e); } };
exports.get = async (req, res, next) => { try { ensureResource(req); res.json({ item: await cms.getById(req.params.resource, req.params.id) }); } catch (e) { next(e); } };
exports.create = async (req, res, next) => {
  try {
    ensureResource(req);
    const schema = getCreateSchema(req.params.resource);
    if (!schema) throw ApiError.badRequest('Unsupported CMS resource');
    const data = schema.parse(req.body);
    const item = await cms.create(req.params.resource, data, req.user, meta(req));
    res.status(201).json({ item });
  } catch (e) { next(e); }
};
exports.update = async (req, res, next) => {
  try {
    ensureResource(req);
    const schema = getUpdateSchema(req.params.resource);
    if (!schema) throw ApiError.badRequest('Unsupported CMS resource');
    const data = schema.parse(req.body);
    const item = await cms.update(req.params.resource, req.params.id, data, req.user, meta(req));
    res.json({ item });
  } catch (e) { next(e); }
};
exports.remove = async (req, res, next) => { try { ensureResource(req); res.json(await cms.remove(req.params.resource, req.params.id, req.user, meta(req))); } catch (e) { next(e); } };
exports.publish = async (req, res, next) => { try { ensureResource(req); res.json({ item: await cms.publish(req.params.resource, req.params.id, req.user, meta(req)) }); } catch (e) { next(e); } };
exports.unpublish = async (req, res, next) => { try { ensureResource(req); res.json({ item: await cms.unpublish(req.params.resource, req.params.id, req.user, meta(req)) }); } catch (e) { next(e); } };

exports.approveLegal = async (req, res, next) => {
  try {
    ensureResource(req);
    if (req.params.resource !== 'legal') throw ApiError.badRequest('Approval is only supported for legal documents');
    const data = legalApprovalSchema.parse(req.body);
    res.json({ item: await cms.approveLegal(req.params.id, data, req.user, meta(req)) });
  } catch (e) { next(e); }
};

exports.getSettings = async (req, res, next) => { try { res.json({ item: await cms.getSettings() }); } catch (e) { next(e); } };
exports.updateSettings = async (req, res, next) => { try { const data = settingsSchema.parse(req.body); res.json({ item: await cms.upsertSettings(data, req.user, meta(req)) }); } catch (e) { next(e); } };

exports.previewGrant = async (req, res, next) => {
  try {
    ensureResource(req);
    const item = await cms.getById(req.params.resource, req.params.id); // ensures exists
    res.status(201).json({ item: cms.issuePreviewGrant(req.params.resource, item._id.toString(), req.user) });
  } catch (e) { next(e); }
};
