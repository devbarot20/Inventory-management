'use strict';
const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./common');
const { slugField, lifecycleFields } = require('./cmsCommon');

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  slug: slugField(),
  logoMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset' },
  websiteUrl: { type: String, trim: true, maxlength: 500, default: '' },
  tier: { type: String, trim: true, maxlength: 60, default: 'standard' },
  ...lifecycleFields(),
}, baseSchemaOptions);
schema.index({ status: 1, sortOrder: 1 });
module.exports = mongoose.model('ClientPartner', schema);
