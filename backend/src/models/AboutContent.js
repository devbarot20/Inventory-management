'use strict';
const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./common');
const { seoSchema, lifecycleFields } = require('./cmsCommon');
const schema = new mongoose.Schema({
  key: { type: String, default: 'main', unique: true, immutable: true },
  heading: { type: String, trim: true, maxlength: 200, default: '' },
  story: { type: String, trim: true, maxlength: 10000, default: '' },
  values: { type: [mongoose.Schema.Types.Mixed], default: [] },
  stack: { type: [mongoose.Schema.Types.Mixed], default: [] },
  mediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset' },
  seo: { type: seoSchema, default: () => ({}) },
  ...lifecycleFields(),
}, baseSchemaOptions);
module.exports = mongoose.model('AboutContent', schema);
