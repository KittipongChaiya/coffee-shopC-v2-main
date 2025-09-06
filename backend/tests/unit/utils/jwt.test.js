const jwt = require('jsonwebtoken');
const {
  generateAccessToken,
  generateRefreshToken,
  generatePasswordResetToken,
  verifyToken
} = require('../../../utils/jwt');

// Mock environment variables
process.env.JWT_SECRET = 'test-secret-key';
process.env.JWT_EXPIRES_IN = '7d';

describe('JWT Utilities', () => {
  const mockUser = {
    id: 1,
    username: 'testuser',
    email: 'test@example.com',
    role: 'customer'
  };

  describe('generateAccessToken', () => {
    test('should generate valid access token', () => {
      const token = generateAccessToken(mockUser);
      
      expect(typeof token).toBe('string');
      expect(token).toBeTruthy();

      // Verify token structure
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      expect(decoded.userId).toBe(mockUser.id);
      expect(decoded.username).toBe(mockUser.username);
      expect(decoded.email).toBe(mockUser.email);
      expect(decoded.role).toBe(mockUser.role);
      expect(decoded.iss).toBe('coffee-shop-management');
      expect(decoded.aud).toBe('coffee-shop-users');
    });

    test('should set correct expiration time', () => {
      const token = generateAccessToken(mockUser);
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      const now = Math.floor(Date.now() / 1000);
      const expectedExp = now + (24 * 60 * 60); // 24 hours
      
      // Allow 5 seconds tolerance
      expect(decoded.exp).toBeGreaterThan(expectedExp - 5);
      expect(decoded.exp).toBeLessThan(expectedExp + 5);
    });
  });

  describe('generateRefreshToken', () => {
    test('should generate valid refresh token', () => {
      const token = generateRefreshToken(mockUser);
      
      expect(typeof token).toBe('string');
      expect(token).toBeTruthy();

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      expect(decoded.userId).toBe(mockUser.id);
      expect(decoded.type).toBe('refresh');
    });

    test('should set 7 days expiration', () => {
      const token = generateRefreshToken(mockUser);
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      const now = Math.floor(Date.now() / 1000);
      const expectedExp = now + (7 * 24 * 60 * 60); // 7 days
      
      expect(decoded.exp).toBeGreaterThan(expectedExp - 5);
      expect(decoded.exp).toBeLessThan(expectedExp + 5);
    });
  });

  describe('generatePasswordResetToken', () => {
    test('should generate valid password reset token', () => {
      const token = generatePasswordResetToken(mockUser);
      
      expect(typeof token).toBe('string');
      expect(token).toBeTruthy();

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      expect(decoded.userId).toBe(mockUser.id);
      expect(decoded.email).toBe(mockUser.email);
      expect(decoded.type).toBe('password_reset');
    });

    test('should set 1 hour expiration', () => {
      const token = generatePasswordResetToken(mockUser);
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      const now = Math.floor(Date.now() / 1000);
      const expectedExp = now + (60 * 60); // 1 hour
      
      expect(decoded.exp).toBeGreaterThan(expectedExp - 5);
      expect(decoded.exp).toBeLessThan(expectedExp + 5);
    });
  });

  describe('verifyToken', () => {
    test('should verify valid token', () => {
      const token = generateAccessToken(mockUser);
      const decoded = verifyToken(token);
      
      expect(decoded.userId).toBe(mockUser.id);
      expect(decoded.username).toBe(mockUser.username);
      expect(decoded.email).toBe(mockUser.email);
      expect(decoded.role).toBe(mockUser.role);
    });

    test('should throw error for invalid token', () => {
      expect(() => {
        verifyToken('invalid-token');
      }).toThrow();
    });

    test('should throw error for expired token', () => {
      // Create token with past expiration
      const expiredToken = jwt.sign(
        { userId: 1, exp: Math.floor(Date.now() / 1000) - 3600 },
        process.env.JWT_SECRET
      );

      expect(() => {
        verifyToken(expiredToken);
      }).toThrow();
    });

    test('should throw error for token with wrong issuer', () => {
      const tokenWithWrongIssuer = jwt.sign(
        { userId: 1 },
        process.env.JWT_SECRET,
        { issuer: 'wrong-issuer' }
      );

      expect(() => {
        verifyToken(tokenWithWrongIssuer);
      }).toThrow();
    });

    test('should throw error for token with wrong audience', () => {
      const tokenWithWrongAudience = jwt.sign(
        { userId: 1 },
        process.env.JWT_SECRET,
        { 
          issuer: 'coffee-shop-management',
          audience: 'wrong-audience'
        }
      );

      expect(() => {
        verifyToken(tokenWithWrongAudience);
      }).toThrow();
    });
  });
});
