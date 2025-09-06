// Test setup file
require('dotenv').config({ path: '.env.test' });

// Set test environment
process.env.NODE_ENV = 'test';

// Mock console methods to reduce test output noise
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
};

// Global test helpers
global.testHelper = {
  // Create test user data
  createTestUserData: (overrides = {}) => ({
    username: 'testuser',
    email: 'test@example.com',
    password: 'SecurePassword123!',
    firstName: 'Test',
    lastName: 'User',
    phone: '0123456789',
    role: 'customer',
    ...overrides
  }),

  // Create mock user instance
  createMockUser: (userData = {}) => ({
    id: 1,
    username: 'testuser',
    email: 'test@example.com',
    role: 'customer',
    status: 'active',
    verifyPassword: jest.fn().mockResolvedValue(true),
    canLogin: jest.fn().mockResolvedValue(true),
    createSession: jest.fn().mockResolvedValue({ id: 1 }),
    updateLastLogin: jest.fn().mockResolvedValue(),
    getUserProfile: jest.fn().mockResolvedValue(null),
    toJSON: jest.fn().mockReturnValue({
      id: 1,
      username: 'testuser',
      email: 'test@example.com',
      role: 'customer'
    }),
    ...userData
  }),

  // Clean up test data
  cleanupTestData: async () => {
    // This would clean up test database
    // Implementation depends on your test database setup
  }
};

// Setup global test timeout
jest.setTimeout(30000);

// Mock external services
jest.mock('nodemailer', () => ({
  createTransport: jest.fn(() => ({
    sendMail: jest.fn().mockResolvedValue({ messageId: 'test-message-id' })
  }))
}));
