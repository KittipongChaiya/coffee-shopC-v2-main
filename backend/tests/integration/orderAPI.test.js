const request = require('supertest');
const app = require('../../server');
const pool = require('../../config/database');
const { createTestUser, getAuthToken, cleanupTestData } = require('../setup');

describe('Order API Integration Tests', () => {
  let authToken;
  let staffToken;
  let adminToken;
  let testUser;
  let staffUser;
  let adminUser;
  let testCategory;
  let testProduct;
  let testOrder;

  beforeAll(async () => {
    // Create test users
    testUser = await createTestUser('customer', 'customer@test.com', 'Customer User');
    staffUser = await createTestUser('staff', 'staff@test.com', 'Staff User');
    adminUser = await createTestUser('admin', 'admin@test.com', 'Admin User');

    // Get auth tokens
    authToken = await getAuthToken('customer@test.com', 'password123');
    staffToken = await getAuthToken('staff@test.com', 'password123');
    adminToken = await getAuthToken('admin@test.com', 'password123');

    // Create test category and product
    const categoryResult = await pool.query(
      'INSERT INTO categories (name, description, is_active) VALUES ($1, $2, $3) RETURNING *',
      ['Test Category', 'Test category for orders', true]
    );
    testCategory = categoryResult.rows[0];

    const productResult = await pool.query(
      'INSERT INTO products (name, description, price, category_id, is_available) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      ['Test Product', 'Test product for orders', 100, testCategory.id, true]
    );
    testProduct = productResult.rows[0];
  });

  afterAll(async () => {
    await cleanupTestData();
  });

  afterEach(async () => {
    // Clean up orders after each test
    await pool.query('DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE customer_id = $1)', [testUser.id]);
    await pool.query('DELETE FROM orders WHERE customer_id = $1', [testUser.id]);
  });

  describe('POST /api/orders', () => {
    it('should create a new order for authenticated customer', async () => {
      const orderData = {
        items: [
          {
            productId: testProduct.id,
            quantity: 2,
            specialInstructions: 'Extra hot'
          }
        ],
        orderType: 'dine_in',
        tableNumber: 'T01',
        customerName: 'Test Customer',
        customerPhone: '081-234-5678',
        specialInstructions: 'No sugar',
        paymentMethod: 'cash'
      };

      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${authToken}`)
        .send(orderData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data).toHaveProperty('orderNumber');
      expect(response.body.data.customerId).toBe(testUser.id);
      expect(response.body.data.status).toBe('pending');
      expect(response.body.data.orderType).toBe('dine_in');
      expect(response.body.data.tableNumber).toBe('T01');
      expect(response.body.data.totalAmount).toBeGreaterThan(0);

      testOrder = response.body.data;
    });

    it('should create order from cart', async () => {
      // First add items to cart
      await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          productId: testProduct.id,
          quantity: 1,
          specialInstructions: 'Medium size'
        })
        .expect(201);

      const orderData = {
        fromCart: true,
        orderType: 'takeaway',
        customerName: 'Test Customer',
        customerPhone: '081-234-5678',
        paymentMethod: 'card'
      };

      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${authToken}`)
        .send(orderData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.orderType).toBe('takeaway');
      expect(response.body.data.paymentMethod).toBe('card');
    });

    it('should fail to create order without authentication', async () => {
      const orderData = {
        items: [{ productId: testProduct.id, quantity: 1 }],
        orderType: 'dine_in'
      };

      await request(app)
        .post('/api/orders')
        .send(orderData)
        .expect(401);
    });

    it('should fail to create order with invalid product', async () => {
      const orderData = {
        items: [{ productId: 99999, quantity: 1 }],
        orderType: 'dine_in'
      };

      await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${authToken}`)
        .send(orderData)
        .expect(400);
    });

    it('should fail to create order with invalid quantity', async () => {
      const orderData = {
        items: [{ productId: testProduct.id, quantity: 0 }],
        orderType: 'dine_in'
      };

      await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${authToken}`)
        .send(orderData)
        .expect(400);
    });
  });

  describe('GET /api/orders', () => {
    beforeEach(async () => {
      // Create test order
      const orderResult = await pool.query(
        'INSERT INTO orders (customer_id, total_amount, subtotal, tax_amount, status, order_type, payment_status, payment_method, customer_name, customer_phone) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *',
        [testUser.id, 110, 100, 10, 'pending', 'dine_in', 'pending', 'cash', 'Test Customer', '081-234-5678']
      );
      testOrder = orderResult.rows[0];
    });

    it('should get all orders for staff/admin', async () => {
      const response = await request(app)
        .get('/api/orders')
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.pagination).toBeDefined();
    });

    it('should get orders with filters', async () => {
      const response = await request(app)
        .get('/api/orders?status=pending&orderType=dine_in')
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should fail to get all orders for customer', async () => {
      await request(app)
        .get('/api/orders')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(403);
    });
  });

  describe('GET /api/orders/my-orders', () => {
    beforeEach(async () => {
      // Create test order for customer
      const orderResult = await pool.query(
        'INSERT INTO orders (customer_id, total_amount, subtotal, tax_amount, status, order_type, payment_status, payment_method, customer_name, customer_phone) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *',
        [testUser.id, 110, 100, 10, 'pending', 'dine_in', 'pending', 'cash', 'Test Customer', '081-234-5678']
      );
      testOrder = orderResult.rows[0];
    });

    it('should get customer own orders', async () => {
      const response = await request(app)
        .get('/api/orders/my-orders')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeGreaterThan(0);
      expect(response.body.data[0].customerId).toBe(testUser.id);
    });

    it('should get customer orders with pagination', async () => {
      const response = await request(app)
        .get('/api/orders/my-orders?page=1&limit=5')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.pagination.page).toBe(1);
      expect(response.body.pagination.limit).toBe(5);
    });
  });

  describe('GET /api/orders/:id', () => {
    beforeEach(async () => {
      // Create test order
      const orderResult = await pool.query(
        'INSERT INTO orders (customer_id, total_amount, subtotal, tax_amount, status, order_type, payment_status, payment_method, customer_name, customer_phone) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *',
        [testUser.id, 110, 100, 10, 'pending', 'dine_in', 'pending', 'cash', 'Test Customer', '081-234-5678']
      );
      testOrder = orderResult.rows[0];
    });

    it('should get order by ID for staff/admin', async () => {
      const response = await request(app)
        .get(`/api/orders/${testOrder.id}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(testOrder.id);
      expect(response.body.data.customerId).toBe(testUser.id);
    });

    it('should fail to get order by ID for customer (not own order)', async () => {
      // Create another user's order
      const anotherUser = await createTestUser('customer2', 'customer2@test.com', 'Customer 2');
      const orderResult = await pool.query(
        'INSERT INTO orders (customer_id, total_amount, subtotal, tax_amount, status, order_type, payment_status, payment_method, customer_name, customer_phone) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *',
        [anotherUser.id, 110, 100, 10, 'pending', 'dine_in', 'pending', 'cash', 'Another Customer', '082-345-6789']
      );
      const anotherOrder = orderResult.rows[0];

      await request(app)
        .get(`/api/orders/${anotherOrder.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(403);
    });

    it('should fail to get non-existent order', async () => {
      await request(app)
        .get('/api/orders/99999')
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(404);
    });
  });

  describe('GET /api/orders/my-orders/:id', () => {
    beforeEach(async () => {
      // Create test order for customer
      const orderResult = await pool.query(
        'INSERT INTO orders (customer_id, total_amount, subtotal, tax_amount, status, order_type, payment_status, payment_method, customer_name, customer_phone) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *',
        [testUser.id, 110, 100, 10, 'pending', 'dine_in', 'pending', 'cash', 'Test Customer', '081-234-5678']
      );
      testOrder = orderResult.rows[0];
    });

    it('should get own order by ID for customer', async () => {
      const response = await request(app)
        .get(`/api/orders/my-orders/${testOrder.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(testOrder.id);
      expect(response.body.data.customerId).toBe(testUser.id);
    });
  });

  describe('PUT /api/orders/:id/status', () => {
    beforeEach(async () => {
      // Create test order
      const orderResult = await pool.query(
        'INSERT INTO orders (customer_id, total_amount, subtotal, tax_amount, status, order_type, payment_status, payment_method, customer_name, customer_phone) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *',
        [testUser.id, 110, 100, 10, 'pending', 'dine_in', 'pending', 'cash', 'Test Customer', '081-234-5678']
      );
      testOrder = orderResult.rows[0];
    });

    it('should update order status for staff/admin', async () => {
      const response = await request(app)
        .put(`/api/orders/${testOrder.id}/status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          status: 'confirmed',
          notes: 'Order confirmed by staff'
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('confirmed');
    });

    it('should fail to update order status for customer', async () => {
      await request(app)
        .put(`/api/orders/${testOrder.id}/status`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ status: 'confirmed' })
        .expect(403);
    });

    it('should fail to update order status with invalid status', async () => {
      await request(app)
        .put(`/api/orders/${testOrder.id}/status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ status: 'invalid_status' })
        .expect(400);
    });
  });

  describe('PUT /api/orders/:id/payment', () => {
    beforeEach(async () => {
      // Create test order
      const orderResult = await pool.query(
        'INSERT INTO orders (customer_id, total_amount, subtotal, tax_amount, status, order_type, payment_status, payment_method, customer_name, customer_phone) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *',
        [testUser.id, 110, 100, 10, 'pending', 'dine_in', 'pending', 'cash', 'Test Customer', '081-234-5678']
      );
      testOrder = orderResult.rows[0];
    });

    it('should update payment status for staff/admin', async () => {
      const response = await request(app)
        .put(`/api/orders/${testOrder.id}/payment`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          paymentStatus: 'paid',
          paymentMethod: 'card'
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.paymentStatus).toBe('paid');
      expect(response.body.data.paymentMethod).toBe('card');
    });

    it('should fail to update payment status for customer', async () => {
      await request(app)
        .put(`/api/orders/${testOrder.id}/payment`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ paymentStatus: 'paid' })
        .expect(403);
    });
  });

  describe('DELETE /api/orders/:id', () => {
    beforeEach(async () => {
      // Create test order
      const orderResult = await pool.query(
        'INSERT INTO orders (customer_id, total_amount, subtotal, tax_amount, status, order_type, payment_status, payment_method, customer_name, customer_phone) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *',
        [testUser.id, 110, 100, 10, 'pending', 'dine_in', 'pending', 'cash', 'Test Customer', '081-234-5678']
      );
      testOrder = orderResult.rows[0];
    });

    it('should cancel order for staff/admin', async () => {
      const response = await request(app)
        .delete(`/api/orders/${testOrder.id}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ reason: 'Customer request' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('cancelled');
    });

    it('should cancel own pending order for customer', async () => {
      const response = await request(app)
        .delete(`/api/orders/${testOrder.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ reason: 'Changed mind' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('cancelled');
    });

    it('should fail to cancel completed order', async () => {
      // Update order to completed
      await pool.query('UPDATE orders SET status = $1 WHERE id = $2', ['completed', testOrder.id]);

      await request(app)
        .delete(`/api/orders/${testOrder.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ reason: 'Test' })
        .expect(400);
    });
  });

  describe('GET /api/orders/statistics', () => {
    beforeEach(async () => {
      // Create multiple test orders with different statuses
      await pool.query(
        'INSERT INTO orders (customer_id, total_amount, subtotal, tax_amount, status, order_type, payment_status, payment_method, customer_name, customer_phone) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)',
        [testUser.id, 110, 100, 10, 'pending', 'dine_in', 'pending', 'cash', 'Test Customer', '081-234-5678']
      );
      await pool.query(
        'INSERT INTO orders (customer_id, total_amount, subtotal, tax_amount, status, order_type, payment_status, payment_method, customer_name, customer_phone) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)',
        [testUser.id, 220, 200, 20, 'completed', 'takeaway', 'paid', 'card', 'Test Customer', '081-234-5678']
      );
    });

    it('should get order statistics for staff/admin', async () => {
      const response = await request(app)
        .get('/api/orders/statistics')
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('totalOrders');
      expect(response.body.data).toHaveProperty('completedOrders');
      expect(response.body.data).toHaveProperty('pendingOrders');
      expect(response.body.data).toHaveProperty('totalRevenue');
      expect(response.body.data).toHaveProperty('averageOrderValue');
    });

    it('should fail to get statistics for customer', async () => {
      await request(app)
        .get('/api/orders/statistics')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(403);
    });
  });

  describe('GET /api/orders/:id/items', () => {
    let testOrderItem;

    beforeEach(async () => {
      // Create test order
      const orderResult = await pool.query(
        'INSERT INTO orders (customer_id, total_amount, subtotal, tax_amount, status, order_type, payment_status, payment_method, customer_name, customer_phone) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *',
        [testUser.id, 110, 100, 10, 'pending', 'dine_in', 'pending', 'cash', 'Test Customer', '081-234-5678']
      );
      testOrder = orderResult.rows[0];

      // Create test order item
      const itemResult = await pool.query(
        'INSERT INTO order_items (order_id, product_id, quantity, unit_price, special_instructions) VALUES ($1, $2, $3, $4, $5) RETURNING *',
        [testOrder.id, testProduct.id, 2, 100, 'Extra hot']
      );
      testOrderItem = itemResult.rows[0];
    });

    it('should get order items for staff/admin', async () => {
      const response = await request(app)
        .get(`/api/orders/${testOrder.id}/items`)
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeGreaterThan(0);
      expect(response.body.data[0]).toHaveProperty('productName');
    });

    it('should get own order items for customer', async () => {
      const response = await request(app)
        .get(`/api/orders/${testOrder.id}/items`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });
  });
});
