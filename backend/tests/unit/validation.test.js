const { validationResult } = require('express-validator');
const {
  registerValidation,
  loginValidation,
  passwordResetRequestValidation,
  passwordResetValidation
} = require('../../middleware/validation');

// Helper to run validations
const runValidation = async (validations, body) => {
  const req = { body };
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

  describe('passwordResetRequestValidation', () => {
    it('accepts valid email', async () => {
      const result = await runValidation(passwordResetRequestValidation, { email: 'user@example.com' });
      expect(result.isValid).toBe(true);
    });

    it('rejects invalid email', async () => {
      const result = await runValidation(passwordResetRequestValidation, { email: 'invalid' });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.path === 'email')).toBe(true);
    });
  });

  describe('passwordResetValidation', () => {
    it('accepts valid token and password', async () => {
      const data = { token: 'validtoken123', password: 'NewPass123!' };
      const result = await runValidation(passwordResetValidation, data);
      expect(result.isValid).toBe(true);
    });

    it('rejects missing token', async () => {
      const result = await runValidation(passwordResetValidation, { password: 'NewPass123!' });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.path === 'token')).toBe(true);
    });

    it('rejects weak password', async () => {
      const result = await runValidation(passwordResetValidation, { token: 'token123', password: 'weak' });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.path === 'password')).toBe(true);
    });
  });

});