const { validationResult, param, body } = require('express-validator');
const {
  registerValidation,
  loginValidation,
} = require('../../middleware/validation');

// Admin reset password validation (from your auth route)
const adminResetPasswordValidation = [
  param('userId').isUUID(),
  body('newPassword').isLength({ min: 8 }).matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&.#])[A-Za-z\d@$!%*?&.#]+$/)
];

// Helper to run validations
const runValidation = async (validations, body, params = {}) => {
  const req = { body, params };
  await Promise.all(validations.map(v => v.run(req)));
  const errors = validationResult(req);
  return { isValid: errors.isEmpty(), errors: errors.array() };
};

describe('Validation Middleware', () => {

  describe('registerValidation', () => {
    it('accepts valid registration data', async () => {
      const data = { username: 'validuser123', email: 'valid@example.com', password: 'ValidPass123!' };
      const result = await runValidation(registerValidation, data);
      expect(result.isValid).toBe(true);
    });

    it('rejects invalid usernames', async () => {
      const invalids = [
        { username: 'ab', reason: 'too short' },
        { username: 'user@name!', reason: 'special chars' }
      ];

      for (const i of invalids) {
        const result = await runValidation(registerValidation, { username: i.username, email: 'a@b.com', password: 'ValidPass123!' });
        expect(result.isValid).toBe(false);
        expect(result.errors.some(e => e.path === 'username')).toBe(true);
      }
    });

    it('rejects invalid email', async () => {
      const result = await runValidation(registerValidation, { username: 'user', email: 'invalid', password: 'ValidPass123!' });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.path === 'email')).toBe(true);
    });

    it('rejects weak password', async () => {
      const result = await runValidation(registerValidation, { username: 'user', email: 'a@b.com', password: 'weakpass' });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.path === 'password')).toBe(true);
    });
  });

  describe('loginValidation', () => {
    it('accepts valid identifier and password', async () => {
      const data = { identifier: 'user123', password: 'AnyPass1!' };
      const result = await runValidation(loginValidation, data);
      expect(result.isValid).toBe(true);
    });

    it('rejects missing identifier', async () => {
      const result = await runValidation(loginValidation, { password: 'AnyPass1!' });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.path === 'identifier')).toBe(true);
    });

    it('rejects missing password', async () => {
      const result = await runValidation(loginValidation, { identifier: 'user123' });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.path === 'password')).toBe(true);
    });
  });

  describe('adminResetPasswordValidation', () => {
    const validUUID = '550e8400-e29b-41d4-a716-446655440000';
    const invalidUUIDs = [
      'not-a-uuid',
      '123-456-789',
      '',
      'invalid-uuid-format'
    ];

    it('accepts valid UUID and strong password', async () => {
      const result = await runValidation(
        adminResetPasswordValidation, 
        { newPassword: 'StrongPass123!' }, 
        { userId: validUUID }
      );
      expect(result.isValid).toBe(true);
    });

    it('rejects invalid UUID formats', async () => {
      for (const invalidUUID of invalidUUIDs) {
        const result = await runValidation(
          adminResetPasswordValidation,
          { newPassword: 'StrongPass123!' },
          { userId: invalidUUID }
        );
        expect(result.isValid).toBe(false);
        expect(result.errors.some(e => e.path === 'userId')).toBe(true);
      }
    });

    it('rejects weak passwords', async () => {
      const weakPasswords = [
        'short',           // too short
        'nouppercase123!', // no uppercase
        'NOLOWERCASE123!', // no lowercase
        'NoNumbers!',      // no numbers
        'NoSpecialChar123', // no special characters
        'weakpass',        // multiple issues
      ];

      for (const weakPassword of weakPasswords) {
        const result = await runValidation(
          adminResetPasswordValidation,
          { newPassword: weakPassword },
          { userId: validUUID }
        );
        expect(result.isValid).toBe(false);
        expect(result.errors.some(e => e.path === 'newPassword')).toBe(true);
      }
    });

    it('accepts various strong password formats', async () => {
      const strongPasswords = [
        'ValidPass123!',
        'Another1@Pass',
        'Complex#Pass99',
        'Str0ng$Password',
        'My&Pass123'
      ];

      for (const strongPassword of strongPasswords) {
        const result = await runValidation(
          adminResetPasswordValidation,
          { newPassword: strongPassword },
          { userId: validUUID }
        );
        expect(result.isValid).toBe(true);
      }
    });

    it('rejects missing parameters', async () => {
      // Missing newPassword
      const result1 = await runValidation(
        adminResetPasswordValidation,
        {},
        { userId: validUUID }
      );
      expect(result1.isValid).toBe(false);
      expect(result1.errors.some(e => e.path === 'newPassword')).toBe(true);

      // Missing userId
      const result2 = await runValidation(
        adminResetPasswordValidation,
        { newPassword: 'StrongPass123!' },
        {}
      );
      expect(result2.isValid).toBe(false);
      expect(result2.errors.some(e => e.path === 'userId')).toBe(true);
    });

    it('handles edge cases for password requirements', async () => {
      // Exactly 8 characters with all requirements
      const result1 = await runValidation(
        adminResetPasswordValidation,
        { newPassword: 'Pass123!' },
        { userId: validUUID }
      );
      expect(result1.isValid).toBe(true);

      // 7 characters (just under minimum)
      const result2 = await runValidation(
        adminResetPasswordValidation,
        { newPassword: 'Pas12!' },
        { userId: validUUID }
      );
      expect(result2.isValid).toBe(false);
      expect(result2.errors.some(e => e.path === 'newPassword')).toBe(true);
    });

    it('handles UUID edge cases', async () => {
      const edgeCaseUUIDs = [
        '00000000-0000-0000-0000-000000000000', // all zeros (valid UUID)
        'FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF', // uppercase (valid)
        'ffffffff-ffff-ffff-ffff-ffffffffffff', // lowercase (valid)
      ];

      for (const uuid of edgeCaseUUIDs) {
        const result = await runValidation(
          adminResetPasswordValidation,
          { newPassword: 'StrongPass123!' },
          { userId: uuid }
        );
        expect(result.isValid).toBe(true);
      }
    });
  });
});