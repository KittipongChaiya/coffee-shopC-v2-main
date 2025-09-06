const request = require('supertest');
const User = require('../../../models/User');
const { generateAccessToken, generateRefreshToken } = require('../../../utils/jwt');
const { AppError } = require('../../../middleware/errorHandler');

// Mock dependencies
jest.mock('../../../models/User');
jest.mock('../../../utils/jwt');

// Mock express app for testing
const express = require('express');
const authController = require('../../../controllers/authController');

const app = express();
app.use(express.json());

// Mock routes for testing
app.post('/register', authController.register);
app.post('/login', authController.login);
app.post('/refresh', authController.refreshToken);

describe('Auth Controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /register', () => {
    const validUserData = {
      username: 'testuser',
      email: 'test@example.com',
      password: 'password123',
      firstName: 'Test',
      lastName: 'User',
      phone: '0123456789'
    };

    test('should register new user successfully', async () => {
      const mockUser = {
        id: 1,
        username: 'testuser',
        email: 'test@example.com',
        role: 'customer',
        toJSON: () => ({
          id: 1,
          username: 'testuser',
          email: 'test@example.com',
          role: 'customer'
        }),
        getUserProfile: jest.fn().mockResolvedValue(null)
      };

      User.findByEmailOrUsername.mockResolvedValue(null);
      User.create.mockResolvedValue(mockUser);
      generateAccessToken.mockReturnValue('access-token');
      generateRefreshToken.mockReturnValue('refresh-token');

      const response = await request(app)
        .post('/register')
        .send(validUserData);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('User registered successfully');
      expect(response.body.data.user).toEqual({
        id: 1,
        username: 'testuser',
        email: 'test@example.com',
        role: 'customer'
      });
      expect(response.body.data.tokens).toEqual({
        accessToken: 'access-token',
        refreshToken: 'refresh-token'
      });

      expect(User.findByEmailOrUsername).toHaveBeenCalledWith('test@example.com');
      expect(User.create).toHaveBeenCalledWith({
        username: 'testuser',
        email: 'test@example.com',
        password: 'password123',
        firstName: 'Test',
        lastName: 'User',
        phone: '0123456789',
        role: 'customer'
      });
    });

    test('should return error if user already exists', async () => {
      const existingUser = { id: 1, email: 'test@example.com' };
      User.findByEmailOrUsername.mockResolvedValue(existingUser);

      const response = await request(app)
        .post('/register')
        .send(validUserData);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('User with this email or username already exists');
    });

    test('should validate required fields', async () => {
      const invalidData = {
        email: 'test@example.com'
        // missing required fields
      };

      const response = await request(app)
        .post('/register')
        .send(invalidData);

      expect(response.status).toBe(400);
    });
  });

  describe('POST /login', () => {
    const loginData = {
      email: 'test@example.com',
      password: 'password123'
    };

    test('should login user successfully', async () => {
      const mockUser = {
        id: 1,
        email: 'test@example.com',
        role: 'customer',
        status: 'active',
        verifyPassword: jest.fn().mockResolvedValue(true),
        toJSON: () => ({
          id: 1,
          email: 'test@example.com',
          role: 'customer'
        }),
        getUserProfile: jest.fn().mockResolvedValue(null)
      };

      User.findByEmail.mockResolvedValue(mockUser);
      generateAccessToken.mockReturnValue('access-token');
      generateRefreshToken.mockReturnValue('refresh-token');

      const response = await request(app)
        .post('/login')
        .send(loginData);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Login successful');
      expect(response.body.data.tokens).toEqual({
        accessToken: 'access-token',
        refreshToken: 'refresh-token'
      });

      expect(User.findByEmail).toHaveBeenCalledWith('test@example.com');
      expect(mockUser.verifyPassword).toHaveBeenCalledWith('password123');
    });

    test('should return error for non-existent user', async () => {
      User.findByEmail.mockResolvedValue(null);

      const response = await request(app)
        .post('/login')
        .send(loginData);

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Invalid email or password');
    });

    test('should return error for inactive user', async () => {
      const inactiveUser = {
        id: 1,
        email: 'test@example.com',
        status: 'inactive'
      };

      User.findByEmail.mockResolvedValue(inactiveUser);

      const response = await request(app)
        .post('/login')
        .send(loginData);

      expect(response.status).toBe(401);
      expect(response.body.message).toBe('Account is deactivated. Please contact support.');
    });

    test('should return error for invalid password', async () => {
      const mockUser = {
        id: 1,
        email: 'test@example.com',
        status: 'active',
        verifyPassword: jest.fn().mockResolvedValue(false)
      };

      User.findByEmail.mockResolvedValue(mockUser);

      const response = await request(app)
        .post('/login')
        .send(loginData);

      expect(response.status).toBe(401);
      expect(response.body.message).toBe('Invalid email or password');
      expect(mockUser.verifyPassword).toHaveBeenCalledWith('password123');
    });
  });

  describe('Error Handling', () => {
    test('should handle database errors gracefully', async () => {
      User.findByEmailOrUsername.mockRejectedValue(new Error('Database connection failed'));

      const response = await request(app)
        .post('/register')
        .send({
          username: 'testuser',
          email: 'test@example.com',
          password: 'password123'
        });

      expect(response.status).toBe(500);
    });

    test('should handle validation errors', async () => {
      const response = await request(app)
        .post('/register')
        .send({
          // missing required fields
        });

      expect(response.status).toBe(400);
    });
  });
});
