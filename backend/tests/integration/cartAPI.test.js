const request = require('supertest');
const app = require('../../server');
const pool = require('../../config/database');
const { createTestUser, getAuthToken, cleanupTestData } = require('../setup');

describe('Cart API Integration Tests', () => {
  let authToken;
  let testUser;
  let testCategory;
  let testProduct;
  let testVariant;
  let testVariantOption;

  beforeAll(async () => {
    // Create test user
    testUser = await createTestUser('customer', 'customer@test.com', 'Customer User');
    authToken = await getAuthToken('customer@test.com', 'password123');

    // Create test category
    const categoryResult = await pool.query(
      'INSERT INTO categories (name, description, is_active) VALUES ($1, $2, $3) RETURNING *',
      ['Test Category', 'Test category for cart', true]
    );
    testCategory = categoryResult.rows[0];

    // Create test product
    const productResult = await pool.query(
      'INSERT INTO products (name, description, price, category_id, is_available) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      ['Test Product', 'Test product for cart', 100, testCategory.id, true]
    );
    testProduct = productResult.rows[0];

    // Create test variant
    const variantResult = await pool.query(
      'INSERT INTO product_variants (product_id, name, type, is_required) VALUES ($1, $2, $3, $4) RETURNING *',
      [testProduct.id, 'Size', 'single_select', true]
    );
    testVariant = variantResult.rows[0];

    // Create test variant option
    const optionResult = await pool.query(
      'INSERT INTO product_variant_options (variant_id, name, additional_price) VALUES ($1, $2, $3) RETURNING *',
      [testVariant.id, 'Large', 20]
    );
    testVariantOption = optionResult.rows[0];
  });

  afterAll(async () => {
    await cleanupTestData();
  });

  afterEach(async () => {
    // Clean up cart items after each test
    await pool.query('DELETE FROM cart_item_variants WHERE cart_item_id IN (SELECT id FROM cart_items WHERE customer_id = $1)', [testUser.id]);
    await pool.query('DELETE FROM cart_items WHERE customer_id = $1', [testUser.id]);
  });

  describe('POST /api/cart/items', () => {
    it('should add item to cart for authenticated user', async () => {
      const cartItem = {
        productId: testProduct.id,
        quantity: 2,
        specialInstructions: 'Extra hot',
        variants: [
          {
            variantId: testVariant.id,
            optionId: testVariantOption.id
          }
        ]
      };

      const response = await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${authToken}`)
        .send(cartItem)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data.productId).toBe(testProduct.id);
      expect(response.body.data.quantity).toBe(2);
      expect(response.body.data.specialInstructions).toBe('Extra hot');
    });

    it('should fail to add item without authentication', async () => {
      const cartItem = {
        productId: testProduct.id,
        quantity: 1
      };

      await request(app)
        .post('/api/cart/items')
        .send(cartItem)
        .expect(401);
    });

    it('should fail to add item with invalid product', async () => {
      const cartItem = {
        productId: 99999,
        quantity: 1
      };

      await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${authToken}`)
        .send(cartItem)
        .expect(400);
    });

    it('should fail to add item with invalid quantity', async () => {
      const cartItem = {
        productId: testProduct.id,
        quantity: 0
      };

      await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${authToken}`)
        .send(cartItem)
        .expect(400);
    });

    it('should update quantity if item already exists in cart', async () => {
      // Add item first time
      await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          productId: testProduct.id,
          quantity: 1
        })
        .expect(201);

      // Add same item again
      const response = await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          productId: testProduct.id,
          quantity: 2
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.quantity).toBe(3); // 1 + 2
    });
  });

  describe('GET /api/cart', () => {
    beforeEach(async () => {
      // Add test item to cart
      await pool.query(
        'INSERT INTO cart_items (customer_id, product_id, quantity, special_instructions) VALUES ($1, $2, $3, $4)',
        [testUser.id, testProduct.id, 2, 'Test instructions']
      );
    });

    it('should get cart items for authenticated user', async () => {
      const response = await request(app)
        .get('/api/cart')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data.items)).toBe(true);
      expect(response.body.data.items.length).toBeGreaterThan(0);
      expect(response.body.data).toHaveProperty('summary');
      expect(response.body.data.summary).toHaveProperty('totalItems');
      expect(response.body.data.summary).toHaveProperty('subtotal');
      expect(response.body.data.summary).toHaveProperty('taxAmount');
      expect(response.body.data.summary).toHaveProperty('totalAmount');
    });

    it('should return empty cart for user with no items', async () => {
      // Clear cart first
      await pool.query('DELETE FROM cart_items WHERE customer_id = $1', [testUser.id]);

      const response = await request(app)
        .get('/api/cart')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.items).toEqual([]);
      expect(response.body.data.summary.totalItems).toBe(0);
      expect(response.body.data.summary.totalAmount).toBe(0);
    });

    it('should fail to get cart without authentication', async () => {
      await request(app)
        .get('/api/cart')
        .expect(401);
    });
  });

  describe('PUT /api/cart/items/:id', () => {
    let cartItemId;

    beforeEach(async () => {
      // Add test item to cart
      const result = await pool.query(
        'INSERT INTO cart_items (customer_id, product_id, quantity, special_instructions) VALUES ($1, $2, $3, $4) RETURNING id',
        [testUser.id, testProduct.id, 2, 'Test instructions']
      );
      cartItemId = result.rows[0].id;
    });

    it('should update cart item quantity', async () => {
      const response = await request(app)
        .put(`/api/cart/items/${cartItemId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          quantity: 3,
          specialInstructions: 'Updated instructions'
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.quantity).toBe(3);
      expect(response.body.data.specialInstructions).toBe('Updated instructions');
    });

    it('should fail to update non-existent cart item', async () => {
      await request(app)
        .put('/api/cart/items/99999')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ quantity: 1 })
        .expect(404);
    });

    it('should fail to update cart item with invalid quantity', async () => {
      await request(app)
        .put(`/api/cart/items/${cartItemId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ quantity: 0 })
        .expect(400);
    });

    it('should fail to update another user cart item', async () => {
      // Create another user and their cart item
      const anotherUser = await createTestUser('customer2', 'customer2@test.com', 'Customer 2');
      const anotherToken = await getAuthToken('customer2@test.com', 'password123');
      
      const result = await pool.query(
        'INSERT INTO cart_items (customer_id, product_id, quantity) VALUES ($1, $2, $3) RETURNING id',
        [anotherUser.id, testProduct.id, 1]
      );
      const anotherCartItemId = result.rows[0].id;

      await request(app)
        .put(`/api/cart/items/${anotherCartItemId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ quantity: 2 })
        .expect(404);
    });
  });

  describe('DELETE /api/cart/items/:id', () => {
    let cartItemId;

    beforeEach(async () => {
      // Add test item to cart
      const result = await pool.query(
        'INSERT INTO cart_items (customer_id, product_id, quantity, special_instructions) VALUES ($1, $2, $3, $4) RETURNING id',
        [testUser.id, testProduct.id, 2, 'Test instructions']
      );
      cartItemId = result.rows[0].id;
    });

    it('should remove item from cart', async () => {
      const response = await request(app)
        .delete(`/api/cart/items/${cartItemId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('removed');

      // Verify item is deleted
      const checkResult = await pool.query('SELECT * FROM cart_items WHERE id = $1', [cartItemId]);
      expect(checkResult.rows.length).toBe(0);
    });

    it('should fail to remove non-existent cart item', async () => {
      await request(app)
        .delete('/api/cart/items/99999')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404);
    });

    it('should fail to remove another user cart item', async () => {
      // Create another user and their cart item
      const anotherUser = await createTestUser('customer3', 'customer3@test.com', 'Customer 3');
      const result = await pool.query(
        'INSERT INTO cart_items (customer_id, product_id, quantity) VALUES ($1, $2, $3) RETURNING id',
        [anotherUser.id, testProduct.id, 1]
      );
      const anotherCartItemId = result.rows[0].id;

      await request(app)
        .delete(`/api/cart/items/${anotherCartItemId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404);
    });
  });

  describe('DELETE /api/cart', () => {
    beforeEach(async () => {
      // Add multiple test items to cart
      await pool.query(
        'INSERT INTO cart_items (customer_id, product_id, quantity) VALUES ($1, $2, $3)',
        [testUser.id, testProduct.id, 2]
      );
      await pool.query(
        'INSERT INTO cart_items (customer_id, product_id, quantity) VALUES ($1, $2, $3)',
        [testUser.id, testProduct.id, 1]
      );
    });

    it('should clear all cart items', async () => {
      const response = await request(app)
        .delete('/api/cart')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('cleared');

      // Verify all items are deleted
      const checkResult = await pool.query('SELECT * FROM cart_items WHERE customer_id = $1', [testUser.id]);
      expect(checkResult.rows.length).toBe(0);
    });

    it('should succeed even with empty cart', async () => {
      // Clear cart first
      await pool.query('DELETE FROM cart_items WHERE customer_id = $1', [testUser.id]);

      const response = await request(app)
        .delete('/api/cart')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  describe('POST /api/cart/validate', () => {
    beforeEach(async () => {
      // Add test item to cart
      await pool.query(
        'INSERT INTO cart_items (customer_id, product_id, quantity, special_instructions) VALUES ($1, $2, $3, $4)',
        [testUser.id, testProduct.id, 2, 'Test instructions']
      );
    });

    it('should validate cart successfully', async () => {
      const response = await request(app)
        .post('/api/cart/validate')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('isValid');
      expect(response.body.data).toHaveProperty('errors');
      expect(response.body.data).toHaveProperty('warnings');
    });

    it('should detect validation errors for unavailable products', async () => {
      // Make product unavailable
      await pool.query('UPDATE products SET is_available = false WHERE id = $1', [testProduct.id]);

      const response = await request(app)
        .post('/api/cart/validate')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.isValid).toBe(false);
      expect(response.body.data.errors.length).toBeGreaterThan(0);

      // Restore product availability
      await pool.query('UPDATE products SET is_available = true WHERE id = $1', [testProduct.id]);
    });

    it('should validate empty cart', async () => {
      // Clear cart first
      await pool.query('DELETE FROM cart_items WHERE customer_id = $1', [testUser.id]);

      const response = await request(app)
        .post('/api/cart/validate')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.isValid).toBe(false);
      expect(response.body.data.errors).toContain('Cart is empty');
    });
  });

  describe('Cart with variants', () => {
    it('should add item with variants to cart', async () => {
      const cartItem = {
        productId: testProduct.id,
        quantity: 1,
        variants: [
          {
            variantId: testVariant.id,
            optionId: testVariantOption.id
          }
        ]
      };

      const response = await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${authToken}`)
        .send(cartItem)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('variants');
      expect(response.body.data.variants.length).toBe(1);
      expect(response.body.data.variants[0].variantId).toBe(testVariant.id);
      expect(response.body.data.variants[0].optionId).toBe(testVariantOption.id);
    });

    it('should get cart with variant details', async () => {
      // Add item with variant to cart
      const cartResult = await pool.query(
        'INSERT INTO cart_items (customer_id, product_id, quantity) VALUES ($1, $2, $3) RETURNING id',
        [testUser.id, testProduct.id, 1]
      );
      const cartItemId = cartResult.rows[0].id;

      await pool.query(
        'INSERT INTO cart_item_variants (cart_item_id, variant_id, option_id) VALUES ($1, $2, $3)',
        [cartItemId, testVariant.id, testVariantOption.id]
      );

      const response = await request(app)
        .get('/api/cart')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.items[0]).toHaveProperty('variants');
      expect(response.body.data.items[0].variants.length).toBe(1);
      expect(response.body.data.items[0].variants[0]).toHaveProperty('variantName');
      expect(response.body.data.items[0].variants[0]).toHaveProperty('optionName');
      expect(response.body.data.items[0].variants[0]).toHaveProperty('additionalPrice');
    });

    it('should calculate total with variant prices', async () => {
      const cartItem = {
        productId: testProduct.id,
        quantity: 2,
        variants: [
          {
            variantId: testVariant.id,
            optionId: testVariantOption.id // +20 price
          }
        ]
      };

      await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${authToken}`)
        .send(cartItem)
        .expect(201);

      const response = await request(app)
        .get('/api/cart')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      // Base price: 100, Variant: +20, Quantity: 2 = (100 + 20) * 2 = 240
      expect(response.body.data.summary.subtotal).toBe(240);
    });
  });
});
