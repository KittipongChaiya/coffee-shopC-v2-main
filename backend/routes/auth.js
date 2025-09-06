const express = require('express');
const router = express.Router();

const {
  register,
  login,
  refreshToken,
  getProfile,
  updateProfile,
  changePassword,
  requestPasswordReset,
  resetPassword,
  logout,
  getAllUsers,
  updateUser
} = require('../controllers/authController');

const {
  validateRegister,
  validateLogin,
  validatePasswordUpdate,
  validateProfileUpdate,
  validateEmail,
  validatePasswordReset
} = require('../middleware/validation');

const { authenticateToken, requireAdmin } = require('../middleware/auth');

// Public routes
router.post('/register', validateRegister, register);
router.post('/login', validateLogin, login);
router.post('/refresh-token', refreshToken);
router.post('/request-password-reset', validateEmail, requestPasswordReset);
router.post('/reset-password', validatePasswordReset, resetPassword);

// Protected routes (require authentication)
router.use(authenticateToken);

router.get('/profile', getProfile);
router.put('/profile', validateProfileUpdate, updateProfile);
router.put('/change-password', validatePasswordUpdate, changePassword);
router.post('/logout', logout);

// Admin only routes
router.get('/users', requireAdmin, getAllUsers);
router.put('/users/:userId', requireAdmin, updateUser);

module.exports = router;
