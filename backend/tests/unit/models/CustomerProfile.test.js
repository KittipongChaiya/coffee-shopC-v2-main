const CustomerProfile = require('../../../models/CustomerProfile');
const db = require('../../../config/database');

// Mock database
jest.mock('../../../config/database');

describe('CustomerProfile Model', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('findByUserId', () => {
    it('should find customer profile by user ID', async () => {
      const mockProfile = {
        id: 'profile123',
        user_id: 'user123',
        first_name: 'John',
        last_name: 'Doe',
        email: 'john@example.com',
        phone: '0812345678',
        points_balance: 150,
        membership_level: 'silver',
        total_orders: 5,
        total_spent: 2500.00
      };

      db.query.mockResolvedValue({ rows: [mockProfile] });

      const result = await CustomerProfile.findByUserId('user123');

      expect(result).toEqual(mockProfile);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT cp.*, u.email'),
        ['user123']
      );
    });

    it('should return null if profile not found', async () => {
      db.query.mockResolvedValue({ rows: [] });

      const result = await CustomerProfile.findByUserId('nonexistent');

      expect(result).toBeNull();
    });

    it('should handle database error', async () => {
      db.query.mockRejectedValue(new Error('Database connection failed'));

      await expect(CustomerProfile.findByUserId('user123'))
        .rejects.toThrow('Database connection failed');
    });
  });

  describe('create', () => {
    it('should create new customer profile', async () => {
      const profileData = {
        user_id: 'user123',
        first_name: 'Jane',
        last_name: 'Smith',
        phone: '0887654321',
        date_of_birth: '1990-05-15',
        address: '123 Test Street'
      };

      const mockCreatedProfile = {
        id: 'profile456',
        ...profileData,
        points_balance: 0,
        membership_level: 'bronze',
        total_orders: 0,
        total_spent: 0,
        created_at: '2024-01-01T00:00:00Z'
      };

      db.query.mockResolvedValue({ rows: [mockCreatedProfile] });

      const result = await CustomerProfile.create(profileData);

      expect(result).toEqual(mockCreatedProfile);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO customer_profiles'),
        expect.arrayContaining([
          profileData.user_id,
          profileData.first_name,
          profileData.last_name,
          profileData.phone,
          profileData.date_of_birth,
          profileData.address
        ])
      );
    });

    it('should handle validation errors', async () => {
      const invalidData = {
        user_id: 'user123',
        // Missing required fields
      };

      await expect(CustomerProfile.create(invalidData))
        .rejects.toThrow();
    });
  });

  describe('update', () => {
    it('should update customer profile', async () => {
      const updateData = {
        first_name: 'John Updated',
        phone: '0899999999',
        address: '456 New Street'
      };

      const mockUpdatedProfile = {
        id: 'profile123',
        user_id: 'user123',
        ...updateData,
        points_balance: 150,
        membership_level: 'silver',
        updated_at: '2024-01-02T00:00:00Z'
      };

      db.query.mockResolvedValue({ rows: [mockUpdatedProfile] });

      const result = await CustomerProfile.update('user123', updateData);

      expect(result).toEqual(mockUpdatedProfile);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE customer_profiles SET'),
        expect.arrayContaining(['user123'])
      );
    });

    it('should return null if profile not found', async () => {
      db.query.mockResolvedValue({ rows: [] });

      const result = await CustomerProfile.update('nonexistent', {
        first_name: 'Test'
      });

      expect(result).toBeNull();
    });
  });

  describe('getStatistics', () => {
    it('should get customer statistics', async () => {
      const mockStats = {
        total_orders: 10,
        total_spent: 5000.00,
        avg_order_value: 500.00,
        points_earned: 250,
        points_redeemed: 100,
        favorite_category: 'Coffee',
        last_order_date: '2024-01-15T10:30:00Z'
      };

      db.query.mockResolvedValue({ rows: [mockStats] });

      const result = await CustomerProfile.getStatistics('user123');

      expect(result).toEqual(mockStats);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT'),
        ['user123']
      );
    });
  });

  describe('checkBirthdayRewardEligibility', () => {
    it('should check birthday reward eligibility', async () => {
      const mockEligibility = {
        eligible: true,
        claimed: false,
        points: 100,
        expires_at: '2024-12-31T23:59:59Z'
      };

      db.query.mockResolvedValue({ rows: [mockEligibility] });

      const result = await CustomerProfile.checkBirthdayRewardEligibility('user123');

      expect(result).toEqual(mockEligibility);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT'),
        ['user123']
      );
    });

    it('should return not eligible if not birthday month', async () => {
      const mockEligibility = {
        eligible: false,
        claimed: false,
        points: 0,
        expires_at: null
      };

      db.query.mockResolvedValue({ rows: [mockEligibility] });

      const result = await CustomerProfile.checkBirthdayRewardEligibility('user123');

      expect(result.eligible).toBe(false);
    });
  });

  describe('claimBirthdayReward', () => {
    it('should claim birthday reward successfully', async () => {
      const mockResult = {
        success: true,
        points_awarded: 100,
        new_balance: 250,
        transaction_id: 'trans123'
      };

      // Mock the stored procedure call
      db.query.mockResolvedValue({ rows: [mockResult] });

      const result = await CustomerProfile.claimBirthdayReward('user123');

      expect(result).toEqual(mockResult);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT claim_birthday_reward'),
        ['user123']
      );
    });

    it('should handle already claimed reward', async () => {
      const mockResult = {
        success: false,
        message: 'Birthday reward already claimed this year'
      };

      db.query.mockResolvedValue({ rows: [mockResult] });

      const result = await CustomerProfile.claimBirthdayReward('user123');

      expect(result.success).toBe(false);
      expect(result.message).toContain('already claimed');
    });
  });

  describe('getAll', () => {
    it('should get paginated customers list', async () => {
      const mockCustomers = [
        {
          id: 'profile1',
          user_id: 'user1',
          first_name: 'John',
          last_name: 'Doe',
          email: 'john@example.com',
          points_balance: 150,
          membership_level: 'silver'
        },
        {
          id: 'profile2',
          user_id: 'user2',
          first_name: 'Jane',
          last_name: 'Smith',
          email: 'jane@example.com',
          points_balance: 300,
          membership_level: 'gold'
        }
      ];

      const mockCountResult = { rows: [{ count: '2' }] };

      db.query
        .mockResolvedValueOnce({ rows: mockCustomers })
        .mockResolvedValueOnce(mockCountResult);

      const result = await CustomerProfile.getAll({
        page: 1,
        limit: 10,
        search: '',
        membership_level: '',
        sort_by: 'created_at',
        sort_order: 'DESC'
      });

      expect(result.customers).toEqual(mockCustomers);
      expect(result.pagination).toEqual({
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1
      });
    });

    it('should handle search filter', async () => {
      const mockCustomers = [
        {
          id: 'profile1',
          first_name: 'John',
          last_name: 'Doe',
          email: 'john@example.com'
        }
      ];

      db.query.mockResolvedValue({ rows: mockCustomers });

      await CustomerProfile.getAll({
        page: 1,
        limit: 10,
        search: 'john'
      });

      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE'),
        expect.arrayContaining(['%john%'])
      );
    });
  });

  describe('getTopCustomers', () => {
    it('should get top customers by points', async () => {
      const mockTopCustomers = [
        {
          id: 'profile1',
          first_name: 'VIP',
          last_name: 'Customer',
          points_balance: 1000,
          total_spent: 10000,
          total_orders: 50
        }
      ];

      db.query.mockResolvedValue({ rows: mockTopCustomers });

      const result = await CustomerProfile.getTopCustomers({
        limit: 10,
        sort_by: 'points'
      });

      expect(result).toEqual(mockTopCustomers);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('ORDER BY points_balance DESC'),
        [10]
      );
    });

    it('should get top customers by spending', async () => {
      await CustomerProfile.getTopCustomers({
        limit: 5,
        sort_by: 'spending'
      });

      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('ORDER BY total_spent DESC'),
        [5]
      );
    });

    it('should get top customers by orders', async () => {
      await CustomerProfile.getTopCustomers({
        limit: 5,
        sort_by: 'orders'
      });

      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('ORDER BY total_orders DESC'),
        [5]
      );
    });
  });

  describe('validateProfileData', () => {
    it('should validate valid profile data', () => {
      const validData = {
        first_name: 'John',
        last_name: 'Doe',
        phone: '0812345678',
        date_of_birth: '1990-01-01',
        address: '123 Test St'
      };

      expect(() => CustomerProfile.validateProfileData(validData))
        .not.toThrow();
    });

    it('should reject invalid phone format', () => {
      const invalidData = {
        first_name: 'John',
        last_name: 'Doe',
        phone: 'invalid-phone'
      };

      expect(() => CustomerProfile.validateProfileData(invalidData))
        .toThrow('รูปแบบเบอร์โทรไม่ถูกต้อง');
    });

    it('should reject missing required fields', () => {
      const invalidData = {
        last_name: 'Doe'
        // Missing first_name
      };

      expect(() => CustomerProfile.validateProfileData(invalidData))
        .toThrow('ข้อมูลไม่ครบถ้วน');
    });

    it('should reject invalid date format', () => {
      const invalidData = {
        first_name: 'John',
        last_name: 'Doe',
        phone: '0812345678',
        date_of_birth: 'invalid-date'
      };

      expect(() => CustomerProfile.validateProfileData(invalidData))
        .toThrow('รูปแบบวันที่ไม่ถูกต้อง');
    });
  });
});
