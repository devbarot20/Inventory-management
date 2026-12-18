'use strict';

const multer = require('multer');
const { z } = require('zod');
const ApiError = require('../errors/ApiError');
const { applicationSchema, assertHumanSubmission } = require('../validators/form.validator');
const { MAX_CV_SIZE_BYTES, validateCvMetadata } = require('../validators/file.validator');
const { submitJobApplication } = require('../services/cvApplication.service');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_CV_SIZE_BYTES, files: 1, fields: 20, parts: 21 },
  fileFilter: (req, file, cb) => {
    try {
      validateCvMetadata(file);
      cb(null, true);
    } catch (err) {
      cb(err);
    }
  },
});

function singleCv(req, res, next) {
  upload.single('resumeFile')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof ApiError) return next(err);
    if (err.code === 'LIMIT_FILE_SIZE') {
      return next(ApiError.badRequest('CV files must be 10 MB or smaller.'));
    }
    return next(ApiError.badRequest('Invalid application file.'));
  });
}

const paramsSchema = z.object({
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid job slug'),
});

async function submit(req, res, next) {
  try {
    const { slug } = paramsSchema.parse(req.params || {});
    const data = applicationSchema.parse(req.body || {});
    assertHumanSubmission(data);
    if (!req.file) throw ApiError.badRequest('A CV file is required.');
    res.status(201).json(await submitJobApplication(slug, data, req.file, req));
  } catch (err) {
    next(err);
  }
}

exports.submitApplication = [singleCv, submit];
