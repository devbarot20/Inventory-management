'use strict';
const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./common');
const schema = new mongoose.Schema({
  type: { type: String, enum: ['privacy', 'terms'], required: true, index: true },
  version: { type: String, required: true, trim: true, maxlength: 40 },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  body: { type: String, required: true, default: '' },
  summary: { type: String, trim: true, maxlength: 1000, default: '' },
  effectiveAt: { type: Date, default: null },
  status: { type: String, enum: ['draft', 'in_review', 'published', 'archived'], default: 'draft', index: true },
  publishedAt: { type: Date, default: null },
  approval: {
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    approvalType: { type: String, enum: ['second_admin', 'owner_fallback', 'single_admin_owner_recorded'], default: undefined },
    note: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  deletedAt: { type: Date, default: null },
}, baseSchemaOptions);
schema.index({ type: 1, version: 1 }, { unique: true });
schema.index({ type: 1, status: 1, publishedAt: -1 });
module.exports = mongoose.model('LegalDocument', schema);
