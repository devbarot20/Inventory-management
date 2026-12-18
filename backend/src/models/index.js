'use strict';

const { FaqGroup, Faq } = require('./Faq');

module.exports = {
  User: require('./User'),
  Product: require('./Product'),
  SalesHistory: require('./SalesHistory'),
  StockSnapshot: require('./StockSnapshot'),
  SaleEvent: require('./SaleEvent'),
  ForecastRun: require('./ForecastRun'),
  Forecast: require('./Forecast'),
  Actual: require('./Actual'),
  AuditLog: require('./AuditLog'),
  // CMS (Phase 04 foundation)
  SiteSettings: require('./SiteSettings'),
  HomeSection: require('./HomeSection'),
  AboutContent: require('./AboutContent'),
  Service: require('./Service'),
  ArticleCategory: require('./ArticleCategory'),
  Article: require('./Article'),
  JobOpening: require('./JobOpening'),
  JobApplication: require('./JobApplication'),
  ContactEnquiry: require('./ContactEnquiry'),
  ClientPartner: require('./ClientPartner'),
  Testimonial: require('./Testimonial'),
  FaqGroup,
  Faq,
  LegalDocument: require('./LegalDocument'),
  MediaAsset: require('./MediaAsset'),
  PublicFormEvent: require('./PublicFormEvent'),
};
