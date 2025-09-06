const request = require('supertest');
const app = require('../../server');
const db = require('../../config/database');
const jwt = require('jsonwebtoken');

describe('Promotion API Integration Tests', () => {
  let customerToken;
  let adminToken;
  let testPromotionId;
  let testCustomerId;

  beforeAll(async () => {
    // Create test users
    const testCustomer = await db.query(`
      INSERT INTO users (username, email, password_hash, role, status)
      VALUES ('testcustomer', 'customer@test.com', '$2b$10$test', 'customer', 'active')
      RETURNING id
    `);
    testCustomerId = testCustomer.rows[0].id;

    // Create customer profile
    await db.query(`
      INSERT INTO customer_profiles (user_id, first_name, last_name, phone, points_balance, membership_level)
      VALUES ($1, 'Test', 'Customer', '0812345678', 100, 'silver')
    `, [testCustomerId]);

    const testAdmin = await db.query(`
      INSERT INTO users (username, email, password_hash, role, status)
      VALUES ('testadmin', 'admin@test.com', '$2b$10$test', 'admin', 'active')
      RETURNING id
    `);

    // Generate tokens
    customerToken = jwt.sign(
      { id: testCustomerId, role: 'customer' },
      process.env.JWT_SECRET || 'test-secret',
      { expiresIn: '1h' }
    );

    adminToken = jwt.sign(
      { id: testAdmin.rows[0].id, role: 'admin' },
      process.env.JWT_SECRET || 'test-secret',
      { expiresIn: '1h' }
    );

    // Create test promotion
    const testPromotion = await db.query(`
      INSERT INTO promotions (
        name, description, discount_type, discount_value,
        start_date, end_date, minimum_membership_level,
        usage_limit_per_customer, status
      )
      VALUES (
        'Test Promotion', 'Test description', 'percentage', 10,
        '2024-01-01', '2024-12-31', 'bronze',
        1, 'active'
      )
      RETURNING id
    `);
    testPromotionId = testPromotion.rows[0].id;
  });

  afterAll(async () => {
    // Clean up test data
    await db.query('DELETE FROM promotion_usage WHERE promotion_id = $1', [testPromotionId]);
    await db.query('DELETE FROM promotions WHERE id = $1', [testPromotionId]);
    await db.query('DELETE FROM customer_profiles WHERE user_id = $1', [testCustomerId]);
    await db.query('DELETE FROM users WHERE email IN ($1, $2)', ['customer@test.com', 'admin@test.com']);
    await db.end();
  });

  describe('GET /api/promotions', () => {
    it('should get paginated promotions list', async () => {
      const response = await request(app)
        .get('/api/promotions?page=1&limit=10')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('promotions');
      expect(response.body.data).toHaveProperty('pagination');
      expect(Array.isArray(response.body.data.promotions)).toBe(true);
    });

    it('should filter by status', async () => {
      const response = await request(app)
        .get('/api/promotions?status=active')
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.promotions.forEach(promotion => {
        expect(promotion.status).toBe('active');
      });
    });

    it('should filter by discount type', async () => {
      const response = await request(app)
        .get('/api/promotions?discount_type=percentage')
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.promotions.forEach(promotion => {
        expect(promotion.discount_type).toBe('percentage');
      });
    });

    it('should search by name', async () => {
      const response = await request(app)
        .get('/api/promotions?search=Test')
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  describe('GET /api/promotions/:id', () => {
    it('should get promotion by id', async () => {
      const response = await request(app)
        .get(`/api/promotions/${testPromotionId}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('id', testPromotionId);
      expect(response.body.data).toHaveProperty('name', 'Test Promotion');
    });

    it('should return 404 for non-existent promotion', async () => {
      const response = await request(app)
        .get('/api/promotions/00000000-0000-0000-0000-000000000000')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('ไม่พบโปรโมชั่น');
    });
  });

  describe('GET /api/promotions/customer/active', () => {
    it('should get active promotions for customer', async () => {
      const response = await request(app)
        .get('/api/promotions/customer/active')
        .set('Authorization', `Bearer ${customerToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/promotions/customer/active')
        .expect(401);
    });
  });

  describe('POST /api/promotions/validate', () => {
    it('should validate promotion successfully', async () => {
      const validationData = {
        promotion_id: testPromotionId,
        order_amount: 500,
        customer_id: testCustomerId
      };

      const response = await request(app)
        .post('/api/promotions/validate')
        .set('Authorization', `Bearer ${customerToken}`)
        .send(validationData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('valid');
      expect(response.body.data).toHaveProperty('discount_amount');
      expect(response.body.data).toHaveProperty('final_amount');
    });

    it('should reject invalid promotion', async () => {
      const validationData = {
        promotion_id: '00000000-0000-0000-0000-000000000000',
        order_amount: 500,
        customer_id: testCustomerId
      };

      const response = await request(app)
        .post('/api/promotions/validate')
        .set('Authorization', `Bearer ${customerToken}`)
        .send(validationData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/api/promotions/validate')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('ข้อมูลไม่ครบถ้วน');
    });

    it('should require authentication', async () => {
      await request(app)
        .post('/api/promotions/validate')
        .send({ promotion_id: testPromotionId, order_amount: 500 })
        .expect(401);
    });
  });

  describe('Admin Endpoints', () => {
    describe('POST /api/promotions/admin/promotions', () => {
      it('should create promotion successfully', async () => {
        const promotionData = {
          name: 'New Test Promotion',
          description: 'New test description',
          discount_type: 'percentage',
          discount_value: 15,
          start_date: '2024-01-01T00:00:00Z',
          end_date: '2024-12-31T23:59:59Z',
          minimum_membership_level: 'bronze',
          usage_limit_per_customer: 1,
          status: 'active'
        };

        const response = await request(app)
          .post('/api/promotions/admin/promotions')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(promotionData)
          .expect(201);

        expect(response.body.success).toBe(true);
        expect(response.body.data).toHaveProperty('id');
        expect(response.body.data.name).toBe('New Test Promotion');

        // Cleanup
        await db.query('DELETE FROM promotions WHERE id = $1', [response.body.data.id]);
      });

      it('should validate required fields', async () => {
        const response = await request(app)
          .post('/api/promotions/admin/promotions')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({})
          .expect(400);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toContain('ข้อมูลไม่ครบถ้วน');
      });

      it('should validate discount value for percentage type', async () => {
        const promotionData = {
          name: 'Invalid Promotion',
          discount_type: 'percentage',
          discount_value: 150,
          start_date: '2024-01-01T00:00:00Z',
          end_date: '2024-12-31T23:59:59Z'
        };

        const response = await request(app)
          .post('/api/promotions/admin/promotions')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(promotionData)
          .expect(400);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toContain('เปอร์เซ็นต์ส่วนลดต้องอยู่ระหว่าง 0-100');
      });

      it('should require admin role', async () => {
        await request(app)
          .post('/api/promotions/admin/promotions')
          .set('Authorization', `Bearer ${customerToken}`)
          .send({ name: 'Test' })
          .expect(403);
      });
    });

    describe('PUT /api/promotions/admin/promotions/:id', () => {
      it('should update promotion successfully', async () => {
        const updateData = {
          name: 'Updated Test Promotion',
          discount_value: 20
        };

        const response = await request(app)
          .put(`/api/promotions/admin/promotions/${testPromotionId}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send(updateData)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.name).toBe('Updated Test Promotion');
        expect(response.body.data.discount_value).toBe(20);
      });

      it('should return 404 for non-existent promotion', async () => {
        const response = await request(app)
          .put('/api/promotions/admin/promotions/00000000-0000-0000-0000-000000000000')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ name: 'Updated' })
          .expect(404);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe('ไม่พบโปรโมชั่น');
      });

      it('should require admin role', async () => {
        await request(app)
          .put(`/api/promotions/admin/promotions/${testPromotionId}`)
          .set('Authorization', `Bearer ${customerToken}`)
          .send({ name: 'Updated' })
          .expect(403);
      });
    });

    describe('DELETE /api/promotions/admin/promotions/:id', () => {
      it('should delete promotion successfully', async () => {
        // Create a promotion to delete
        const promotionToDelete = await db.query(`
          INSERT INTO promotions (
            name, discount_type, discount_value,
            start_date, end_date, minimum_membership_level,
            usage_limit_per_customer, status
          )
          VALUES (
            'To Delete', 'percentage', 5,
            '2024-01-01', '2024-12-31', 'bronze',
            1, 'active'
          )
          RETURNING id
        `);

        const response = await request(app)
          .delete(`/api/promotions/admin/promotions/${promotionToDelete.rows[0].id}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.message).toBe('ลบโปรโมชั่นเรียบร้อยแล้ว');
      });

      it('should return 404 for non-existent promotion', async () => {
        const response = await request(app)
          .delete('/api/promotions/admin/promotions/00000000-0000-0000-0000-000000000000')
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(404);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe('ไม่พบโปรโมชั่น');
      });

      it('should require admin role', async () => {
        await request(app)
          .delete(`/api/promotions/admin/promotions/${testPromotionId}`)
          .set('Authorization', `Bearer ${customerToken}`)
          .expect(403);
      });
    });

    describe('PATCH /api/promotions/admin/promotions/:id/toggle', () => {
      it('should toggle promotion status successfully', async () => {
        const response = await request(app)
          .patch(`/api/promotions/admin/promotions/${testPromotionId}/toggle`)
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data).toHaveProperty('status');
      });

      it('should require admin role', async () => {
        await request(app)
          .patch(`/api/promotions/admin/promotions/${testPromotionId}/toggle`)
          .set('Authorization', `Bearer ${customerToken}`)
          .expect(403);
      });
    });

    describe('GET /api/promotions/admin/promotions/:id/stats', () => {
      it('should get promotion statistics', async () => {
        const response = await request(app)
          .get(`/api/promotions/admin/promotions/${testPromotionId}/stats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data).toHaveProperty('promotion_id');
        expect(response.body.data).toHaveProperty('statistics');
      });

      it('should require admin role', async () => {
        await request(app)
          .get(`/api/promotions/admin/promotions/${testPromotionId}/stats`)
          .set('Authorization', `Bearer ${customerToken}`)
          .expect(403);
      });
    });

    describe('PATCH /api/promotions/admin/promotions/bulk-update', () => {
      it('should bulk update promotion status successfully', async () => {
        // Create additional promotions for bulk update
        const promo1 = await db.query(`
          INSERT INTO promotions (
            name, discount_type, discount_value,
            start_date, end_date, minimum_membership_level,
            usage_limit_per_customer, status
          )
          VALUES (
            'Bulk Test 1', 'percentage', 5,
            '2024-01-01', '2024-12-31', 'bronze',
            1, 'active'
          )
          RETURNING id
        `);

        const promo2 = await db.query(`
          INSERT INTO promotions (
            name, discount_type, discount_value,
            start_date, end_date, minimum_membership_level,
            usage_limit_per_customer, status
          )
          VALUES (
            'Bulk Test 2', 'percentage', 5,
            '2024-01-01', '2024-12-31', 'bronze',
            1, 'active'
          )
          RETURNING id
        `);

        const bulkData = {
          promotion_ids: [promo1.rows[0].id, promo2.rows[0].id],
          status: 'inactive'
        };

        const response = await request(app)
          .patch('/api/promotions/admin/promotions/bulk-update')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(bulkData)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data).toHaveProperty('updated_count', 2);

        // Cleanup
        await db.query('DELETE FROM promotions WHERE id IN ($1, $2)', [promo1.rows[0].id, promo2.rows[0].id]);
      });

      it('should validate bulk update data', async () => {
        const response = await request(app)
          .patch('/api/promotions/admin/promotions/bulk-update')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({})
          .expect(400);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toContain('ข้อมูลไม่ครบถ้วน');
      });

      it('should require admin role', async () => {
        await request(app)
          .patch('/api/promotions/admin/promotions/bulk-update')
          .set('Authorization', `Bearer ${customerToken}`)
          .send({ promotion_ids: [testPromotionId], status: 'inactive' })
          .expect(403);
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle database errors gracefully', async () => {
      // Mock database error by using malformed UUID
      const response = await request(app)
        .get('/api/promotions/invalid-uuid')
        .expect(500);

      expect(response.body.success).toBe(false);
    });

    it('should handle validation errors', async () => {
      const response = await request(app)
        .post('/api/promotions/validate')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          promotion_id: testPromotionId,
          order_amount: 'invalid-amount'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('Rate Limiting', () => {
    it('should handle multiple requests within limits', async () => {
      const promises = Array(5).fill().map(() =>
        request(app)
          .get('/api/promotions')
      );

      const responses = await Promise.all(promises);
      responses.forEach(response => {
        expect(response.status).toBe(200);
      });
    });
  });

  describe('Data Validation', () => {
    it('should validate promotion creation data types', async () => {
      const response = await request(app)
        .post('/api/promotions/admin/promotions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 123, // Should be string
          discount_type: 'percentage',
          discount_value: 'invalid' // Should be number
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should validate date formats', async () => {
      const response = await request(app)
        .post('/api/promotions/admin/promotions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Test',
          discount_type: 'percentage',
          discount_value: 10,
          start_date: 'invalid-date',
          end_date: '2024-12-31T23:59:59Z'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });
});
