'use strict';
const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./common');
const { slugField, lifecycleFields } = require('./cmsCommon');

const schema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  slug: slugField(),
  team: { type: String, trim: true, maxlength: 120, default: '' },
  location: { type: String, trim: true, maxlength: 160, default: '' },
  employmentType: { type: String, trim: true, maxlength: 60, default: 'full-time' },
  description: { type: String, default: '' },
  requirements: { type: [String], default: [] },
  applicationMode: { type: String, enum: ['internal', 'external'], default: 'internal' },
  externalUrl: { type: String, trim: true, maxlength: 500, default: '' },
  closesAt: { type: Date, default: null },
  ...lifecycleFields(),
}, baseSchemaOptions);
schema.index({ status: 1, publishedAt: -1 });
module.exports = mongoose.model('JobOpening', schema);
