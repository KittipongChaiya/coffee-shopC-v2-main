const User = require('../../../models/User');
const { query, getClient } = require('../../../config/database');

// Mock database functions
jest.mock('../../../config/database');

describe('User Model', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('User Constructor', () => {
    test('should create user instance with correct properties', () => {
      const userData = {
        id: 1,
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        first_name: 'Test',
        last_name: 'User',
        phone: '0123456789',
        role: 'customer',
        status: 'active',
        email_verified: true,
        created_at: new Date(),
        updated_at: new Date()
      };

      const user = new User(userData);

      expect(user.id).toBe(1);
      expect(user.username).toBe('testuser');
      expect(user.email).toBe('test@example.com');
      expect(user.firstName).toBe('Test');
      expect(user.lastName).toBe('User');
      expect(user.role).toBe('customer');
      expect(user.status).toBe('active');
    });
  });

  describe('Static Methods', () => {
    describe('findByEmail', () => {
      test('should return user when found', async () => {
        const mockUser = {
          id: 1,
          username: 'testuser',
          email: 'test@example.com',
          password_hash: 'hashedpassword'
        };

        query.mockResolvedValue({
          rows: [mockUser]
        });

        const user = await User.findByEmail('test@example.com');

        expect(query).toHaveBeenCalledWith(
          'SELECT * FROM users WHERE email = $1',
          ['test@example.com']
        );
        expect(user).toBeInstanceOf(User);
        expect(user.email).toBe('test@example.com');
      });

      test('should return null when user not found', async () => {
        query.mockResolvedValue({
          rows: []
        });

        const user = await User.findByEmail('nonexistent@example.com');

        expect(user).toBeNull();
      });
    });

    describe('findById', () => {
      test('should return user when found', async () => {
        const mockUser = {
          id: 1,
          username: 'testuser',
          email: 'test@example.com'
        };

        query.mockResolvedValue({
          rows: [mockUser]
        });

        const user = await User.findById(1);

        expect(query).toHaveBeenCalledWith(
          'SELECT * FROM users WHERE id = $1',
          [1]
        );
        expect(user).toBeInstanceOf(User);
        expect(user.id).toBe(1);
      });
    });

    describe('findByEmailOrUsername', () => {
      test('should find user by email', async () => {
        const mockUser = {
          id: 1,
          username: 'testuser',
          email: 'test@example.com'
        };

        query.mockResolvedValue({
          rows: [mockUser]
        });

        const user = await User.findByEmailOrUsername('test@example.com');

        expect(query).toHaveBeenCalledWith(
          'SELECT * FROM users WHERE email = $1 OR username = $1',
          ['test@example.com']
        );
        expect(user).toBeInstanceOf(User);
      });
    });

    describe('create', () => {
      test('should create new user successfully', async () => {
        const userData = {
          username: 'newuser',
          email: 'new@example.com',
          password: 'password123',
          firstName: 'New',
          lastName: 'User',
          role: 'customer'
        };

        const mockClient = {
          query: jest.fn(),
          release: jest.fn()
        };

        const mockUser = {
          id: 1,
          username: 'newuser',
          email: 'new@example.com',
          password_hash: 'hashedpassword'
        };

        getClient.mockResolvedValue(mockClient);
        mockClient.query
          .mockResolvedValueOnce() // BEGIN
          .mockResolvedValueOnce({ rows: [mockUser] }) // INSERT user
          .mockResolvedValueOnce({ rows: [] }) // Check profile exists
          .mockResolvedValueOnce() // INSERT profile
          .mockResolvedValueOnce(); // COMMIT

        const user = await User.create(userData);

        expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
        expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
        expect(user).toBeInstanceOf(User);
        expect(user.username).toBe('newuser');
      });

      test('should rollback on error', async () => {
        const userData = {
          username: 'newuser',
          email: 'new@example.com',
          password: 'password123'
        };

        const mockClient = {
          query: jest.fn(),
          release: jest.fn()
        };

        getClient.mockResolvedValue(mockClient);
        mockClient.query
          .mockResolvedValueOnce() // BEGIN
          .mockRejectedValueOnce(new Error('Database error')); // INSERT fails

        await expect(User.create(userData)).rejects.toThrow('Database error');
        expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
      });
    });
  });

  describe('Instance Methods', () => {
    let user;

    beforeEach(() => {
      user = new User({
        id: 1,
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        role: 'customer'
      });
    });

    describe('verifyPassword', () => {
      test('should verify password correctly', async () => {
        query.mockResolvedValue({
          rows: [{ is_valid: true }]
        });

        const isValid = await user.verifyPassword('correctpassword');

        expect(query).toHaveBeenCalledWith(
          'SELECT verify_password($1, $2) as is_valid',
          ['correctpassword', 'hashedpassword']
        );
        expect(isValid).toBe(true);
      });

      test('should return false for incorrect password', async () => {
        query.mockResolvedValue({
          rows: [{ is_valid: false }]
        });

        const isValid = await user.verifyPassword('wrongpassword');

        expect(isValid).toBe(false);
      });
    });

    describe('canLogin', () => {
      test('should return true when user can login', async () => {
        query.mockResolvedValue({
          rows: [{ can_login: true }]
        });

        const canLogin = await user.canLogin();

        expect(query).toHaveBeenCalledWith(
          'SELECT can_user_login($1) as can_login',
          ['test@example.com']
        );
        expect(canLogin).toBe(true);
      });
    });

    describe('createSession', () => {
      test('should create session successfully', async () => {
        const mockSession = {
          id: 1,
          user_id: 1,
          session_token: 'session_token',
          refresh_token: 'refresh_token'
        };

        query.mockResolvedValue({
          rows: [mockSession]
        });

        const session = await user.createSession(
          'session_token',
          'refresh_token',
          'device_info',
          '127.0.0.1',
          'test-agent'
        );

        expect(session).toEqual(mockSession);
      });
    });

    describe('toJSON', () => {
      test('should return user data without sensitive information', () => {
        const userData = {
          id: 1,
          username: 'testuser',
          email: 'test@example.com',
          password_hash: 'hashedpassword',
          first_name: 'Test',
          last_name: 'User',
          role: 'customer',
          status: 'active',
          created_at: new Date(),
          updated_at: new Date()
        };

        const user = new User(userData);
        const json = user.toJSON();

        expect(json).not.toHaveProperty('passwordHash');
        expect(json).not.toHaveProperty('password_hash');
        expect(json).toHaveProperty('id');
        expect(json).toHaveProperty('username');
        expect(json).toHaveProperty('email');
        expect(json).toHaveProperty('role');
      });
    });
  });
});
