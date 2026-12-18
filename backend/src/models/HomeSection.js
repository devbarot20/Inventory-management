'use strict';
const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./common');
const { lifecycleFields } = require('./cmsCommon');

const schema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 80 },
  type: { type: String, enum: ['hero','banner','problem','step','feature','stat','cta','logoStrip','faqTeaser','testimonialTeaser'], required: true },
  title: { type: String, trim: true, maxlength: 200, default: '' },
  body: { type: String, trim: true, maxlength: 5000, default: '' },
  items: { type: [mongoose.Schema.Types.Mixed], default: [] },
  mediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset' },
  ctaLabel: { type: String, trim: true, maxlength: 60, default: '' },
  ctaHref: { type: String, trim: true, maxlength: 200, default: '' },
  ...lifecycleFields(),
}, baseSchemaOptions);
schema.index({ status: 1, sortOrder: 1 });
module.exports = mongoose.model('HomeSection', schema);
