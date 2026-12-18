'use strict';

const { PassThrough } = require('stream');

jest.mock('cloudinary', () => ({
  v2: {
    config: jest.fn(),
    uploader: { upload_stream: jest.fn(), destroy: jest.fn() },
    utils: { private_download_url: jest.fn() },
  },
}));

const { v2: cloudinary } = require('cloudinary');
const cloudinaryService = require('../src/services/cms/cloudinary.service');

const ENV_KEYS = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'];
const originalEnv = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));

const VALID_ENV = {
  CLOUDINARY_CLOUD_NAME: 'test-cloud',
  CLOUDINARY_API_KEY: 'test-key',
  CLOUDINARY_API_SECRET: 'test-secret',
};

function mockUpload(result = { public_id: 'forecastiq/private/cvs/cv_test', bytes: 12 }) {
  cloudinary.uploader.upload_stream.mockImplementation((options, callback) => {
    mockUpload.lastOptions = options;
    const stream = new PassThrough();
    stream.on('finish', () => callback(null, result));
    return stream;
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  for (const [key, value] of Object.entries(VALID_ENV)) process.env[key] = value;
});

afterAll(() => {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe('Cloudinary private CV adapter (Phase 08)', () => {
  test('fails safely when credentials are missing', async () => {
    delete process.env.CLOUDINARY_API_SECRET;
    expect(cloudinaryService.isConfigured()).toBe(false);

    await expect(
      cloudinaryService.uploadPrivateDocument({ buffer: Buffer.from('%PDF-1.7'), mimeType: 'application/pdf' }),
    ).rejects.toThrow(/CV storage is not configured/i);
    await expect(cloudinaryService.getSignedAccessUrl({ storageKey: 'cv_test', mimeType: 'application/pdf' })).rejects.toThrow(/not configured/i);
    await expect(cloudinaryService.deleteAsset({ storageKey: 'cv_test' })).rejects.toThrow(/not configured/i);
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
    expect(cloudinary.utils.private_download_url).not.toHaveBeenCalled();
  });

  test('uploads raw private documents with a random ID and returns no delivery URL', async () => {
    mockUpload();
    const buffer = Buffer.from('%PDF-1.7 test');

    const result = await cloudinaryService.uploadPrivateDocument({
      buffer,
      mimeType: 'application/pdf',
      originalName: '../../resume.pdf',
    });

    expect(result.storageKey).toBe('forecastiq/private/cvs/cv_test');
    expect(result.key).toMatch(/^cv_[0-9a-f-]+$/i);
    expect(result.originalName).toBe('resume.pdf');
    expect(result.deliveryUrl).toBeUndefined();
    expect(result.secureUrl).toBeUndefined();

    const options = mockUpload.lastOptions;
    expect(options).toMatchObject({ resource_type: 'raw', type: 'private', overwrite: false });
    expect(options.public_id).toBe(result.key);
    expect(options.folder).toBe(cloudinaryService.PRIVATE_CV_FOLDER);
    expect(options.headers).toMatch(/noindex/i);
    expect(cloudinary.config).toHaveBeenCalledWith(expect.objectContaining({ secure: true }));
  });

  test('rejects empty buffers and unsupported MIME types before upload', async () => {
    await expect(
      cloudinaryService.uploadPrivateDocument({ buffer: Buffer.alloc(0), mimeType: 'application/pdf' }),
    ).rejects.toThrow(/empty or invalid/i);
    await expect(
      cloudinaryService.uploadPrivateDocument({ buffer: Buffer.from('%PDF-1.7'), mimeType: 'text/plain' }),
    ).rejects.toThrow(/unsupported/i);
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
  });

  test('creates capped, short-lived signed raw download URLs without logging them', async () => {
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    cloudinary.utils.private_download_url.mockReturnValue('https://api.cloudinary.com/v1_1/test-cloud/raw/download?signature=abc');
    const before = Math.floor(Date.now() / 1000);

    const result = await cloudinaryService.getSignedAccessUrl({
      storageKey: 'forecastiq/private/cvs/cv_test',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      expiresIn: 9999,
    });

    expect(result.url).toMatch(/^https:\/\//);
    expect(result.expiresAt).toBeGreaterThanOrEqual(before + 30);
    expect(result.expiresAt).toBeLessThanOrEqual(Math.floor(Date.now() / 1000) + cloudinaryService.MAX_SIGNED_URL_SECONDS);
    expect(cloudinary.utils.private_download_url).toHaveBeenCalledWith(
      'forecastiq/private/cvs/cv_test',
      'docx',
      expect.objectContaining({ resource_type: 'raw', type: 'private', attachment: true }),
    );
    expect(logSpy).not.toHaveBeenCalled();
    logSpy.mockRestore();
  });

  test('delete accepts confirmed and already-missing assets but withholds provider errors', async () => {
    cloudinary.uploader.destroy.mockResolvedValueOnce({ result: 'ok' });
    await expect(cloudinaryService.deleteAsset({ storageKey: 'cv_test' })).resolves.toEqual({ deleted: true });

    cloudinary.uploader.destroy.mockResolvedValueOnce({ result: 'not found' });
    await expect(cloudinaryService.deleteAsset({ storageKey: 'cv_test' })).resolves.toEqual({ deleted: true });

    cloudinary.uploader.destroy.mockRejectedValueOnce(new Error('api_secret=test-secret leaked'));
    await expect(cloudinaryService.deleteAsset({ storageKey: 'cv_test' })).rejects.toThrow(/unavailable/i);
  });
});
