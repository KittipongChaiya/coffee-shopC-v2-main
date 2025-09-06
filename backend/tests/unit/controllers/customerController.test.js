const request = require('supertest');
const express = require('express');
const customerController = require('../../../controllers/customerController');
const CustomerProfile = require('../../../models/CustomerProfile');
const PointTransaction = require('../../../models/PointTransaction');
const jwt = require('jsonwebtoken');

// Mock dependencies
jest.mock('../../../models/CustomerProfile');
jest.mock('../../../models/PointTransaction');
jest.mock('jsonwebtoken');

const app = express();
app.use(express.json());

// Mock auth middleware
const mockAuth = (req, res, next) => {
  req.user = { id: 'user123', role: 'customer' };
  next();
};

const mockAdminAuth = (req, res, next) => {
  req.user = { id: 'admin123', role: 'admin' };
  next();
};

// Setup routes
app.get('/profile', mockAuth, customerController.getProfile);
app.put('/profile', mockAuth, customerController.updateProfile);
app.get('/points/balance', mockAuth, customerController.getPointsBalance);
app.get('/points/transactions', mockAuth, customerController.getPointsTransactions);
app.get('/birthday-reward/check', mockAuth, customerController.checkBirthdayReward);
app.post('/birthday-reward/claim', mockAuth, customerController.claimBirthdayReward);
app.get('/admin/customers', mockAdminAuth, customerController.getAllCustomers);
app.get('/admin/customers/top', mockAdminAuth, customerController.getTopCustomers);
app.post('/admin/customers/:id/bonus-points', mockAdminAuth, customerController.awardBonusPoints);

describe('CustomerController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getProfile', () => {
    it('should return customer profile successfully', async () => {
      const mockProfile = {
        id: 'user123',
        first_name: 'John',
        last_name: 'Doe',
        email: 'john@example.com',
        phone: '0812345678',
        points_balance: 100,
        membership_level: 'silver',
        total_orders: 5,
        total_spent: 1500.00
      };

      CustomerProfile.findByUserId.mockResolvedValue(mockProfile);

      const response = await request(app)
        .get('/profile')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockProfile);
      expect(CustomerProfile.findByUserId).toHaveBeenCalledWith('user123');
    });

    it('should handle profile not found', async () => {
      CustomerProfile.findByUserId.mockResolvedValue(null);

      const response = await request(app)
        .get('/profile')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('ไม่พบข้อมูลโปรไฟล์');
    });

    it('should handle database error', async () => {
      CustomerProfile.findByUserId.mockRejectedValue(new Error('Database error'));

      const response = await request(app)
        .get('/profile')
        .expect(500);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('เกิดข้อผิดพลาดในการดึงข้อมูลโปรไฟล์');
    });
  });

  describe('updateProfile', () => {
    it('should update profile successfully', async () => {
      const updateData = {
        first_name: 'Jane',
        last_name: 'Smith',
        phone: '0887654321',
        date_of_birth: '1990-01-01',
        address: '123 Test St'
      };

      const updatedProfile = {
        id: 'user123',
        ...updateData,
        email: 'john@example.com',
        points_balance: 100
      };

      CustomerProfile.update.mockResolvedValue(updatedProfile);

      const response = await request(app)
        .put('/profile')
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(updatedProfile);
      expect(CustomerProfile.update).toHaveBeenCalledWith('user123', updateData);
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .put('/profile')
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('ข้อมูลไม่ครบถ้วน');
    });

    it('should validate phone format', async () => {
      const response = await request(app)
        .put('/profile')
        .send({
          first_name: 'John',
          last_name: 'Doe',
          phone: 'invalid-phone'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('รูปแบบเบอร์โทรไม่ถูกต้อง');
    });
  });

  describe('getPointsBalance', () => {
    it('should return points balance successfully', async () => {
      const mockBalance = {
        current_balance: 150,
        total_earned: 500,
        total_redeemed: 350,
        pending_expiry: 50
      };

      PointTransaction.getBalance.mockResolvedValue(mockBalance);

      const response = await request(app)
        .get('/points/balance')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockBalance);
      expect(PointTransaction.getBalance).toHaveBeenCalledWith('user123');
    });
  });

  describe('getPointsTransactions', () => {
    it('should return points transactions with pagination', async () => {
      const mockTransactions = {
        transactions: [
          {
            id: 'trans1',
            type: 'earned',
            points: 50,
            description: 'Order purchase',
            created_at: '2024-01-01T00:00:00Z'
          }
        ],
        pagination: {
          page: 1,
          limit: 10,
          total: 1,
          totalPages: 1
        }
      };

      PointTransaction.getTransactionHistory.mockResolvedValue(mockTransactions);

      const response = await request(app)
        .get('/points/transactions?page=1&limit=10')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockTransactions);
      expect(PointTransaction.getTransactionHistory).toHaveBeenCalledWith('user123', 1, 10);
    });
  });

  describe('checkBirthdayReward', () => {
    it('should return birthday reward eligibility', async () => {
      const mockReward = {
        eligible: true,
        claimed: false,
        points: 100,
        expires_at: '2024-12-31T23:59:59Z'
      };

      CustomerProfile.checkBirthdayRewardEligibility.mockResolvedValue(mockReward);

      const response = await request(app)
        .get('/birthday-reward/check')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockReward);
    });
  });

  describe('claimBirthdayReward', () => {
    it('should claim birthday reward successfully', async () => {
      const mockResult = {
        success: true,
        points_awarded: 100,
        new_balance: 250
      };

      CustomerProfile.claimBirthdayReward.mockResolvedValue(mockResult);

      const response = await request(app)
        .post('/birthday-reward/claim')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockResult);
    });

    it('should handle already claimed reward', async () => {
      CustomerProfile.claimBirthdayReward.mockResolvedValue({
        success: false,
        message: 'Birthday reward already claimed this year'
      });

      const response = await request(app)
        .post('/birthday-reward/claim')
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('getAllCustomers (Admin)', () => {
    it('should return paginated customers list', async () => {
      const mockCustomers = {
        customers: [
          {
            id: 'cust1',
            first_name: 'John',
            last_name: 'Doe',
            email: 'john@example.com',
            points_balance: 100,
            membership_level: 'silver'
          }
        ],
        pagination: {
          page: 1,
          limit: 10,
          total: 1,
          totalPages: 1
        }
      };

      CustomerProfile.getAll.mockResolvedValue(mockCustomers);

      const response = await request(app)
        .get('/admin/customers?page=1&limit=10')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockCustomers);
    });
  });

  describe('getTopCustomers (Admin)', () => {
    it('should return top customers by points', async () => {
      const mockTopCustomers = [
        {
          id: 'cust1',
          first_name: 'John',
          last_name: 'Doe',
          points_balance: 500,
          total_spent: 5000,
          total_orders: 20
        }
      ];

      CustomerProfile.getTopCustomers.mockResolvedValue(mockTopCustomers);

      const response = await request(app)
        .get('/admin/customers/top?limit=10&sortBy=points')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockTopCustomers);
    });
  });

  describe('awardBonusPoints (Admin)', () => {
    it('should award bonus points successfully', async () => {
      const bonusData = {
        points: 100,
        reason: 'Customer service compensation'
      };

      const mockResult = {
        success: true,
        points_awarded: 100,
        new_balance: 350,
        transaction_id: 'trans123'
      };

      PointTransaction.awardBonus.mockResolvedValue(mockResult);

      const response = await request(app)
        .post('/admin/customers/user123/bonus-points')
        .send(bonusData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockResult);
      expect(PointTransaction.awardBonus).toHaveBeenCalledWith('user123', 100, 'Customer service compensation', 'admin123');
    });

    it('should validate bonus points amount', async () => {
      const response = await request(app)
        .post('/admin/customers/user123/bonus-points')
        .send({ points: -10, reason: 'Test' })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('จำนวนแต้มต้องมากกว่า 0');
    });

    it('should require reason for bonus points', async () => {
      const response = await request(app)
        .post('/admin/customers/user123/bonus-points')
        .send({ points: 100 })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('กรุณาระบุเหตุผล');
    });
  });
});
