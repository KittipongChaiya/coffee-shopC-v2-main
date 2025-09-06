const Promotion = require('../../../models/Promotion');
const db = require('../../../config/database');

// Mock database
jest.mock('../../../config/database');

describe('Promotion Model', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create promotion successfully', async () => {
      const promotionData = {
        name: 'Test Promotion',
        description: 'Test description',
        discount_type: 'percentage',
        discount_value: 10,
        start_date: '2024-01-01T00:00:00Z',
        end_date: '2024-12-31T23:59:59Z',
        minimum_membership_level: 'bronze',
        usage_limit_per_customer: 1,
        status: 'active'
      };

      const mockCreatedPromotion = {
        id: 'promo123',
        ...promotionData,
        created_at: '2024-01-01T00:00:00Z'
      };

      db.query.mockResolvedValue({ rows: [mockCreatedPromotion] });

      const result = await Promotion.create(promotionData);

      expect(result).toEqual(mockCreatedPromotion);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO promotions'),
        expect.arrayContaining([
          promotionData.name,
          promotionData.description,
          promotionData.discount_type,
          promotionData.discount_value
        ])
      );
    });

    it('should validate required fields', async () => {
      const invalidData = {
        // Missing required fields
        description: 'Test'
      };

      await expect(Promotion.create(invalidData))
        .rejects.toThrow('ข้อมูลไม่ครบถ้วน');
    });

    it('should validate discount value for percentage type', async () => {
      const invalidData = {
        name: 'Test',
        discount_type: 'percentage',
        discount_value: 150, // > 100%
        start_date: '2024-01-01T00:00:00Z',
        end_date: '2024-12-31T23:59:59Z'
      };

      await expect(Promotion.create(invalidData))
        .rejects.toThrow('เปอร์เซ็นต์ส่วนลดต้องอยู่ระหว่าง 0-100');
    });

    it('should validate date range', async () => {
      const invalidData = {
        name: 'Test',
        discount_type: 'percentage',
        discount_value: 10,
        start_date: '2024-12-31T23:59:59Z',
        end_date: '2024-01-01T00:00:00Z' // End before start
      };

      await expect(Promotion.create(invalidData))
        .rejects.toThrow('วันที่สิ้นสุดต้องมากกว่าวันที่เริ่มต้น');
    });
  });

  describe('findById', () => {
    it('should find promotion by id', async () => {
      const mockPromotion = {
        id: 'promo123',
        name: 'Test Promotion',
        discount_type: 'percentage',
        discount_value: 10,
        status: 'active'
      };

      db.query.mockResolvedValue({ rows: [mockPromotion] });

      const result = await Promotion.findById('promo123');

      expect(result).toEqual(mockPromotion);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT * FROM promotions WHERE id = $1'),
        ['promo123']
      );
    });

    it('should return null if promotion not found', async () => {
      db.query.mockResolvedValue({ rows: [] });

      const result = await Promotion.findById('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('getAll', () => {
    it('should get paginated promotions list', async () => {
      const mockPromotions = [
        {
          id: 'promo1',
          name: 'Promotion 1',
          status: 'active'
        },
        {
          id: 'promo2',
          name: 'Promotion 2',
          status: 'inactive'
        }
      ];

      const mockCountResult = { rows: [{ count: '2' }] };

      db.query
        .mockResolvedValueOnce({ rows: mockPromotions })
        .mockResolvedValueOnce(mockCountResult);

      const result = await Promotion.getAll({
        page: 1,
        limit: 10,
        status: 'active'
      });

      expect(result.promotions).toEqual(mockPromotions);
      expect(result.pagination).toEqual({
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1
      });
    });

    it('should filter by status', async () => {
      await Promotion.getAll({ status: 'active' });

      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE status = $1'),
        expect.arrayContaining(['active'])
      );
    });

    it('should filter by discount type', async () => {
      await Promotion.getAll({ discount_type: 'percentage' });

      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE discount_type = $1'),
        expect.arrayContaining(['percentage'])
      );
    });

    it('should search by name', async () => {
      await Promotion.getAll({ search: 'test' });

      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE name ILIKE $1'),
        expect.arrayContaining(['%test%'])
      );
    });
  });

  describe('update', () => {
    it('should update promotion successfully', async () => {
      const updateData = {
        name: 'Updated Promotion',
        discount_value: 15
      };

      const mockUpdatedPromotion = {
        id: 'promo123',
        name: 'Updated Promotion',
        discount_type: 'percentage',
        discount_value: 15,
        status: 'active'
      };

      db.query.mockResolvedValue({ rows: [mockUpdatedPromotion] });

      const result = await Promotion.update('promo123', updateData);

      expect(result).toEqual(mockUpdatedPromotion);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE promotions SET'),
        expect.arrayContaining(['promo123'])
      );
    });

    it('should return null if promotion not found', async () => {
      db.query.mockResolvedValue({ rows: [] });

      const result = await Promotion.update('nonexistent', { name: 'Test' });

      expect(result).toBeNull();
    });
  });

  describe('delete', () => {
    it('should delete promotion successfully', async () => {
      db.query.mockResolvedValue({ rowCount: 1 });

      const result = await Promotion.delete('promo123');

      expect(result).toBe(true);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('DELETE FROM promotions WHERE id = $1'),
        ['promo123']
      );
    });

    it('should return false if promotion not found', async () => {
      db.query.mockResolvedValue({ rowCount: 0 });

      const result = await Promotion.delete('nonexistent');

      expect(result).toBe(false);
    });
  });

  describe('validateForOrder', () => {
    it('should validate promotion for order successfully', async () => {
      const mockPromotion = {
        id: 'promo123',
        name: 'Test Promotion',
        discount_type: 'percentage',
        discount_value: 10,
        min_order_amount: 100,
        max_discount_amount: 50,
        status: 'active',
        start_date: '2024-01-01T00:00:00Z',
        end_date: '2024-12-31T23:59:59Z',
        minimum_membership_level: 'bronze',
        usage_limit: 100,
        current_usage: 50,
        usage_limit_per_customer: 1
      };

      const mockCustomerProfile = {
        membership_level: 'silver',
        usage_count: 0
      };

      db.query
        .mockResolvedValueOnce({ rows: [mockPromotion] })
        .mockResolvedValueOnce({ rows: [mockCustomerProfile] });

      const result = await Promotion.validateForOrder('promo123', 500, 'user123');

      expect(result.valid).toBe(true);
      expect(result.discount_amount).toBe(50); // 10% of 500, capped at 50
      expect(result.final_amount).toBe(450);
    });

    it('should reject if promotion not found', async () => {
      db.query.mockResolvedValue({ rows: [] });

      const result = await Promotion.validateForOrder('nonexistent', 500, 'user123');

      expect(result.valid).toBe(false);
      expect(result.reason).toBe('ไม่พบโปรโมชั่น');
    });

    it('should reject if promotion is inactive', async () => {
      const mockPromotion = {
        id: 'promo123',
        status: 'inactive'
      };

      db.query.mockResolvedValue({ rows: [mockPromotion] });

      const result = await Promotion.validateForOrder('promo123', 500, 'user123');

      expect(result.valid).toBe(false);
      expect(result.reason).toBe('โปรโมชั่นไม่ได้เปิดใช้งาน');
    });

    it('should reject if order amount below minimum', async () => {
      const mockPromotion = {
        id: 'promo123',
        status: 'active',
        min_order_amount: 1000,
        start_date: '2024-01-01T00:00:00Z',
        end_date: '2024-12-31T23:59:59Z'
      };

      db.query.mockResolvedValue({ rows: [mockPromotion] });

      const result = await Promotion.validateForOrder('promo123', 500, 'user123');

      expect(result.valid).toBe(false);
      expect(result.reason).toBe('ยอดสั่งซื้อไม่ถึงขั้นต่ำ');
    });

    it('should reject if usage limit exceeded', async () => {
      const mockPromotion = {
        id: 'promo123',
        status: 'active',
        min_order_amount: 100,
        usage_limit: 100,
        current_usage: 100,
        start_date: '2024-01-01T00:00:00Z',
        end_date: '2024-12-31T23:59:59Z'
      };

      db.query.mockResolvedValue({ rows: [mockPromotion] });

      const result = await Promotion.validateForOrder('promo123', 500, 'user123');

      expect(result.valid).toBe(false);
      expect(result.reason).toBe('โปรโมชั่นถูกใช้งานครบจำนวนแล้ว');
    });

    it('should reject if customer usage limit exceeded', async () => {
      const mockPromotion = {
        id: 'promo123',
        status: 'active',
        min_order_amount: 100,
        usage_limit_per_customer: 1,
        start_date: '2024-01-01T00:00:00Z',
        end_date: '2024-12-31T23:59:59Z'
      };

      const mockCustomerProfile = {
        membership_level: 'bronze',
        usage_count: 1
      };

      db.query
        .mockResolvedValueOnce({ rows: [mockPromotion] })
        .mockResolvedValueOnce({ rows: [mockCustomerProfile] });

      const result = await Promotion.validateForOrder('promo123', 500, 'user123');

      expect(result.valid).toBe(false);
      expect(result.reason).toBe('คุณใช้โปรโมชั่นนี้ครบจำนวนแล้ว');
    });
  });

  describe('calculateDiscount', () => {
    it('should calculate percentage discount', () => {
      const promotion = {
        discount_type: 'percentage',
        discount_value: 10,
        max_discount_amount: 50
      };

      const result = Promotion.calculateDiscount(promotion, 600);

      expect(result).toBe(50); // 10% of 600 = 60, capped at 50
    });

    it('should calculate fixed amount discount', () => {
      const promotion = {
        discount_type: 'fixed_amount',
        discount_value: 100
      };

      const result = Promotion.calculateDiscount(promotion, 500);

      expect(result).toBe(100);
    });

    it('should not exceed order amount for fixed discount', () => {
      const promotion = {
        discount_type: 'fixed_amount',
        discount_value: 600
      };

      const result = Promotion.calculateDiscount(promotion, 500);

      expect(result).toBe(500); // Cannot exceed order amount
    });

    it('should handle free shipping discount', () => {
      const promotion = {
        discount_type: 'free_shipping',
        discount_value: 0
      };

      const result = Promotion.calculateDiscount(promotion, 500);

      expect(result).toBe(0); // Free shipping handled separately
    });
  });

  describe('getActiveForCustomer', () => {
    it('should get active promotions for customer', async () => {
      const mockPromotions = [
        {
          id: 'promo1',
          name: 'Customer Promotion',
          discount_type: 'percentage',
          discount_value: 15,
          status: 'active'
        }
      ];

      const mockCustomerProfile = {
        membership_level: 'silver'
      };

      db.query
        .mockResolvedValueOnce({ rows: [mockCustomerProfile] })
        .mockResolvedValueOnce({ rows: mockPromotions });

      const result = await Promotion.getActiveForCustomer('user123');

      expect(result).toEqual(mockPromotions);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE status = \'active\''),
        expect.arrayContaining(['user123'])
      );
    });
  });

  describe('getStatistics', () => {
    it('should get promotion statistics', async () => {
      const mockStats = {
        promotion_id: 'promo123',
        statistics: {
          total_usage: 50,
          unique_customers: 30,
          total_discount_given: 2500,
          avg_discount_per_use: 50,
          first_used: '2024-01-01T00:00:00Z',
          last_used: '2024-01-15T12:00:00Z'
        }
      };

      db.query.mockResolvedValue({ rows: [mockStats.statistics] });

      const result = await Promotion.getStatistics('promo123');

      expect(result).toEqual(mockStats);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT'),
        ['promo123']
      );
    });
  });

  describe('toggleStatus', () => {
    it('should toggle promotion status from active to inactive', async () => {
      const mockPromotion = {
        id: 'promo123',
        status: 'active'
      };

      const mockUpdatedPromotion = {
        id: 'promo123',
        status: 'inactive'
      };

      db.query
        .mockResolvedValueOnce({ rows: [mockPromotion] })
        .mockResolvedValueOnce({ rows: [mockUpdatedPromotion] });

      const result = await Promotion.toggleStatus('promo123');

      expect(result).toEqual(mockUpdatedPromotion);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE promotions SET status = $1'),
        ['inactive', 'promo123']
      );
    });

    it('should toggle promotion status from inactive to active', async () => {
      const mockPromotion = {
        id: 'promo123',
        status: 'inactive'
      };

      const mockUpdatedPromotion = {
        id: 'promo123',
        status: 'active'
      };

      db.query
        .mockResolvedValueOnce({ rows: [mockPromotion] })
        .mockResolvedValueOnce({ rows: [mockUpdatedPromotion] });

      const result = await Promotion.toggleStatus('promo123');

      expect(result).toEqual(mockUpdatedPromotion);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE promotions SET status = $1'),
        ['active', 'promo123']
      );
    });
  });

  describe('bulkUpdateStatus', () => {
    it('should bulk update promotion status', async () => {
      const promotionIds = ['promo1', 'promo2', 'promo3'];
      const newStatus = 'inactive';

      const mockResult = {
        updated_count: 3,
        updated_promotions: promotionIds
      };

      db.query.mockResolvedValue({ rowCount: 3 });

      const result = await Promotion.bulkUpdateStatus(promotionIds, newStatus);

      expect(result).toEqual(mockResult);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE promotions SET status = $1 WHERE id = ANY($2)'),
        [newStatus, promotionIds]
      );
    });

    it('should validate promotion IDs array', async () => {
      await expect(Promotion.bulkUpdateStatus([], 'active'))
        .rejects.toThrow('กรุณาเลือกโปรโมชั่นอย่างน้อย 1 รายการ');
    });

    it('should validate status value', async () => {
      await expect(Promotion.bulkUpdateStatus(['promo1'], 'invalid'))
        .rejects.toThrow('สถานะไม่ถูกต้อง');
    });
  });
});
