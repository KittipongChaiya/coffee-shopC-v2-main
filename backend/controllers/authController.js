const User = require('../models/User');
const { generateAccessToken, generateRefreshToken, generatePasswordResetToken, verifyToken } = require('../utils/jwt');
const { asyncHandler, AppError } = require('../middleware/errorHandler');

// Register new user
const register = asyncHandler(async (req, res) => {
  const { username, email, password, firstName, lastName, phone, role } = req.body;

  // Check if user already exists
  const existingUser = await User.findByEmailOrUsername(email);
  if (existingUser) {
    throw new AppError('User with this email or username already exists', 400);
  }

  // Create new user
  const userData = {
    username,
    email,
    password,
    firstName,
    lastName,
    phone,
    role: role || 'customer'
  };

  const user = await User.create(userData);
  
  // Generate tokens
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  // Get customer profile if user is customer
  let customerProfile = null;
  if (user.role === 'customer') {
    customerProfile = await user.getCustomerProfile();
  }

  res.status(201).json({
    success: true,
    message: 'User registered successfully',
    data: {
      user: user.toJSON(),
      customerProfile,
      tokens: {
        accessToken,
        refreshToken
      }
    }
  });
});

// Login user
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Find user by email
  const user = await User.findByEmail(email);
  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  // Check if account is active
  if (!user.isActive) {
    throw new AppError('Account is deactivated. Please contact support.', 401);
  }

  // Verify password
  const isPasswordValid = await user.verifyPassword(password);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password', 401);
  }

  // Generate tokens
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  // Get customer profile if user is customer
  let customerProfile = null;
  if (user.role === 'customer') {
    customerProfile = await user.getCustomerProfile();
  }

  res.json({
    success: true,
    message: 'Login successful',
    data: {
      user: user.toJSON(),
      customerProfile,
      tokens: {
        accessToken,
        refreshToken
      }
    }
  });
});

// Refresh access token
const refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    throw new AppError('Refresh token is required', 400);
  }

  try {
    // Verify refresh token
    const decoded = verifyToken(refreshToken);
    
    if (decoded.type !== 'refresh') {
      throw new AppError('Invalid refresh token', 401);
    }

    // Get user
    const user = await User.findById(decoded.userId);
    if (!user || !user.isActive) {
      throw new AppError('User not found or inactive', 401);
    }

    // Generate new access token
    const newAccessToken = generateAccessToken(user);

    res.json({
      success: true,
      message: 'Token refreshed successfully',
      data: {
        accessToken: newAccessToken
      }
    });

  } catch (error) {
    throw new AppError('Invalid or expired refresh token', 401);
  }
});

// Get current user profile
const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  
  if (!user) {
    throw new AppError('User not found', 404);
  }

  // Get customer profile if user is customer
  let customerProfile = null;
  if (user.role === 'customer') {
    customerProfile = await user.getCustomerProfile();
  }

  res.json({
    success: true,
    data: {
      user: user.toJSON(),
      customerProfile
    }
  });
});

// Update user profile
const updateProfile = asyncHandler(async (req, res) => {
  const { firstName, lastName, phone, dateOfBirth } = req.body;
  
  const user = await User.findById(req.user.id);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  // Update user basic info
  const updateData = {};
  if (firstName !== undefined) updateData.firstName = firstName;
  if (lastName !== undefined) updateData.lastName = lastName;
  if (phone !== undefined) updateData.phone = phone;

  if (Object.keys(updateData).length > 0) {
    await user.update(updateData);
  }

  // Update customer profile if user is customer and dateOfBirth is provided
  if (user.role === 'customer' && dateOfBirth !== undefined) {
    const { query } = require('../config/database');
    await query(
      'UPDATE customer_profiles SET date_of_birth = $1 WHERE user_id = $2',
      [dateOfBirth, user.id]
    );
  }

  // Get updated data
  const updatedUser = await User.findById(user.id);
  let customerProfile = null;
  if (updatedUser.role === 'customer') {
    customerProfile = await updatedUser.getCustomerProfile();
  }

  res.json({
    success: true,
    message: 'Profile updated successfully',
    data: {
      user: updatedUser.toJSON(),
      customerProfile
    }
  });
});

// Change password
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  
  const user = await User.findById(req.user.id);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  try {
    await user.changePassword(currentPassword, newPassword);
    
    res.json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    throw new AppError(error.message, 400);
  }
});

// Request password reset
const requestPasswordReset = asyncHandler(async (req, res) => {
  const { email } = req.body;
  
  const user = await User.findByEmail(email);
  if (!user) {
    // Don't reveal if email exists or not for security
    return res.json({
      success: true,
      message: 'If the email exists, a password reset link has been sent'
    });
  }

  if (!user.isActive) {
    throw new AppError('Account is deactivated', 400);
  }

  // Generate password reset token
  const resetToken = generatePasswordResetToken(user);
  
  // TODO: Send email with reset link
  // For now, we'll just return the token (in production, this should be sent via email)
  
  res.json({
    success: true,
    message: 'Password reset link has been sent to your email',
    ...(process.env.NODE_ENV === 'development' && {
      resetToken // Only include in development
    })
  });
});

// Reset password
const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  
  try {
    // Verify reset token
    const decoded = verifyToken(token);
    
    if (decoded.type !== 'password_reset') {
      throw new AppError('Invalid reset token', 400);
    }

    // Get user
    const user = await User.findById(decoded.userId);
    if (!user || !user.isActive) {
      throw new AppError('User not found or inactive', 400);
    }

    // Verify email matches (additional security)
    if (user.email !== decoded.email) {
      throw new AppError('Invalid reset token', 400);
    }

    // Update password directly (bypass current password check)
    const bcrypt = require('bcryptjs');
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);
    
    const { query } = require('../config/database');
    await query(
      'UPDATE users SET password = $1, updated_at = NOW() WHERE id = $2',
      [hashedPassword, user.id]
    );

    res.json({
      success: true,
      message: 'Password reset successfully'
    });

  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      throw new AppError('Invalid or expired reset token', 400);
    }
    throw error;
  }
});

// Logout (client-side token removal, server doesn't store tokens)
const logout = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    message: 'Logged out successfully'
  });
});

// Admin: Get all users
const getAllUsers = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const filters = {
    role: req.query.role,
    isActive: req.query.isActive !== undefined ? req.query.isActive === 'true' : undefined,
    search: req.query.search
  };

  const result = await User.findAll(page, limit, filters);

  res.json({
    success: true,
    data: result
  });
});

// Admin: Update user role/status
const updateUser = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { role, isActive } = req.body;

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const updateData = {};
  if (role !== undefined) updateData.role = role;
  if (isActive !== undefined) updateData.isActive = isActive;

  if (Object.keys(updateData).length === 0) {
    throw new AppError('No fields to update', 400);
  }

  await user.update(updateData);

  res.json({
    success: true,
    message: 'User updated successfully',
    data: {
      user: user.toJSON()
    }
  });
});

module.exports = {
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
};
