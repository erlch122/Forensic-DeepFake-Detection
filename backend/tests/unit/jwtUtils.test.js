const jwt = require('jsonwebtoken');
const { generateTokens, verifyRefreshToken } = require('../../utils/jwt');

// Mock environment variables for testing
process.env.JWT_SECRET = 'testsecret';
process.env.JWT_REFRESH_SECRET = 'refreshsecret';
process.env.JWT_EXPIRE_TIME = '1h';
process.env.JWT_REFRESH_EXPIRE_TIME = '2h';

describe('JWT Utilities', () => {

  it('should generate access and refresh tokens', () => {
    const userId = 123;
    const tokens = generateTokens(userId);

    expect(tokens.accessToken).toBeDefined();
    expect(tokens.refreshToken).toBeDefined();

    // Decode access token without verification to check payload
    const decodedAccess = jwt.decode(tokens.accessToken);
    expect(decodedAccess.userId).toBe(userId);
    expect(decodedAccess.exp).toBeDefined();

    const decodedRefresh = jwt.decode(tokens.refreshToken);
    expect(decodedRefresh.userId).toBe(userId);
    expect(decodedRefresh.type).toBe('refresh');
  });

  it('should verify a valid refresh token', () => {
    const userId = 456;
    const { refreshToken } = generateTokens(userId);

    const verified = verifyRefreshToken(refreshToken);
    expect(verified.userId).toBe(userId);
    expect(verified.type).toBe('refresh');
  });

  it('should throw an error for an invalid refresh token', () => {
    const invalidToken = 'invalid.token.here';
    expect(() => verifyRefreshToken(invalidToken)).toThrow();
  });

});