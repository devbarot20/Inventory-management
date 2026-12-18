'use strict';

const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./common');

const navItemSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, maxlength: 60, required: true },
    href: { type: String, trim: true, maxlength: 200, required: true },
    order: { type: Number, default: 0 },
    isExternal: { type: Boolean, default: false },
  },
  { _id: false },
);

const footerColumnSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, maxlength: 60, required: true },
    links: { type: [navItemSchema], default: [] },
    order: { type: Number, default: 0 },
  },
  { _id: false },
);

const seoDefaultsSchema = new mongoose.Schema(
  {
    metaTitle: { type: String, trim: true, maxlength: 160, default: '' },
    metaDescription: { type: String, trim: true, maxlength: 320, default: '' },
    ogTitle: { type: String, trim: true, maxlength: 160, default: '' },
    ogDescription: { type: String, trim: true, maxlength: 320, default: '' },
    ogImageMediaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MediaAsset' },
    canonicalBaseUrl: { type: String, trim: true, maxlength: 300, default: '' },
    noindex: { type: Boolean, default: false },
  },
  { _id: false },
);

const siteSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true, immutable: true },
    siteName: { type: String, trim: true, maxlength: 120, default: 'ForecastIQ' },
    tagline: { type: String, trim: true, maxlength: 200, default: '' },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    contactEmail: { type: String, trim: true, lowercase: true, maxlength: 254, default: 'forecastiq.team@gmail.com' },
    repoUrl: { type: String, trim: true, maxlength: 300, default: '' },
    socials: {
      type: [{ label: { type: String, trim: true, maxlength: 60 }, url: { type: String, trim: true, maxlength: 300 } }],
      default: [],
    },
    navigation: { type: [navItemSchema], default: [] },
    footerColumns: { type: [footerColumnSchema], default: [] },
    contactBlock: {
      heading: { type: String, trim: true, maxlength: 160, default: '' },
      intro: { type: String, trim: true, maxlength: 1000, default: '' },
      email: { type: String, trim: true, lowercase: true, maxlength: 254, default: 'forecastiq.team@gmail.com' },
      phone: { type: String, trim: true, maxlength: 60, default: '' },
      address: { type: String, trim: true, maxlength: 300, default: '' },
    },
    hero: {
      eyebrow: { type: String, trim: true, maxlength: 120, default: '' },
      title: { type: String, trim: true, maxlength: 200, default: '' },
      subtitle: { type: String, trim: true, maxlength: 500, default: '' },
      primaryCtaLabel: { type: String, trim: true, maxlength: 60, default: '' },
      primaryCtaHref: { type: String, trim: true, maxlength: 200, default: '' },
      secondaryCtaLabel: { type: String, trim: true, maxlength: 60, default: '' },
      secondaryCtaHref: { type: String, trim: true, maxlength: 200, default: '' },
    },
    seoDefaults: { type: seoDefaultsSchema, default: () => ({}) },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  baseSchemaOptions,
);

module.exports = mongoose.model('SiteSettings', siteSettingsSchema);
