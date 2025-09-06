const { query, getClient } = require('../config/database');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

class User {
  constructor(userData) {
    this.id = userData.id;
    this.username = userData.username;
    this.email = userData.email;
    this.passwordHash = userData.password_hash;
    this.firstName = userData.first_name;
    this.lastName = userData.last_name;
    this.phone = userData.phone;
    this.dateOfBirth = userData.date_of_birth;
    this.gender = userData.gender;
    this.profileImageUrl = userData.profile_image_url;
    this.role = userData.role;
    this.status = userData.status;
    this.emailVerified = userData.email_verified;
    this.emailVerificationToken = userData.email_verification_token;
    this.emailVerificationExpiresAt = userData.email_verification_expires_at;
    this.passwordResetToken = userData.password_reset_token;
    this.passwordResetExpiresAt = userData.password_reset_expires_at;
    this.lastLoginAt = userData.last_login_at;
    this.failedLoginAttempts = userData.failed_login_attempts;
    this.lockedUntil = userData.locked_until;
    this.createdAt = userData.created_at;
    this.updatedAt = userData.updated_at;
  }

  // Create new user with PostgreSQL schema
  static async create(userData) {
    const client = await getClient();
    
    try {
      await client.query('BEGIN');
      
      // Hash password using PostgreSQL function
      const userResult = await client.query(`
        INSERT INTO users (
          username, email, password_hash, role, status, 
          first_name, last_name, phone, date_of_birth, gender,
          email_verified
        )
        VALUES ($1, $2, hash_password($3), $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING *
      `, [
        userData.username,
        userData.email,
        userData.password,
        userData.role || 'customer',
        userData.status || 'active',
        userData.firstName || null,
        userData.lastName || null,
        userData.phone || null,
        userData.dateOfBirth || null,
        userData.gender || null,
        userData.emailVerified || false
      ]);

      const user = new User(userResult.rows[0]);

      // User profile is automatically created by trigger
      await client.query('COMMIT');
      client.release();
      
      return user;
    } catch (error) {
      await client.query('ROLLBACK');
      client.release();
      throw error;
    }
  }

  // Find user by email or username
  static async findByEmailOrUsername(emailOrUsername) {
    const result = await query(`
      SELECT * FROM users 
      WHERE email = $1 OR username = $1
    `, [emailOrUsername]);
    
    return result.rows.length > 0 ? new User(result.rows[0]) : null;
  }

  // Find user by ID
  static async findById(id) {
    const result = await query(`
      SELECT * FROM users WHERE id = $1
    `, [id]);
    
    return result.rows.length > 0 ? new User(result.rows[0]) : null;
  }

  // Find user by email
  static async findByEmail(email) {
    const result = await query(`
      SELECT * FROM users WHERE email = $1
    `, [email]);
    
    return result.rows.length > 0 ? new User(result.rows[0]) : null;
  }

  // Verify password
  async verifyPassword(password) {
    const result = await query(`
      SELECT verify_password($1, $2) as is_valid
    `, [password, this.passwordHash]);
    
    return result.rows[0].is_valid;
  }

  // Check if user can login
  async canLogin() {
    const result = await query(`
      SELECT can_user_login($1) as can_login
    `, [this.email]);
    
    return result.rows[0].can_login;
  }

  // Update last login
  async updateLastLogin(ipAddress, userAgent, deviceInfo) {
    const client = await getClient();
    
    try {
      await client.query('BEGIN');
      
      // Update user's last login
      await client.query(`
        UPDATE users 
        SET last_login_at = CURRENT_TIMESTAMP,
            failed_login_attempts = 0,
            locked_until = NULL
        WHERE id = $1
      `, [this.id]);
      
      // Insert login history
      await client.query(`
        INSERT INTO user_login_history (
          user_id, ip_address, user_agent, device_info, login_successful
        )
        VALUES ($1, $2, $3, $4, $5)
      `, [this.id, ipAddress, userAgent, deviceInfo, true]);
      
      await client.query('COMMIT');
      client.release();
    } catch (error) {
      await client.query('ROLLBACK');
      client.release();
      throw error;
    }
  }

  // Record failed login attempt
  async recordFailedLogin(ipAddress, userAgent, reason) {
    const client = await getClient();
    
    try {
      await client.query('BEGIN');
      
      // Increment failed attempts
      const result = await client.query(`
        UPDATE users 
        SET failed_login_attempts = failed_login_attempts + 1,
            locked_until = CASE 
              WHEN failed_login_attempts + 1 >= 5 
              THEN CURRENT_TIMESTAMP + INTERVAL '30 minutes'
              ELSE locked_until
            END
        WHERE id = $1
        RETURNING failed_login_attempts, locked_until
      `, [this.id]);
      
      // Insert failed login history
      await client.query(`
        INSERT INTO user_login_history (
          user_id, ip_address, user_agent, login_successful, failure_reason
        )
        VALUES ($1, $2, $3, $4, $5)
      `, [this.id, ipAddress, userAgent, false, reason]);
      
      await client.query('COMMIT');
      client.release();
      
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      client.release();
      throw error;
    }
  }

  // Create session
  async createSession(sessionToken, refreshToken, deviceInfo, ipAddress, userAgent) {
    const result = await query(`
      INSERT INTO user_sessions (
        user_id, session_token, refresh_token, device_info, 
        ip_address, user_agent, expires_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP + INTERVAL '24 hours')
      RETURNING *
    `, [this.id, sessionToken, refreshToken, deviceInfo, ipAddress, userAgent]);
    
    return result.rows[0];
  }

  // Get user profile
  async getUserProfile() {
    const result = await query(`
      SELECT * FROM user_profiles WHERE user_id = $1
    `, [this.id]);
    
    return result.rows.length > 0 ? result.rows[0] : null;
  }

  // Update user profile
  async updateProfile(profileData) {
    const client = await getClient();
    
    try {
      await client.query('BEGIN');
      
      // Update users table
      if (profileData.firstName || profileData.lastName || profileData.phone) {
        await client.query(`
          UPDATE users 
          SET first_name = COALESCE($1, first_name),
              last_name = COALESCE($2, last_name),
              phone = COALESCE($3, phone),
              date_of_birth = COALESCE($4, date_of_birth),
              gender = COALESCE($5, gender),
              updated_at = CURRENT_TIMESTAMP
          WHERE id = $6
        `, [
          profileData.firstName,
          profileData.lastName, 
          profileData.phone,
          profileData.dateOfBirth,
          profileData.gender,
          this.id
        ]);
      }
      
      // Update user_profiles table
      await client.query(`
        UPDATE user_profiles 
        SET address_line_1 = COALESCE($1, address_line_1),
            address_line_2 = COALESCE($2, address_line_2),
            city = COALESCE($3, city),
            state_province = COALESCE($4, state_province),
            postal_code = COALESCE($5, postal_code),
            country = COALESCE($6, country),
            preferred_language = COALESCE($7, preferred_language),
            timezone = COALESCE($8, timezone),
            notification_preferences = COALESCE($9, notification_preferences),
            marketing_consent = COALESCE($10, marketing_consent),
            notes = COALESCE($11, notes),
            updated_at = CURRENT_TIMESTAMP
        WHERE user_id = $12
      `, [
        profileData.addressLine1,
        profileData.addressLine2,
        profileData.city,
        profileData.stateProvince,
        profileData.postalCode,
        profileData.country,
        profileData.preferredLanguage,
        profileData.timezone,
        profileData.notificationPreferences,
        profileData.marketingConsent,
        profileData.notes,
        this.id
      ]);
      
      await client.query('COMMIT');
      client.release();
      
      return await this.getUserDetails();
    } catch (error) {
      await client.query('ROLLBACK');
      client.release();
      throw error;
    }
  }

  // Get user details (combined user and profile)
  async getUserDetails() {
    const result = await query(`
      SELECT * FROM user_details WHERE id = $1
    `, [this.id]);
    
    return result.rows.length > 0 ? result.rows[0] : null;
  }

  // Change password
  async changePassword(newPassword) {
    const client = await getClient();
    
    try {
      await client.query('BEGIN');
      
      // Store old password in history
      await client.query(`
        INSERT INTO user_password_history (user_id, password_hash)
        VALUES ($1, $2)
      `, [this.id, this.passwordHash]);
      
      // Update password
      await client.query(`
        UPDATE users 
        SET password_hash = hash_password($1),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `, [newPassword, this.id]);
      
      await client.query('COMMIT');
      client.release();
    } catch (error) {
      await client.query('ROLLBACK');
      client.release();
      throw error;
    }
  }

  // Generate password reset token
  async generatePasswordResetToken() {
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 3600000); // 1 hour
    
    await query(`
      UPDATE users 
      SET password_reset_token = $1,
          password_reset_expires_at = $2,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $3
    `, [token, expiresAt, this.id]);
    
    return token;
  }

  // Reset password with token
  static async resetPasswordWithToken(token, newPassword) {
    const client = await getClient();
    
    try {
      await client.query('BEGIN');
      
      // Find user with valid token
      const userResult = await client.query(`
        SELECT * FROM users 
        WHERE password_reset_token = $1 
        AND password_reset_expires_at > CURRENT_TIMESTAMP
      `, [token]);
      
      if (userResult.rows.length === 0) {
        throw new Error('Invalid or expired reset token');
      }
      
      const user = new User(userResult.rows[0]);
      
      // Store old password in history
      await client.query(`
        INSERT INTO user_password_history (user_id, password_hash)
        VALUES ($1, $2)
      `, [user.id, user.passwordHash]);
      
      // Update password and clear reset token
      await client.query(`
        UPDATE users 
        SET password_hash = hash_password($1),
            password_reset_token = NULL,
            password_reset_expires_at = NULL,
            failed_login_attempts = 0,
            locked_until = NULL,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `, [newPassword, user.id]);
      
      await client.query('COMMIT');
      client.release();
      
      return user;
    } catch (error) {
      await client.query('ROLLBACK');
      client.release();
      throw error;
    }
  }

  // Invalidate session
  static async invalidateSession(sessionToken) {
    await query(`
      UPDATE user_sessions 
      SET is_active = FALSE,
          updated_at = CURRENT_TIMESTAMP
      WHERE session_token = $1
    `, [sessionToken]);
  }

  // Get all users (admin only)
  static async getAllUsers(page = 1, limit = 10, filters = {}) {
    const offset = (page - 1) * limit;
    let whereClause = 'WHERE 1=1';
    const params = [];
    
    if (filters.role) {
      params.push(filters.role);
      whereClause += ` AND role = $${params.length}`;
    }
    
    if (filters.status) {
      params.push(filters.status);
      whereClause += ` AND status = $${params.length}`;
    }
    
    if (filters.search) {
      params.push(`%${filters.search}%`);
      whereClause += ` AND (username ILIKE $${params.length} OR email ILIKE $${params.length} OR first_name ILIKE $${params.length} OR last_name ILIKE $${params.length})`;
    }
    
    params.push(limit, offset);
    
    const result = await query(`
      SELECT * FROM user_details 
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}
    `, params);
    
    const countResult = await query(`
      SELECT COUNT(*) FROM users ${whereClause}
    `, params.slice(0, -2));
    
    return {
      users: result.rows,
      total: parseInt(countResult.rows[0].count),
      page,
      limit,
      totalPages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
    };
  }

  // Convert to JSON (exclude sensitive data)
  toJSON() {
    return {
      id: this.id,
      username: this.username,
      email: this.email,
      firstName: this.firstName,
      lastName: this.lastName,
      phone: this.phone,
      dateOfBirth: this.dateOfBirth,
      gender: this.gender,
      profileImageUrl: this.profileImageUrl,
      role: this.role,
      status: this.status,
      emailVerified: this.emailVerified,
      lastLoginAt: this.lastLoginAt,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}

module.exports = User;
