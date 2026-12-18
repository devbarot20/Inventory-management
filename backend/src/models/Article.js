'use strict';
const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./common');
const { slugField, seoSchema, lifecycleFields } = require('./cmsCommon');

const articleSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 200 },
  slug: slugField(),
  excerpt: { type: String, trim: true, maxlength: 500, default: '' },
  body: { type: String, default: '' },
  format: { type: String, enum: ['markdown', 'html'], default: 'markdown' },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'ArticleCategory' },
  coverMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset' },
  authorLabel: { type: String, trim: true, maxlength: 120, default: '' },
  tags: { type: [String], default: [] },
  seo: { type: seoSchema, default: () => ({}) },
  ...lifecycleFields(),
}, baseSchemaOptions);
articleSchema.index({ status: 1, publishedAt: -1 });
articleSchema.index({ category: 1, status: 1 });
module.exports = mongoose.model('Article', articleSchema);
