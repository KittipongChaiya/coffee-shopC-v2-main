const request = require('supertest');
const app = require('../../server');
const { query, getClient } = require('../../config/database');
const User = require('../../models/User');

describe('Auth API Integration Tests', () => {
  let testUser;
  let accessToken;
  let refreshToken;

  beforeAll(async () => {
    // Setup test database connection
    // In real scenario, you'd use a test database
  });

  beforeEach(async () => {
    // Clean up test data before each test
    try {
      await query('DELETE FROM user_sessions WHERE user_id IN (SELECT id FROM users WHERE email LIKE %test%@example.com%)');
      await query('DELETE FROM user_profiles WHERE user_id IN (SELECT id FROM users WHERE email LIKE %test%@example.com%)');
      await query('DELETE FROM users WHERE email LIKE %test%@example.com%');
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  afterEach(async () => {
    // Clean up after each test
    try {
      await query('DELETE FROM user_sessions WHERE user_id IN (SELECT id FROM users WHERE email LIKE %test%@example.com%)');
      await query('DELETE FROM user_profiles WHERE user_id IN (SELECT id FROM users WHERE email LIKE %test%@example.com%)');
      await query('DELETE FROM users WHERE email LIKE %test%@example.com%');
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('POST /api/auth/register', () => {
    const validUserData = {
      username: 'testuser123',
      email: 'testuser123@example.com',
      password: 'SecurePassword123!',
      firstName: 'Test',
      lastName: 'User',
      phone: '0123456789',
      role: 'customer'
    };

    test('should register new user successfully', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send(validUserData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('User registered successfully');
      expect(response.body.data.user).toMatchObject({
        username: 'testuser123',
        email: 'testuser123@example.com',
        firstName: 'Test',
        lastName: 'User',
        role: 'customer'
      });
      expect(response.body.data.tokens).toHaveProperty('accessToken');
      expect(response.body.data.tokens).toHaveProperty('refreshToken');

      // Verify user was created in database
      const user = await User.findByEmail('testuser123@example.com');
      expect(user).toBeTruthy();
      expect(user.username).toBe('testuser123');
    });

    test('should return 400 for duplicate email', async () => {
      // First registration
      await request(app)
        .post('/api/auth/register')
        .send(validUserData)
        .expect(201);

      // Second registration with same email
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          ...validUserData,
          username: 'differentuser'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('User with this email or username already exists');
    });

    test('should return 400 for invalid email format', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          ...validUserData,
          email: 'invalid-email'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    test('should return 400 for weak password', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          ...validUserData,
          password: '123'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    test('should return 400 for missing required fields', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@example.com'
          // missing other required fields
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      // Create test user for login tests
      const userData = {
        username: 'logintest',
        email: 'logintest@example.com',
        password: 'SecurePassword123!',
        firstName: 'Login',
        lastName: 'Test',
        role: 'customer'
      };

      testUser = await User.create(userData);
    });

    test('should login with valid credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'logintest@example.com',
          password: 'SecurePassword123!'
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Login successful');
      expect(response.body.data.user).toMatchObject({
        username: 'logintest',
        email: 'logintest@example.com',
        role: 'customer'
      });
      expect(response.body.data.tokens).toHaveProperty('accessToken');
      expect(response.body.data.tokens).toHaveProperty('refreshToken');

      // Store tokens for other tests
      accessToken = response.body.data.tokens.accessToken;
      refreshToken = response.body.data.tokens.refreshToken;
    });

    test('should return 401 for invalid email', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'SecurePassword123!'
        })
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Invalid email or password');
    });

    test('should return 401 for invalid password', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'logintest@example.com',
          password: 'WrongPassword'
        })
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Invalid email or password');
    });

    test('should return 400 for missing credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'logintest@example.com'
          // missing password
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/auth/refresh', () => {
    beforeEach(async () => {
      // Create test user and login to get tokens
      const userData = {
        username: 'refreshtest',
        email: 'refreshtest@example.com',
        password: 'SecurePassword123!',
        firstName: 'Refresh',
        lastName: 'Test',
        role: 'customer'
      };

      testUser = await User.create(userData);

      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'refreshtest@example.com',
          password: 'SecurePassword123!'
        });

      accessToken = loginResponse.body.data.tokens.accessToken;
      refreshToken = loginResponse.body.data.tokens.refreshToken;
    });

    test('should refresh access token with valid refresh token', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({
          refreshToken: refreshToken
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.tokens).toHaveProperty('accessToken');
      expect(response.body.data.tokens).toHaveProperty('refreshToken');
      
      // New tokens should be different from old ones
      expect(response.body.data.tokens.accessToken).not.toBe(accessToken);
      expect(response.body.data.tokens.refreshToken).not.toBe(refreshToken);
    });

    test('should return 401 for invalid refresh token', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({
          refreshToken: 'invalid-refresh-token'
        })
        .expect(401);

      expect(response.body.success).toBe(false);
    });

    test('should return 400 for missing refresh token', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/auth/logout', () => {
    beforeEach(async () => {
      // Create test user and login
      const userData = {
        username: 'logouttest',
        email: 'logouttest@example.com',
        password: 'SecurePassword123!',
        firstName: 'Logout',
        lastName: 'Test',
        role: 'customer'
      };

      testUser = await User.create(userData);

      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'logouttest@example.com',
          password: 'SecurePassword123!'
        });

      accessToken = loginResponse.body.data.tokens.accessToken;
      refreshToken = loginResponse.body.data.tokens.refreshToken;
    });

    test('should logout successfully with valid token', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Logout successful');
    });

    test('should return 401 for missing authorization header', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .expect(401);

      expect(response.body.success).toBe(false);
    });

    test('should return 401 for invalid token', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      expect(response.body.success).toBe(false);
    });
  });

  describe('Authentication Flow', () => {
    test('should complete full authentication flow', async () => {
      // 1. Register
      const registerResponse = await request(app)
        .post('/api/auth/register')
        .send({
          username: 'flowtest',
          email: 'flowtest@example.com',
          password: 'SecurePassword123!',
          firstName: 'Flow',
          lastName: 'Test',
          role: 'customer'
        })
        .expect(201);

      const initialTokens = registerResponse.body.data.tokens;

      // 2. Use access token to access protected route
      const protectedResponse = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${initialTokens.accessToken}`)
        .expect(200);

      expect(protectedResponse.body.data.user.email).toBe('flowtest@example.com');

      // 3. Refresh tokens
      const refreshResponse = await request(app)
        .post('/api/auth/refresh')
        .send({
          refreshToken: initialTokens.refreshToken
        })
        .expect(200);

      const newTokens = refreshResponse.body.data.tokens;

      // 4. Use new access token
      const newProtectedResponse = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${newTokens.accessToken}`)
        .expect(200);

      expect(newProtectedResponse.body.data.user.email).toBe('flowtest@example.com');

      // 5. Logout
      await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${newTokens.accessToken}`)
        .expect(200);

      // 6. Try to use token after logout (should fail)
      await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${newTokens.accessToken}`)
        .expect(401);
    });
  });
});
