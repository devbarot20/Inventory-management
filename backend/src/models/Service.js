'use strict';
const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./common');
const { slugField, seoSchema, lifecycleFields } = require('./cmsCommon');

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  slug: slugField(),
  summary: { type: String, trim: true, maxlength: 500, default: '' },
  body: { type: String, default: '' },
  icon: { type: String, trim: true, maxlength: 120, default: '' },
  mediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset' },
  features: { type: [String], default: [] },
  seo: { type: seoSchema, default: () => ({}) },
  ...lifecycleFields(),
}, baseSchemaOptions);
schema.index({ status: 1, sortOrder: 1 });
module.exports = mongoose.model('Service', schema);
