const Order = require('../../../models/Order');
const pool = require('../../../config/database');
const { createTestUser, cleanupTestData } = require('../../setup');

describe('Order Model Unit Tests', () => {
  let testUser;
  let testCategory;
  let testProduct;
  let testOrder;

  beforeAll(async () => {
    // Create test user
    testUser = await createTestUser('customer', 'customer@test.com', 'Customer User');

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

  describe('Order.create', () => {
    it('should create a new order with items', async () => {
      const orderData = {
        customerId: testUser.id,
        items: [
          {
            productId: testProduct.id,
            quantity: 2,
            unitPrice: 100,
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

      const order = await Order.create(orderData);

      expect(order).toBeDefined();
      expect(order.id).toBeDefined();
      expect(order.orderNumber).toBeDefined();
      expect(order.customerId).toBe(testUser.id);
      expect(order.status).toBe('pending');
      expect(order.orderType).toBe('dine_in');
      expect(order.tableNumber).toBe('T01');
      expect(order.totalAmount).toBeGreaterThan(0);
      expect(order.subtotal).toBeGreaterThan(0);
      expect(order.taxAmount).toBeGreaterThan(0);

      testOrder = order;
    });

    it('should create order with calculated totals', async () => {
      const orderData = {
        customerId: testUser.id,
        items: [
          {
            productId: testProduct.id,
            quantity: 2,
            unitPrice: 100
          }
        ],
        orderType: 'takeaway'
      };

      const order = await Order.create(orderData);

      expect(order.subtotal).toBe(200); // 2 * 100
      expect(order.taxAmount).toBe(20); // 10% of subtotal
      expect(order.totalAmount).toBe(220); // subtotal + tax
    });

    it('should fail to create order without required fields', async () => {
      const orderData = {
        items: [
          {
            productId: testProduct.id,
            quantity: 1,
            unitPrice: 100
          }
        ]
      };

      await expect(Order.create(orderData)).rejects.toThrow();
    });

    it('should fail to create order with empty items', async () => {
      const orderData = {
        customerId: testUser.id,
        items: [],
        orderType: 'dine_in'
      };

      await expect(Order.create(orderData)).rejects.toThrow();
    });

    it('should fail to create order with invalid product', async () => {
      const orderData = {
        customerId: testUser.id,
        items: [
          {
            productId: 99999,
            quantity: 1,
            unitPrice: 100
          }
        ],
        orderType: 'dine_in'
      };

      await expect(Order.create(orderData)).rejects.toThrow();
    });
  });

  describe('Order.findById', () => {
    beforeEach(async () => {
      const orderData = {
        customerId: testUser.id,
        items: [
          {
            productId: testProduct.id,
            quantity: 1,
            unitPrice: 100
          }
        ],
        orderType: 'dine_in'
      };
      testOrder = await Order.create(orderData);
    });

    it('should find order by ID', async () => {
      const order = await Order.findById(testOrder.id);

      expect(order).toBeDefined();
      expect(order.id).toBe(testOrder.id);
      expect(order.customerId).toBe(testUser.id);
    });

    it('should return null for non-existent order', async () => {
      const order = await Order.findById(99999);
      expect(order).toBeNull();
    });

    it('should return null for invalid ID', async () => {
      const order = await Order.findById('invalid');
      expect(order).toBeNull();
    });
  });

  describe('Order.findAll', () => {
    beforeEach(async () => {
      // Create multiple test orders
      const orderData1 = {
        customerId: testUser.id,
        items: [{ productId: testProduct.id, quantity: 1, unitPrice: 100 }],
        orderType: 'dine_in',
        status: 'pending'
      };
      const orderData2 = {
        customerId: testUser.id,
        items: [{ productId: testProduct.id, quantity: 2, unitPrice: 100 }],
        orderType: 'takeaway',
        status: 'completed'
      };

      await Order.create(orderData1);
      await Order.create(orderData2);
    });

    it('should find all orders with pagination', async () => {
      const result = await Order.findAll({ page: 1, limit: 10 });

      expect(result).toBeDefined();
      expect(result.orders).toBeDefined();
      expect(Array.isArray(result.orders)).toBe(true);
      expect(result.orders.length).toBeGreaterThan(0);
      expect(result.pagination).toBeDefined();
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.limit).toBe(10);
    });

    it('should filter orders by status', async () => {
      const result = await Order.findAll({ status: 'pending' });

      expect(result.orders).toBeDefined();
      result.orders.forEach(order => {
        expect(order.status).toBe('pending');
      });
    });

    it('should filter orders by order type', async () => {
      const result = await Order.findAll({ orderType: 'dine_in' });

      expect(result.orders).toBeDefined();
      result.orders.forEach(order => {
        expect(order.orderType).toBe('dine_in');
      });
    });

    it('should filter orders by date range', async () => {
      const today = new Date().toISOString().split('T')[0];
      const result = await Order.findAll({ 
        dateFrom: today,
        dateTo: today
      });

      expect(result.orders).toBeDefined();
      expect(Array.isArray(result.orders)).toBe(true);
    });
  });

  describe('Order.findByCustomerId', () => {
    beforeEach(async () => {
      const orderData = {
        customerId: testUser.id,
        items: [{ productId: testProduct.id, quantity: 1, unitPrice: 100 }],
        orderType: 'dine_in'
      };
      testOrder = await Order.create(orderData);
    });

    it('should find orders by customer ID', async () => {
      const result = await Order.findByCustomerId(testUser.id);

      expect(result).toBeDefined();
      expect(result.orders).toBeDefined();
      expect(Array.isArray(result.orders)).toBe(true);
      expect(result.orders.length).toBeGreaterThan(0);
      result.orders.forEach(order => {
        expect(order.customerId).toBe(testUser.id);
      });
    });

    it('should return empty array for customer with no orders', async () => {
      const anotherUser = await createTestUser('customer2', 'customer2@test.com', 'Customer 2');
      const result = await Order.findByCustomerId(anotherUser.id);

      expect(result.orders).toEqual([]);
      expect(result.pagination.total).toBe(0);
    });
  });

  describe('Order.updateStatus', () => {
    beforeEach(async () => {
      const orderData = {
        customerId: testUser.id,
        items: [{ productId: testProduct.id, quantity: 1, unitPrice: 100 }],
        orderType: 'dine_in'
      };
      testOrder = await Order.create(orderData);
    });

    it('should update order status', async () => {
      const updatedOrder = await Order.updateStatus(testOrder.id, 'confirmed', testUser.id, 'Order confirmed');

      expect(updatedOrder).toBeDefined();
      expect(updatedOrder.status).toBe('confirmed');
      expect(updatedOrder.updatedAt).toBeDefined();
    });

    it('should create status history entry', async () => {
      await Order.updateStatus(testOrder.id, 'confirmed', testUser.id, 'Order confirmed');

      const historyResult = await pool.query(
        'SELECT * FROM order_status_history WHERE order_id = $1 AND status = $2',
        [testOrder.id, 'confirmed']
      );

      expect(historyResult.rows.length).toBe(1);
      expect(historyResult.rows[0].changedBy).toBe(testUser.id);
      expect(historyResult.rows[0].notes).toBe('Order confirmed');
    });

    it('should fail to update non-existent order', async () => {
      await expect(Order.updateStatus(99999, 'confirmed', testUser.id)).rejects.toThrow();
    });

    it('should fail to update with invalid status', async () => {
      await expect(Order.updateStatus(testOrder.id, 'invalid_status', testUser.id)).rejects.toThrow();
    });
  });

  describe('Order.updatePaymentStatus', () => {
    beforeEach(async () => {
      const orderData = {
        customerId: testUser.id,
        items: [{ productId: testProduct.id, quantity: 1, unitPrice: 100 }],
        orderType: 'dine_in'
      };
      testOrder = await Order.create(orderData);
    });

    it('should update payment status', async () => {
      const updatedOrder = await Order.updatePaymentStatus(testOrder.id, 'paid', 'card');

      expect(updatedOrder).toBeDefined();
      expect(updatedOrder.paymentStatus).toBe('paid');
      expect(updatedOrder.paymentMethod).toBe('card');
    });

    it('should fail to update non-existent order', async () => {
      await expect(Order.updatePaymentStatus(99999, 'paid')).rejects.toThrow();
    });

    it('should fail to update with invalid payment status', async () => {
      await expect(Order.updatePaymentStatus(testOrder.id, 'invalid_status')).rejects.toThrow();
    });
  });

  describe('Order.cancel', () => {
    beforeEach(async () => {
      const orderData = {
        customerId: testUser.id,
        items: [{ productId: testProduct.id, quantity: 1, unitPrice: 100 }],
        orderType: 'dine_in'
      };
      testOrder = await Order.create(orderData);
    });

    it('should cancel order', async () => {
      const cancelledOrder = await Order.cancel(testOrder.id, testUser.id, 'Customer request');

      expect(cancelledOrder).toBeDefined();
      expect(cancelledOrder.status).toBe('cancelled');
    });

    it('should create cancellation history entry', async () => {
      await Order.cancel(testOrder.id, testUser.id, 'Customer request');

      const historyResult = await pool.query(
        'SELECT * FROM order_status_history WHERE order_id = $1 AND status = $2',
        [testOrder.id, 'cancelled']
      );

      expect(historyResult.rows.length).toBe(1);
      expect(historyResult.rows[0].notes).toBe('Customer request');
    });

    it('should fail to cancel completed order', async () => {
      // Update order to completed first
      await Order.updateStatus(testOrder.id, 'completed', testUser.id);

      await expect(Order.cancel(testOrder.id, testUser.id, 'Test')).rejects.toThrow();
    });

    it('should fail to cancel already cancelled order', async () => {
      // Cancel order first
      await Order.cancel(testOrder.id, testUser.id, 'First cancellation');

      await expect(Order.cancel(testOrder.id, testUser.id, 'Second cancellation')).rejects.toThrow();
    });
  });

  describe('Order.getStatistics', () => {
    beforeEach(async () => {
      // Create orders with different statuses
      const orderData1 = {
        customerId: testUser.id,
        items: [{ productId: testProduct.id, quantity: 1, unitPrice: 100 }],
        orderType: 'dine_in'
      };
      const orderData2 = {
        customerId: testUser.id,
        items: [{ productId: testProduct.id, quantity: 2, unitPrice: 100 }],
        orderType: 'takeaway'
      };

      const order1 = await Order.create(orderData1);
      const order2 = await Order.create(orderData2);

      // Update one order to completed
      await Order.updateStatus(order2.id, 'completed', testUser.id);
      await Order.updatePaymentStatus(order2.id, 'paid');
    });

    it('should get order statistics', async () => {
      const stats = await Order.getStatistics();

      expect(stats).toBeDefined();
      expect(stats).toHaveProperty('totalOrders');
      expect(stats).toHaveProperty('completedOrders');
      expect(stats).toHaveProperty('pendingOrders');
      expect(stats).toHaveProperty('preparingOrders');
      expect(stats).toHaveProperty('readyOrders');
      expect(stats).toHaveProperty('cancelledOrders');
      expect(stats).toHaveProperty('totalRevenue');
      expect(stats).toHaveProperty('averageOrderValue');

      expect(typeof stats.totalOrders).toBe('number');
      expect(typeof stats.totalRevenue).toBe('number');
      expect(typeof stats.averageOrderValue).toBe('number');
    });

    it('should get statistics with date filter', async () => {
      const today = new Date().toISOString().split('T')[0];
      const stats = await Order.getStatistics({ dateFrom: today, dateTo: today });

      expect(stats).toBeDefined();
      expect(typeof stats.totalOrders).toBe('number');
    });
  });

  describe('Order.generateOrderNumber', () => {
    it('should generate unique order number', async () => {
      const orderNumber1 = await Order.generateOrderNumber();
      const orderNumber2 = await Order.generateOrderNumber();

      expect(orderNumber1).toBeDefined();
      expect(orderNumber2).toBeDefined();
      expect(orderNumber1).not.toBe(orderNumber2);
      expect(orderNumber1).toMatch(/^ORD\d{8}\d{3}$/);
      expect(orderNumber2).toMatch(/^ORD\d{8}\d{3}$/);
    });
  });

  describe('Order validation', () => {
    it('should validate order data', async () => {
      const validOrderData = {
        customerId: testUser.id,
        items: [{ productId: testProduct.id, quantity: 1, unitPrice: 100 }],
        orderType: 'dine_in'
      };

      const isValid = await Order.validateOrderData(validOrderData);
      expect(isValid).toBe(true);
    });

    it('should reject invalid order data', async () => {
      const invalidOrderData = {
        customerId: testUser.id,
        items: [],
        orderType: 'invalid_type'
      };

      const isValid = await Order.validateOrderData(invalidOrderData);
      expect(isValid).toBe(false);
    });

    it('should validate order items', async () => {
      const validItems = [
        { productId: testProduct.id, quantity: 1, unitPrice: 100 }
      ];

      const isValid = await Order.validateOrderItems(validItems);
      expect(isValid).toBe(true);
    });

    it('should reject invalid order items', async () => {
      const invalidItems = [
        { productId: 99999, quantity: 0, unitPrice: -10 }
      ];

      const isValid = await Order.validateOrderItems(invalidItems);
      expect(isValid).toBe(false);
    });
  });

  describe('Order calculations', () => {
    it('should calculate order totals correctly', async () => {
      const items = [
        { quantity: 2, unitPrice: 100 },
        { quantity: 1, unitPrice: 50 }
      ];

      const totals = Order.calculateOrderTotals(items);

      expect(totals.subtotal).toBe(250); // (2*100) + (1*50)
      expect(totals.taxAmount).toBe(25); // 10% of subtotal
      expect(totals.totalAmount).toBe(275); // subtotal + tax
    });

    it('should calculate totals with discount', async () => {
      const items = [
        { quantity: 2, unitPrice: 100 }
      ];
      const discountAmount = 20;

      const totals = Order.calculateOrderTotals(items, discountAmount);

      expect(totals.subtotal).toBe(200);
      expect(totals.discountAmount).toBe(20);
      expect(totals.taxAmount).toBe(18); // 10% of (subtotal - discount)
      expect(totals.totalAmount).toBe(198); // subtotal - discount + tax
    });
  });
});
