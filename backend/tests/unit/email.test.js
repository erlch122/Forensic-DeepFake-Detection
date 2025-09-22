const { sendEmail, sendPasswordResetEmail } = require('../../utils/email');
const nodemailer = require('nodemailer');

// Mock nodemailer
jest.mock('nodemailer');

describe('Email Utility', () => {
  let mockSendMail;

  beforeEach(() => {
    jest.clearAllMocks();

    process.env.EMAIL_USER = 'test@example.com';
    process.env.EMAIL_PASS = 'testpass';
    process.env.EMAIL_FROM = 'test@example.com';
    process.env.FRONTEND_URL = 'http://localhost:3000';

    mockSendMail = jest.fn().mockResolvedValue({ messageId: 'mocked123' });
    nodemailer.createTransport.mockReturnValue({ sendMail: mockSendMail });
  });

  describe('sendEmail', () => {
    it('should send email with correct parameters', async () => {
      const emailOptions = {
        to: 'recipient@example.com',
        subject: 'Test Subject',
        text: 'Test body',
        html: '<p>Test body</p>'
      };

      const result = await sendEmail(emailOptions);

      expect(mockSendMail).toHaveBeenCalledWith({
        from: 'test@example.com',
        to: 'recipient@example.com',
        subject: 'Test Subject',
        text: 'Test body',
        html: '<p>Test body</p>'
      });
      expect(result.messageId).toBe('mocked123');
    });

    it('should throw error when email sending fails', async () => {
      mockSendMail.mockRejectedValue(new Error('SMTP Error'));

      await expect(sendEmail({
        to: 'test@example.com',
        subject: 'Test',
        text: 'Test'
      })).rejects.toThrow('SMTP Error');
    });
  });

  describe('sendPasswordResetEmail', () => {
    it('should generate correct reset email content', async () => {
      await sendPasswordResetEmail('user@example.com', 'token123', 'testuser');

      expect(mockSendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          from: 'test@example.com',
          to: 'user@example.com',
          subject: 'Password Reset Request - Deepfake Detection',
          text: expect.stringContaining('http://localhost:3000/reset-password?token=token123'),
          html: expect.stringContaining('http://localhost:3000/reset-password?token=token123')
        })
      );
    });

    it('should include username in email content', async () => {
      await sendPasswordResetEmail('user@example.com', 'token123', 'johnsmith');

      const callArgs = mockSendMail.mock.calls[0][0];
      expect(callArgs.text).toContain('Hello johnsmith');
      expect(callArgs.html).toContain('Hello johnsmith');
    });
  });
});