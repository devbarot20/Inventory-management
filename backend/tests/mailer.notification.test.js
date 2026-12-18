'use strict';

const env = require('../src/config/env');
const mailer = require('../src/services/mailer');

describe('Phase 08 notification handling', () => {
  const originalKey = env.resendApiKey;
  const originalIsTest = env.isTest;
  let fetchMock;
  let errorSpy;

  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock;
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    env.resendApiKey = originalKey;
    env.isTest = originalIsTest;
    errorSpy.mockRestore();
    jest.restoreAllMocks();
  });

  test('uses the approved recipient and the configured verified sender', async () => {
    env.resendApiKey = 'test-key';
    fetchMock.mockResolvedValue({ ok: true, status: 200 });

    const result = await mailer.sendNotification({ subject: 'New enquiry', text: 'details' });

    expect(result).toEqual({ configured: true, ok: true });
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    const payload = JSON.parse(options.body);
    expect(payload.to).toEqual([mailer.NOTIFICATION_RECIPIENT]);
    expect(payload.from).toBe(env.mailFrom);
    expect(payload.subject).toBe('New enquiry');
  });

  test('missing key is a no-op without logging message content', async () => {
    env.resendApiKey = '';
    env.isTest = false;

    const result = await mailer.sendNotification({ subject: 'New enquiry', text: 'private message body' });

    expect(result).toEqual({ configured: false, ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
  });

  test('provider failure is reported without throwing and without leaking the key', async () => {
    env.resendApiKey = 'super-secret-key';
    env.isTest = false;
    fetchMock.mockRejectedValue(new Error('request failed with super-secret-key'));

    const result = await mailer.sendNotification({ subject: 'New enquiry', text: 'details' });

    expect(result).toEqual({ configured: true, ok: false });
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('super-secret-key');
  });
});
