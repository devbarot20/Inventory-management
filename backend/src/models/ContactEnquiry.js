'use strict';
const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./common');

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  subject: { type: String, trim: true, maxlength: 200, default: '' },
  message: { type: String, required: true, trim: true, maxlength: 5000 },
  status: { type: String, enum: ['new', 'read', 'replied', 'archived'], default: 'new', index: true },
  replyNotes: { type: String, trim: true, maxlength: 5000, default: '' },
  notificationStatus: { type: String, enum: ['not_required', 'sent', 'failed'], default: 'not_required' },
  ipAddress: { type: String, trim: true, maxlength: 120, default: '' },
  userAgent: { type: String, trim: true, maxlength: 500, default: '' },
  deletedAt: { type: Date, default: null },
}, baseSchemaOptions);
schema.index({ createdAt: -1 });
schema.index({ email: 1 });
module.exports = mongoose.model('ContactEnquiry', schema);
