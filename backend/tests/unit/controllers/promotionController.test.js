const request = require('supertest');
const express = require('express');
const promotionController = require('../../../controllers/promotionController');
const Promotion = require('../../../models/Promotion');

// Mock dependencies
jest.mock('../../../models/Promotion');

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
app.get('/promotions', promotionController.getPromotions);
app.get('/promotions/:id', promotionController.getPromotionById);
app.get('/promotions/customer/active', mockAuth, promotionController.getActivePromotionsForCustomer);
app.post('/promotions/validate', mockAuth, promotionController.validatePromotion);
app.post('/admin/promotions', mockAdminAuth, promotionController.createPromotion);
app.put('/admin/promotions/:id', mockAdminAuth, promotionController.updatePromotion);
app.delete('/admin/promotions/:id', mockAdminAuth, promotionController.deletePromotion);
app.patch('/admin/promotions/:id/toggle', mockAdminAuth, promotionController.togglePromotionStatus);
app.get('/admin/promotions/:id/stats', mockAdminAuth, promotionController.getPromotionStats);
app.patch('/admin/promotions/bulk-update', mockAdminAuth, promotionController.bulkUpdateStatus);

describe('PromotionController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getPromotions', () => {
    it('should return paginated promotions list', async () => {
      const mockPromotions = {
        promotions: [
          {
            id: 'promo1',
            name: 'Test Promotion',
            discount_type: 'percentage',
            discount_value: 10,
            status: 'active'
          }
        ],
        pagination: {
          page: 1,
          limit: 10,
          total: 1,
          totalPages: 1
        }
      };

      Promotion.getAll.mockResolvedValue(mockPromotions);

      const response = await request(app)
        .get('/promotions?page=1&limit=10&status=active')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockPromotions);
      expect(Promotion.getAll).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        status: 'active'
      });
    });

    it('should handle database error', async () => {
      Promotion.getAll.mockRejectedValue(new Error('Database error'));

      const response = await request(app)
        .get('/promotions')
        .expect(500);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('เกิดข้อผิดพลาดในการดึงข้อมูลโปรโมชั่น');
    });
  });

  describe('getPromotionById', () => {
    it('should return promotion by id', async () => {
      const mockPromotion = {
        id: 'promo1',
        name: 'Test Promotion',
        discount_type: 'percentage',
        discount_value: 10,
        status: 'active'
      };

      Promotion.findById.mockResolvedValue(mockPromotion);

      const response = await request(app)
        .get('/promotions/promo1')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockPromotion);
      expect(Promotion.findById).toHaveBeenCalledWith('promo1');
    });

    it('should handle promotion not found', async () => {
      Promotion.findById.mockResolvedValue(null);

      const response = await request(app)
        .get('/promotions/nonexistent')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('ไม่พบโปรโมชั่น');
    });
  });

  describe('getActivePromotionsForCustomer', () => {
    it('should return active promotions for customer', async () => {
      const mockPromotions = [
        {
          id: 'promo1',
          name: 'Customer Promotion',
          discount_type: 'percentage',
          discount_value: 15,
          status: 'active'
        }
      ];

      Promotion.getActiveForCustomer.mockResolvedValue(mockPromotions);

      const response = await request(app)
        .get('/promotions/customer/active')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockPromotions);
      expect(Promotion.getActiveForCustomer).toHaveBeenCalledWith('user123');
    });
  });

  describe('validatePromotion', () => {
    it('should validate promotion successfully', async () => {
      const validationData = {
        promotion_id: 'promo1',
        order_amount: 500,
        customer_id: 'user123'
      };

      const mockValidation = {
        valid: true,
        discount_amount: 50,
        final_amount: 450,
        promotion: {
          id: 'promo1',
          name: 'Test Promotion'
        }
      };

      Promotion.validateForOrder.mockResolvedValue(mockValidation);

      const response = await request(app)
        .post('/promotions/validate')
        .send(validationData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockValidation);
    });

    it('should handle invalid promotion', async () => {
      const validationData = {
        promotion_id: 'promo1',
        order_amount: 100,
        customer_id: 'user123'
      };

      const mockValidation = {
        valid: false,
        reason: 'ยอดสั่งซื้อไม่ถึงขั้นต่ำ'
      };

      Promotion.validateForOrder.mockResolvedValue(mockValidation);

      const response = await request(app)
        .post('/promotions/validate')
        .send(validationData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('ยอดสั่งซื้อไม่ถึงขั้นต่ำ');
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/promotions/validate')
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('ข้อมูลไม่ครบถ้วน');
    });
  });

  describe('createPromotion (Admin)', () => {
    it('should create promotion successfully', async () => {
      const promotionData = {
        name: 'New Promotion',
        description: 'Test promotion',
        discount_type: 'percentage',
        discount_value: 20,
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

      Promotion.create.mockResolvedValue(mockCreatedPromotion);

      const response = await request(app)
        .post('/admin/promotions')
        .send(promotionData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockCreatedPromotion);
      expect(Promotion.create).toHaveBeenCalledWith(promotionData);
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/admin/promotions')
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('ข้อมูลไม่ครบถ้วน');
    });

    it('should validate discount value for percentage type', async () => {
      const promotionData = {
        name: 'Invalid Promotion',
        discount_type: 'percentage',
        discount_value: 150, // Invalid: > 100%
        start_date: '2024-01-01T00:00:00Z',
        end_date: '2024-12-31T23:59:59Z'
      };

      const response = await request(app)
        .post('/admin/promotions')
        .send(promotionData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('เปอร์เซ็นต์ส่วนลดต้องอยู่ระหว่าง 0-100');
    });

    it('should validate date range', async () => {
      const promotionData = {
        name: 'Invalid Date Promotion',
        discount_type: 'percentage',
        discount_value: 10,
        start_date: '2024-12-31T23:59:59Z',
        end_date: '2024-01-01T00:00:00Z' // End before start
      };

      const response = await request(app)
        .post('/admin/promotions')
        .send(promotionData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('วันที่สิ้นสุดต้องมากกว่าวันที่เริ่มต้น');
    });
  });

  describe('updatePromotion (Admin)', () => {
    it('should update promotion successfully', async () => {
      const updateData = {
        name: 'Updated Promotion',
        discount_value: 25
      };

      const mockUpdatedPromotion = {
        id: 'promo1',
        name: 'Updated Promotion',
        discount_type: 'percentage',
        discount_value: 25,
        status: 'active'
      };

      Promotion.update.mockResolvedValue(mockUpdatedPromotion);

      const response = await request(app)
        .put('/admin/promotions/promo1')
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockUpdatedPromotion);
      expect(Promotion.update).toHaveBeenCalledWith('promo1', updateData);
    });

    it('should handle promotion not found', async () => {
      Promotion.update.mockResolvedValue(null);

      const response = await request(app)
        .put('/admin/promotions/nonexistent')
        .send({ name: 'Updated' })
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('ไม่พบโปรโมชั่น');
    });
  });

  describe('deletePromotion (Admin)', () => {
    it('should delete promotion successfully', async () => {
      Promotion.delete.mockResolvedValue(true);

      const response = await request(app)
        .delete('/admin/promotions/promo1')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('ลบโปรโมชั่นเรียบร้อยแล้ว');
      expect(Promotion.delete).toHaveBeenCalledWith('promo1');
    });

    it('should handle promotion not found', async () => {
      Promotion.delete.mockResolvedValue(false);

      const response = await request(app)
        .delete('/admin/promotions/nonexistent')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('ไม่พบโปรโมชั่น');
    });
  });

  describe('togglePromotionStatus (Admin)', () => {
    it('should toggle promotion status successfully', async () => {
      const mockUpdatedPromotion = {
        id: 'promo1',
        name: 'Test Promotion',
        status: 'inactive'
      };

      Promotion.toggleStatus.mockResolvedValue(mockUpdatedPromotion);

      const response = await request(app)
        .patch('/admin/promotions/promo1/toggle')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockUpdatedPromotion);
      expect(Promotion.toggleStatus).toHaveBeenCalledWith('promo1');
    });
  });

  describe('getPromotionStats (Admin)', () => {
    it('should return promotion statistics', async () => {
      const mockStats = {
        promotion_id: 'promo1',
        statistics: {
          total_usage: 50,
          unique_customers: 30,
          total_discount_given: 2500,
          avg_discount_per_use: 50,
          first_used: '2024-01-01T00:00:00Z',
          last_used: '2024-01-15T12:00:00Z'
        }
      };

      Promotion.getStatistics.mockResolvedValue(mockStats);

      const response = await request(app)
        .get('/admin/promotions/promo1/stats')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockStats);
      expect(Promotion.getStatistics).toHaveBeenCalledWith('promo1');
    });
  });

  describe('bulkUpdateStatus (Admin)', () => {
    it('should bulk update promotion status successfully', async () => {
      const bulkData = {
        promotion_ids: ['promo1', 'promo2'],
        status: 'inactive'
      };

      const mockResult = {
        updated_count: 2,
        updated_promotions: ['promo1', 'promo2']
      };

      Promotion.bulkUpdateStatus.mockResolvedValue(mockResult);

      const response = await request(app)
        .patch('/admin/promotions/bulk-update')
        .send(bulkData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockResult);
      expect(Promotion.bulkUpdateStatus).toHaveBeenCalledWith(['promo1', 'promo2'], 'inactive');
    });

    it('should validate bulk update data', async () => {
      const response = await request(app)
        .patch('/admin/promotions/bulk-update')
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('ข้อมูลไม่ครบถ้วน');
    });

    it('should validate promotion_ids array', async () => {
      const response = await request(app)
        .patch('/admin/promotions/bulk-update')
        .send({
          promotion_ids: [],
          status: 'active'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('กรุณาเลือกโปรโมชั่นอย่างน้อย 1 รายการ');
    });
  });
});
