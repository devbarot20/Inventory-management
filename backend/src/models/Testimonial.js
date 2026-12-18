'use strict';
const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./common');
const { lifecycleFields } = require('./cmsCommon');

const schema = new mongoose.Schema({
  quote: { type: String, required: true, trim: true, maxlength: 2000 },
  authorName: { type: String, required: true, trim: true, maxlength: 120 },
  authorRole: { type: String, trim: true, maxlength: 120, default: '' },
  authorCompany: { type: String, trim: true, maxlength: 160, default: '' },
  avatarMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset' },
  rating: { type: Number, min: 1, max: 5 },
  source: { type: String, trim: true, maxlength: 120, default: '' },
  featured: { type: Boolean, default: false },
  ...lifecycleFields({ moderated: true }),
}, baseSchemaOptions);
schema.index({ status: 1, sortOrder: 1 });
schema.index({ featured: 1, status: 1 });
module.exports = mongoose.model('Testimonial', schema);
