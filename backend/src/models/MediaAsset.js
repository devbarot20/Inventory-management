'use strict';

const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./common');

const mediaAssetSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, trim: true, maxlength: 200 }, // randomized storage/public id
    originalName: { type: String, trim: true, maxlength: 255, default: '' },
    mimeType: { type: String, trim: true, maxlength: 120, required: true },
    size: { type: Number, min: 0, required: true },
    width: { type: Number, min: 0 },
    height: { type: Number, min: 0 },
    storageProvider: { type: String, enum: ['cloudinary'], default: 'cloudinary' },
    storageKey: { type: String, trim: true, maxlength: 400, required: true },
    folder: { type: String, trim: true, maxlength: 120, default: 'general' },
    visibility: { type: String, enum: ['public', 'private'], default: 'public', index: true },
    alt: { type: String, trim: true, maxlength: 200, default: '' },
    deliveryUrl: { type: String, trim: true, maxlength: 1000, default: '' }, // public assets only
    virusScanStatus: {
      type: String,
      enum: ['not_required', 'pending', 'clean', 'infected', 'unavailable'],
      default: 'not_required',
    },
    pendingDeletion: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  baseSchemaOptions,
);

mediaAssetSchema.index({ folder: 1, createdAt: -1 });
mediaAssetSchema.index({ mimeType: 1 });

module.exports = mongoose.model('MediaAsset', mediaAssetSchema);
