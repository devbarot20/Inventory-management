'use strict';
const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./common');

const groupSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 120 },
  sortOrder: { type: Number, default: 0 },
  status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft' },
}, baseSchemaOptions);

const itemSchema = new mongoose.Schema({
  group: { type: mongoose.Schema.Types.ObjectId, ref: 'FaqGroup', index: true },
  question: { type: String, required: true, trim: true, maxlength: 300 },
  answer: { type: String, required: true, trim: true, maxlength: 5000 },
  sortOrder: { type: Number, default: 0 },
  status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, baseSchemaOptions);
itemSchema.index({ group: 1, status: 1, sortOrder: 1 });

module.exports = {
  FaqGroup: mongoose.model('FaqGroup', groupSchema),
  Faq: mongoose.model('Faq', itemSchema),
};
