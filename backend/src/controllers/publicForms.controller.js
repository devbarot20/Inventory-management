'use strict';

const { contactEnquirySchema, assertHumanSubmission } = require('../validators/form.validator');
const { submitContactEnquiry } = require('../services/publicForms.service');

exports.submitEnquiry = async (req, res, next) => {
  try {
    const data = contactEnquirySchema.parse(req.body || {});
    assertHumanSubmission(data);
    res.status(201).json(await submitContactEnquiry(data, req));
  } catch (err) {
    next(err);
  }
};
