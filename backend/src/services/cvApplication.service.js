'use strict';

const env = require('../config/env');
const ApiError = require('../errors/ApiError');
const { JobApplication, MediaAsset, PublicFormEvent } = require('../models');
const { getCareerBySlug } = require('./cms/publicContent.service');
const cloudinary = require('./cms/cloudinary.service');
const mailer = require('./mailer');
const { requestMeta } = require('./publicForms.service');
const { validateCvFile } = require('../validators/file.validator');

/**
 * Public CV uploads need an audit trail, but AuditLog requires a real admin
 * identity. This uses PublicFormEvent with an explicit public actor instead.
 */
async function runPublicCvAudit(event, mutation) {
  const audit = await PublicFormEvent.create({ ...event, status: 'pending' });
  let result;

  try {
    result = await mutation();
  } catch (err) {
    try {
      await PublicFormEvent.updateOne({ _id: audit._id, status: 'pending' }, { $set: { status: 'failed' } });
    } catch {
      if (!env.isTest) console.error('[audit] could not finalize public CV failure');
    }
    throw err;
  }

  try {
    const finalized = await PublicFormEvent.updateOne(
      { _id: audit._id, status: 'pending' },
      {
        $set: {
          status: 'succeeded',
          targetId: result.application._id,
          targetEmail: result.application.email,
          details: { ...event.details, applicationId: result.application._id },
        },
      },
    );
    if (!finalized || finalized.modifiedCount !== 1) {
      throw new Error('Public audit finalization did not update a pending record');
    }
  } catch {
    throw ApiError.internal(
      'Application was stored but audit finalization failed; please contact us before resubmitting.',
    );
  }

  return result;
}

async function markApplicationNotification(id, status) {
  try {
    await JobApplication.updateOne({ _id: id }, { $set: { notificationStatus: status } });
  } catch {
    if (!env.isTest) console.error('[notification] could not record application status');
  }
}

async function cleanupOrphanUpload(mediaId, storageKey) {
  if (mediaId) {
    try {
      await MediaAsset.deleteOne({ _id: mediaId });
    } catch {
      if (!env.isTest) console.error('[cv] orphan media cleanup failed');
    }
  }
  if (storageKey) {
    try {
      await cloudinary.deleteAsset({ storageKey });
    } catch {
      if (!env.isTest) console.error('[cv] orphan provider cleanup failed');
    }
  }
}

/**
 * One-request public application flow: validate → private upload → persist
 * application/document → audit → best-effort notification. The response never
 * contains document IDs, URLs or private metadata.
 */
async function submitJobApplication(slug, data, file, req) {
  const job = await getCareerBySlug(slug);
  if (job.applicationMode === 'external') {
    throw ApiError.badRequest('This role uses an external application link.');
  }

  const validatedFile = validateCvFile(file);
  cloudinary.assertConfigured();

  const { application } = await runPublicCvAudit(
    {
      action: 'CV_UPLOAD',
      details: {
        jobSlug: job.slug,
        extension: validatedFile.extension,
        size: validatedFile.size,
      },
      ...requestMeta(req),
    },
    async () => {
      const upload = await cloudinary.uploadPrivateDocument({
        buffer: file.buffer,
        mimeType: validatedFile.mimeType,
        originalName: validatedFile.originalName,
      });

      let media;
      try {
        media = await MediaAsset.create({
          key: upload.key,
          originalName: upload.originalName,
          mimeType: upload.mimeType,
          size: validatedFile.size,
          storageProvider: 'cloudinary',
          storageKey: upload.storageKey,
          folder: cloudinary.PRIVATE_CV_FOLDER,
          visibility: 'private',
          deliveryUrl: '',
          // No malware scanning is configured or verified in this phase.
          virusScanStatus: 'unavailable',
          pendingDeletion: false,
        });

        const created = await JobApplication.create({
          job: job._id,
          name: data.name,
          email: data.email.toLowerCase(),
          phone: data.phone || '',
          portfolio: data.portfolio || '',
          message: data.message || '',
          resumeMediaId: media._id,
          ...requestMeta(req),
        });
        return { application: created, media, upload };
      } catch (err) {
        await cleanupOrphanUpload(media?._id, upload.storageKey);
        throw err;
      }
    },
  );

  const notification = await mailer.sendNotification({
    subject: `New ForecastIQ application from ${application.name}`,
    text: [
      `Applicant: ${application.name}`,
      `Email: ${application.email}`,
      `Role: ${job.title}`,
      `Portfolio: ${application.portfolio || '(none)'}`,
      '',
      application.message || '(no message)',
      '',
      `Review in the admin inbox: ${env.appUrl}/admin/content/applications`,
    ].join('\n'),
  });

  if (notification.configured) {
    await markApplicationNotification(application._id, notification.ok ? 'sent' : 'failed');
  }

  return { ok: true, message: 'Your application has been received.' };
}

module.exports = { runPublicCvAudit, submitJobApplication };
