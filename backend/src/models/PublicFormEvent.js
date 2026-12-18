'use strict';

const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./common');

/**
 * Audit trail for unauthenticated public form actions. This is deliberately a
 * separate model: AuditLog requires a real adminId/adminEmail and must not be
 * weakened with fabricated system identities.
 */
const schema = new mongoose.Schema(
  {
    actorType: { type: String, enum: ['public'], required: true, default: 'public' },
    action: { type: String, enum: ['CV_UPLOAD'], required: true },
    status: { type: String, enum: ['pending', 'succeeded', 'failed'], required: true, default: 'pending' },
    targetId: { type: mongoose.Schema.Types.ObjectId, default: null },
    targetEmail: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
    details: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    ipAddress: { type: String, trim: true, maxlength: 120, default: '' },
    userAgent: { type: String, trim: true, maxlength: 500, default: '' },
  },
  baseSchemaOptions,
);

schema.index({ action: 1, status: 1, createdAt: -1 });
module.exports = mongoose.model('PublicFormEvent', schema);
