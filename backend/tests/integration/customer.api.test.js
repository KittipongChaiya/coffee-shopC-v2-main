const request = require('supertest');
const app = require('../../server');
const db = require('../../config/database');
const jwt = require('jsonwebtoken');

describe('Customer API Integration Tests', () => {
  let customerToken;
  let adminToken;
  let testCustomerId;
  let testUserId;

  beforeAll(async () => {
    // Create test user and customer profile
    const testUser = await db.query(`
      INSERT INTO users (username, email, password_hash, role, status)
      VALUES ('testcustomer', 'customer@test.com', '$2b$10$test', 'customer', 'active')
      RETURNING id
    `);
    testUserId = testUser.rows[0].id;

    const testCustomer = await db.query(`
      INSERT INTO customer_profiles (user_id, first_name, last_name, phone, points_balance, membership_level)
      VALUES ($1, 'Test', 'Customer', '0812345678', 100, 'silver')
      RETURNING id
    `, [testUserId]);
    testCustomerId = testCustomer.rows[0].id;

    // Create admin user
    const adminUser = await db.query(`
      INSERT INTO users (username, email, password_hash, role, status)
      VALUES ('testadmin', 'admin@test.com', '$2b$10$test', 'admin', 'active')
      RETURNING id
    `);

    // Generate tokens
    customerToken = jwt.sign(
      { id: testUserId, role: 'customer' },
      process.env.JWT_SECRET || 'test-secret',
      { expiresIn: '1h' }
    );

    adminToken = jwt.sign(
      { id: adminUser.rows[0].id, role: 'admin' },
      process.env.JWT_SECRET || 'test-secret',
      { expiresIn: '1h' }
    );
  });

  afterAll(async () => {
    // Clean up test data
    await db.query('DELETE FROM point_transactions WHERE customer_id = $1', [testUserId]);
    await db.query('DELETE FROM customer_profiles WHERE user_id = $1', [testUserId]);
    await db.query('DELETE FROM users WHERE email IN ($1, $2)', ['customer@test.com', 'admin@test.com']);
    await db.end();
  });

  describe('GET /api/customers/profile', () => {
    it('should get customer profile successfully', async () => {
      const response = await request(app)
        .get('/api/customers/profile')
        .set('Authorization', `Bearer ${customerToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('first_name', 'Test');
      expect(response.body.data).toHaveProperty('last_name', 'Customer');
      expect(response.body.data).toHaveProperty('points_balance', 100);
      expect(response.body.data).toHaveProperty('membership_level', 'silver');
    });

    it('should require authentication', async () => {
      await request(app)
        .get('/api/customers/profile')
        .expect(401);
    });

    it('should reject invalid token', async () => {
      await request(app)
        .get('/api/customers/profile')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });
  });

  describe('PUT /api/customers/profile', () => {
    it('should update customer profile successfully', async () => {
      const updateData = {
        first_name: 'Updated',
        last_name: 'Customer',
        phone: '0887654321',
        date_of_birth: '1990-01-01',
        address: '123 Updated Street'
      };

      const response = await request(app)
        .put('/api/customers/profile')
        .set('Authorization', `Bearer ${customerToken}`)
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.first_name).toBe('Updated');
      expect(response.body.data.phone).toBe('0887654321');
    });

    it('should validate phone format', async () => {
      const response = await request(app)
        .put('/api/customers/profile')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          first_name: 'Test',
          last_name: 'Customer',
          phone: 'invalid-phone'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('รูปแบบเบอร์โทรไม่ถูกต้อง');
    });

    it('should require authentication', async () => {
      await request(app)
        .put('/api/customers/profile')
        .send({ first_name: 'Test' })
        .expect(401);
    });
  });

  describe('GET /api/customers/points/balance', () => {
    it('should get points balance successfully', async () => {
      const response = await request(app)
        .get('/api/customers/points/balance')
        .set('Authorization', `Bearer ${customerToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('current_balance');
      expect(response.body.data).toHaveProperty('total_earned');
      expect(response.body.data).toHaveProperty('total_redeemed');
    });
  });

  describe('GET /api/customers/points/transactions', () => {
    beforeAll(async () => {
      // Create test point transactions
      await db.query(`
        INSERT INTO point_transactions (customer_id, type, points, description)
        VALUES 
        ($1, 'earned', 50, 'Test order'),
        ($1, 'redeemed', -30, 'Test redemption')
      `, [testUserId]);
    });

    it('should get paginated point transactions', async () => {
      const response = await request(app)
        .get('/api/customers/points/transactions?page=1&limit=10')
        .set('Authorization', `Bearer ${customerToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('transactions');
      expect(response.body.data).toHaveProperty('pagination');
      expect(Array.isArray(response.body.data.transactions)).toBe(true);
    });

    it('should filter by transaction type', async () => {
      const response = await request(app)
        .get('/api/customers/points/transactions?type=earned')
        .set('Authorization', `Bearer ${customerToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.transactions.forEach(transaction => {
        expect(transaction.type).toBe('earned');
      });
    });
  });

  describe('GET /api/customers/birthday-reward/check', () => {
    it('should check birthday reward eligibility', async () => {
      const response = await request(app)
        .get('/api/customers/birthday-reward/check')
        .set('Authorization', `Bearer ${customerToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('eligible');
      expect(response.body.data).toHaveProperty('claimed');
    });
  });

  describe('POST /api/customers/birthday-reward/claim', () => {
    it('should handle birthday reward claim attempt', async () => {
      const response = await request(app)
        .post('/api/customers/birthday-reward/claim')
        .set('Authorization', `Bearer ${customerToken}`)
        .expect([200, 400]); // May not be eligible

      expect(response.body).toHaveProperty('success');
    });
  });

  describe('Admin Endpoints', () => {
    describe('GET /api/customers/admin/customers', () => {
      it('should get paginated customers list for admin', async () => {
        const response = await request(app)
          .get('/api/customers/admin/customers?page=1&limit=10')
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data).toHaveProperty('customers');
        expect(response.body.data).toHaveProperty('pagination');
        expect(Array.isArray(response.body.data.customers)).toBe(true);
      });

      it('should require admin role', async () => {
        await request(app)
          .get('/api/customers/admin/customers')
          .set('Authorization', `Bearer ${customerToken}`)
          .expect(403);
      });

      it('should filter by search term', async () => {
        const response = await request(app)
          .get('/api/customers/admin/customers?search=Test')
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
      });

      it('should filter by membership level', async () => {
        const response = await request(app)
          .get('/api/customers/admin/customers?membership_level=silver')
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
      });
    });

    describe('GET /api/customers/admin/customers/top', () => {
      it('should get top customers by points', async () => {
        const response = await request(app)
          .get('/api/customers/admin/customers/top?limit=10&sortBy=points')
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(Array.isArray(response.body.data)).toBe(true);
      });

      it('should get top customers by spending', async () => {
        const response = await request(app)
          .get('/api/customers/admin/customers/top?limit=5&sortBy=spending')
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
      });

      it('should require admin role', async () => {
        await request(app)
          .get('/api/customers/admin/customers/top')
          .set('Authorization', `Bearer ${customerToken}`)
          .expect(403);
      });
    });

    describe('POST /api/customers/admin/customers/:id/bonus-points', () => {
      it('should award bonus points successfully', async () => {
        const bonusData = {
          points: 100,
          reason: 'Customer service compensation'
        };

        const response = await request(app)
          .post(`/api/customers/admin/customers/${testUserId}/bonus-points`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send(bonusData)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data).toHaveProperty('points_awarded', 100);
        expect(response.body.data).toHaveProperty('new_balance');
        expect(response.body.data).toHaveProperty('transaction_id');
      });

      it('should validate bonus points amount', async () => {
        const response = await request(app)
          .post(`/api/customers/admin/customers/${testUserId}/bonus-points`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ points: -10, reason: 'Test' })
          .expect(400);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toContain('จำนวนแต้มต้องมากกว่า 0');
      });

      it('should require reason', async () => {
        const response = await request(app)
          .post(`/api/customers/admin/customers/${testUserId}/bonus-points`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ points: 100 })
          .expect(400);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toContain('กรุณาระบุเหตุผล');
      });

      it('should require admin role', async () => {
        await request(app)
          .post(`/api/customers/admin/customers/${testUserId}/bonus-points`)
          .set('Authorization', `Bearer ${customerToken}`)
          .send({ points: 100, reason: 'Test' })
          .expect(403);
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle database errors gracefully', async () => {
      // Mock database error by using invalid customer ID
      const response = await request(app)
        .get('/api/customers/profile')
        .set('Authorization', `Bearer ${jwt.sign({ id: 'invalid-id', role: 'customer' }, process.env.JWT_SECRET || 'test-secret')}`)
        .expect(500);

      expect(response.body.success).toBe(false);
    });

    it('should handle missing customer profile', async () => {
      // Create user without customer profile
      const userWithoutProfile = await db.query(`
        INSERT INTO users (username, email, password_hash, role, status)
        VALUES ('noprofile', 'noprofile@test.com', '$2b$10$test', 'customer', 'active')
        RETURNING id
      `);

      const token = jwt.sign(
        { id: userWithoutProfile.rows[0].id, role: 'customer' },
        process.env.JWT_SECRET || 'test-secret'
      );

      const response = await request(app)
        .get('/api/customers/profile')
        .set('Authorization', `Bearer ${token}`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('ไม่พบข้อมูลโปรไฟล์');

      // Cleanup
      await db.query('DELETE FROM users WHERE id = $1', [userWithoutProfile.rows[0].id]);
    });
  });

  describe('Rate Limiting', () => {
    it('should handle multiple requests within limits', async () => {
      const promises = Array(5).fill().map(() =>
        request(app)
          .get('/api/customers/profile')
          .set('Authorization', `Bearer ${customerToken}`)
      );

      const responses = await Promise.all(promises);
      responses.forEach(response => {
        expect(response.status).toBe(200);
      });
    });
  });

  describe('Data Validation', () => {
    it('should validate profile update data types', async () => {
      const response = await request(app)
        .put('/api/customers/profile')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          first_name: 123, // Should be string
          last_name: 'Customer',
          phone: '0812345678'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should validate date format', async () => {
      const response = await request(app)
        .put('/api/customers/profile')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          first_name: 'Test',
          last_name: 'Customer',
          phone: '0812345678',
          date_of_birth: 'invalid-date'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });
});
