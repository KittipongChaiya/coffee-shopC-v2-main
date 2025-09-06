const jwt = require('jsonwebtoken');

// Generate JWT token
const generateToken = (payload, expiresIn = process.env.JWT_EXPIRES_IN || '7d') => {
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn,
    issuer: 'coffee-shop-management',
    audience: 'coffee-shop-users'
  });
};

// Generate access token
const generateAccessToken = (user) => {
  return generateToken({
    userId: user.id,
    username: user.username,
    email: user.email,
    role: user.role
  }, '24h');
};

// Generate refresh token
const generateRefreshToken = (user) => {
  return generateToken({
    userId: user.id,
    type: 'refresh'
  }, '7d');
};

// Generate password reset token
const generatePasswordResetToken = (user) => {
  return generateToken({
    userId: user.id,
    email: user.email,
    type: 'password_reset'
  }, '1h');
};

// Verify token
const verifyToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET, {
      issuer: 'coffee-shop-management',
      audience: 'coffee-shop-users'
    });
  } catch (error) {
    throw error;
  }
};

// Decode token without verification (for debugging)
const decodeToken = (token) => {
  return jwt.decode(token, { complete: true });
};

// Get token from request header
const getTokenFromHeader = (req) => {
  const authHeader = req.headers['authorization'];
  return authHeader && authHeader.split(' ')[1]; // Bearer TOKEN
};

// Check if token is expired
const isTokenExpired = (token) => {
  try {
    const decoded = jwt.decode(token);
    if (!decoded || !decoded.exp) return true;
    
    const currentTime = Math.floor(Date.now() / 1000);
    return decoded.exp < currentTime;
  } catch (error) {
    return true;
  }
};

// Get token expiration time
const getTokenExpiration = (token) => {
  try {
    const decoded = jwt.decode(token);
    return decoded && decoded.exp ? new Date(decoded.exp * 1000) : null;
  } catch (error) {
    return null;
  }
};

module.exports = {
  generateToken,
  generateAccessToken,
  generateRefreshToken,
  generatePasswordResetToken,
  verifyToken,
  decodeToken,
  getTokenFromHeader,
  isTokenExpired,
  getTokenExpiration
};
