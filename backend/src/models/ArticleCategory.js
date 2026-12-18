'use strict';
const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./common');
const { slugField } = require('./cmsCommon');

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: slugField(),
  description: { type: String, trim: true, maxlength: 400, default: '' },
  sortOrder: { type: Number, default: 0 },
  status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, baseSchemaOptions);
schema.index({ status: 1, sortOrder: 1 });
module.exports = mongoose.model('ArticleCategory', schema);
