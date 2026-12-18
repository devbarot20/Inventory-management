'use strict';

const mongoose = require('mongoose');

const CMS_STATUSES = Object.freeze(['draft', 'in_review', 'published', 'archived']);
const MODERATED_STATUSES = Object.freeze(['draft', 'in_review', 'published', 'archived', 'rejected']);

function slugField({ required = true, unique = true } = {}) {
  return {
    type: String,
    required: required ? [true, 'Slug is required'] : false,
    unique,
    trim: true,
    lowercase: true,
    maxlength: [120, 'Slug cannot exceed 120 characters'],
    match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must contain only lowercase letters, numbers, and hyphens'],
  };
}

const seoSchema = new mongoose.Schema(
  {
    metaTitle: { type: String, trim: true, maxlength: 160, default: '' },
    metaDescription: { type: String, trim: true, maxlength: 320, default: '' },
    ogTitle: { type: String, trim: true, maxlength: 160, default: '' },
    ogDescription: { type: String, trim: true, maxlength: 320, default: '' },
    ogImageMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset' },
    canonicalPath: { type: String, trim: true, maxlength: 300, default: '' },
    noindex: { type: Boolean, default: false },
  },
  { _id: false },
);

function lifecycleFields({ moderated = false } = {}) {
  return {
    status: {
      type: String,
      enum: moderated ? MODERATED_STATUSES : CMS_STATUSES,
      default: 'draft',
      index: true,
    },
    publishedAt: { type: Date, default: null },
    scheduledFor: { type: Date, default: null },
    sortOrder: { type: Number, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    deletedAt: { type: Date, default: null },
  };
}

module.exports = { CMS_STATUSES, MODERATED_STATUSES, slugField, seoSchema, lifecycleFields };
