const PointTransaction = require('../../../models/PointTransaction');
const db = require('../../../config/database');

// Mock database
jest.mock('../../../config/database');

describe('PointTransaction Model', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('earnPoints', () => {
    it('should earn points successfully', async () => {
      const mockTransaction = {
        id: 'trans123',
        customer_id: 'user123',
        type: 'earned',
        points: 50,
        description: 'Order purchase',
        order_id: 'order123',
        created_at: '2024-01-01T00:00:00Z'
      };

      db.query.mockResolvedValue({ rows: [mockTransaction] });

      const result = await PointTransaction.earnPoints(
        'user123',
        50,
        'Order purchase',
        'order123'
      );

      expect(result).toEqual(mockTransaction);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO point_transactions'),
        ['user123', 'earned', 50, 'Order purchase', 'order123']
      );
    });

    it('should handle database error', async () => {
      db.query.mockRejectedValue(new Error('Database error'));

      await expect(PointTransaction.earnPoints('user123', 50, 'Test'))
        .rejects.toThrow('Database error');
    });

    it('should validate points amount', async () => {
      await expect(PointTransaction.earnPoints('user123', -10, 'Test'))
        .rejects.toThrow('จำนวนแต้มต้องมากกว่า 0');
    });

    it('should validate customer ID', async () => {
      await expect(PointTransaction.earnPoints('', 50, 'Test'))
        .rejects.toThrow('Customer ID is required');
    });
  });

  describe('redeemPoints', () => {
    it('should redeem points successfully', async () => {
      const mockTransaction = {
        id: 'trans456',
        customer_id: 'user123',
        type: 'redeemed',
        points: -30,
        description: 'Discount redemption',
        order_id: 'order456',
        created_at: '2024-01-01T00:00:00Z'
      };

      // Mock balance check
      db.query
        .mockResolvedValueOnce({ rows: [{ points_balance: 100 }] })
        .mockResolvedValueOnce({ rows: [mockTransaction] });

      const result = await PointTransaction.redeemPoints(
        'user123',
        30,
        'Discount redemption',
        'order456'
      );

      expect(result).toEqual(mockTransaction);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT points_balance'),
        ['user123']
      );
    });

    it('should handle insufficient balance', async () => {
      // Mock insufficient balance
      db.query.mockResolvedValue({ rows: [{ points_balance: 20 }] });

      await expect(PointTransaction.redeemPoints('user123', 30, 'Test'))
        .rejects.toThrow('แต้มไม่เพียงพอ');
    });

    it('should handle customer not found', async () => {
      db.query.mockResolvedValue({ rows: [] });

      await expect(PointTransaction.redeemPoints('nonexistent', 30, 'Test'))
        .rejects.toThrow('ไม่พบข้อมูลลูกค้า');
    });
  });

  describe('getBalance', () => {
    it('should get points balance successfully', async () => {
      const mockBalance = {
        current_balance: 150,
        total_earned: 500,
        total_redeemed: 350,
        pending_expiry: 50
      };

      db.query.mockResolvedValue({ rows: [mockBalance] });

      const result = await PointTransaction.getBalance('user123');

      expect(result).toEqual(mockBalance);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT'),
        ['user123']
      );
    });

    it('should return zero balance for new customer', async () => {
      db.query.mockResolvedValue({ rows: [] });

      const result = await PointTransaction.getBalance('newuser');

      expect(result).toEqual({
        current_balance: 0,
        total_earned: 0,
        total_redeemed: 0,
        pending_expiry: 0
      });
    });
  });

  describe('getTransactionHistory', () => {
    it('should get paginated transaction history', async () => {
      const mockTransactions = [
        {
          id: 'trans1',
          type: 'earned',
          points: 50,
          description: 'Order purchase',
          created_at: '2024-01-01T00:00:00Z'
        },
        {
          id: 'trans2',
          type: 'redeemed',
          points: -30,
          description: 'Discount redemption',
          created_at: '2024-01-02T00:00:00Z'
        }
      ];

      const mockCountResult = { rows: [{ count: '2' }] };

      db.query
        .mockResolvedValueOnce({ rows: mockTransactions })
        .mockResolvedValueOnce(mockCountResult);

      const result = await PointTransaction.getTransactionHistory('user123', 1, 10);

      expect(result.transactions).toEqual(mockTransactions);
      expect(result.pagination).toEqual({
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1
      });
    });

    it('should filter by transaction type', async () => {
      await PointTransaction.getTransactionHistory('user123', 1, 10, 'earned');

      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE customer_id = $1 AND type = $2'),
        expect.arrayContaining(['user123', 'earned'])
      );
    });

    it('should filter by date range', async () => {
      const startDate = '2024-01-01';
      const endDate = '2024-01-31';

      await PointTransaction.getTransactionHistory(
        'user123',
        1,
        10,
        null,
        startDate,
        endDate
      );

      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('AND created_at >= $3 AND created_at <= $4'),
        expect.arrayContaining(['user123', startDate, endDate])
      );
    });
  });

  describe('expirePoints', () => {
    it('should expire points successfully', async () => {
      const mockExpiredTransactions = [
        {
          id: 'exp1',
          customer_id: 'user123',
          type: 'expired',
          points: -20,
          description: 'Points expired after 1 year'
        }
      ];

      db.query.mockResolvedValue({ rows: mockExpiredTransactions });

      const result = await PointTransaction.expirePoints();

      expect(result).toEqual(mockExpiredTransactions);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT expire_points()')
      );
    });
  });

  describe('awardBonus', () => {
    it('should award bonus points successfully', async () => {
      const mockTransaction = {
        id: 'bonus123',
        customer_id: 'user123',
        type: 'bonus',
        points: 100,
        description: 'Customer service compensation',
        awarded_by: 'admin123',
        created_at: '2024-01-01T00:00:00Z'
      };

      db.query.mockResolvedValue({ rows: [mockTransaction] });

      const result = await PointTransaction.awardBonus(
        'user123',
        100,
        'Customer service compensation',
        'admin123'
      );

      expect(result).toEqual({
        success: true,
        points_awarded: 100,
        new_balance: mockTransaction.points,
        transaction_id: 'bonus123'
      });

      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO point_transactions'),
        expect.arrayContaining([
          'user123',
          'bonus',
          100,
          'Customer service compensation',
          'admin123'
        ])
      );
    });

    it('should validate bonus points amount', async () => {
      await expect(PointTransaction.awardBonus('user123', 0, 'Test', 'admin123'))
        .rejects.toThrow('จำนวนแต้มต้องมากกว่า 0');
    });

    it('should validate reason', async () => {
      await expect(PointTransaction.awardBonus('user123', 100, '', 'admin123'))
        .rejects.toThrow('กรุณาระบุเหตุผล');
    });

    it('should validate admin ID', async () => {
      await expect(PointTransaction.awardBonus('user123', 100, 'Test', ''))
        .rejects.toThrow('Admin ID is required');
    });
  });

  describe('getPointsEarningRate', () => {
    it('should calculate points earning rate', async () => {
      const mockRate = {
        base_rate: 1, // 1 point per 100 baht
        membership_multiplier: 1.5, // Silver member
        effective_rate: 1.5
      };

      db.query.mockResolvedValue({ rows: [mockRate] });

      const result = await PointTransaction.getPointsEarningRate('user123');

      expect(result).toEqual(mockRate);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT'),
        ['user123']
      );
    });
  });

  describe('calculatePointsForAmount', () => {
    it('should calculate points for order amount', async () => {
      // Mock earning rate
      db.query.mockResolvedValue({
        rows: [{
          base_rate: 1,
          membership_multiplier: 1.5,
          effective_rate: 1.5
        }]
      });

      const result = await PointTransaction.calculatePointsForAmount('user123', 1000);

      expect(result).toBe(15); // 1000 * 1.5 / 100
    });

    it('should handle zero amount', async () => {
      const result = await PointTransaction.calculatePointsForAmount('user123', 0);

      expect(result).toBe(0);
    });

    it('should handle negative amount', async () => {
      await expect(PointTransaction.calculatePointsForAmount('user123', -100))
        .rejects.toThrow('ยอดเงินต้องมากกว่าหรือเท่ากับ 0');
    });
  });

  describe('getMonthlyEarnings', () => {
    it('should get monthly points earnings', async () => {
      const mockEarnings = [
        { month: '2024-01', total_earned: 150 },
        { month: '2024-02', total_earned: 200 },
        { month: '2024-03', total_earned: 100 }
      ];

      db.query.mockResolvedValue({ rows: mockEarnings });

      const result = await PointTransaction.getMonthlyEarnings('user123', 3);

      expect(result).toEqual(mockEarnings);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('GROUP BY DATE_TRUNC'),
        ['user123', 3]
      );
    });
  });

  describe('validateTransactionData', () => {
    it('should validate valid transaction data', () => {
      const validData = {
        customer_id: 'user123',
        type: 'earned',
        points: 50,
        description: 'Order purchase'
      };

      expect(() => PointTransaction.validateTransactionData(validData))
        .not.toThrow();
    });

    it('should reject invalid transaction type', () => {
      const invalidData = {
        customer_id: 'user123',
        type: 'invalid',
        points: 50,
        description: 'Test'
      };

      expect(() => PointTransaction.validateTransactionData(invalidData))
        .toThrow('ประเภทการทำรายการไม่ถูกต้อง');
    });

    it('should reject zero points for earned type', () => {
      const invalidData = {
        customer_id: 'user123',
        type: 'earned',
        points: 0,
        description: 'Test'
      };

      expect(() => PointTransaction.validateTransactionData(invalidData))
        .toThrow('จำนวนแต้มต้องมากกว่า 0');
    });

    it('should reject missing description', () => {
      const invalidData = {
        customer_id: 'user123',
        type: 'earned',
        points: 50
      };

      expect(() => PointTransaction.validateTransactionData(invalidData))
        .toThrow('กรุณาระบุรายละเอียด');
    });
  });
});
