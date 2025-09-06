const Cart = require('../../../models/Cart');
const pool = require('../../../config/database');
const { createTestUser, cleanupTestData } = require('../../setup');

describe('Cart Model Unit Tests', () => {
  let testUser;
  let testCategory;
  let testProduct;
  let testVariant;
  let testVariantOption;

  beforeAll(async () => {
    // Create test user
    testUser = await createTestUser('customer', 'customer@test.com', 'Customer User');

    // Create test category and product
    const categoryResult = await pool.query(
      'INSERT INTO categories (name, description, is_active) VALUES ($1, $2, $3) RETURNING *',
      ['Test Category', 'Test category for cart', true]
    );
    testCategory = categoryResult.rows[0];

    const productResult = await pool.query(
      'INSERT INTO products (name, description, price, category_id, is_available) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      ['Test Product', 'Test product for cart', 100, testCategory.id, true]
    );
    testProduct = productResult.rows[0];

    // Create test variant and option
    const variantResult = await pool.query(
      'INSERT INTO product_variants (product_id, name, type, is_required) VALUES ($1, $2, $3, $4) RETURNING *',
      [testProduct.id, 'Size', 'single_select', true]
    );
    testVariant = variantResult.rows[0];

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

  describe('Cart.addItem', () => {
    it('should add new item to cart', async () => {
      const itemData = {
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 2,
        specialInstructions: 'Extra hot'
      };

      const cartItem = await Cart.addItem(itemData);

      expect(cartItem).toBeDefined();
      expect(cartItem.id).toBeDefined();
      expect(cartItem.customerId).toBe(testUser.id);
      expect(cartItem.productId).toBe(testProduct.id);
      expect(cartItem.quantity).toBe(2);
      expect(cartItem.specialInstructions).toBe('Extra hot');
    });

    it('should add item with variants', async () => {
      const itemData = {
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 1,
        variants: [
          {
            variantId: testVariant.id,
            optionId: testVariantOption.id
          }
        ]
      };

      const cartItem = await Cart.addItem(itemData);

      expect(cartItem).toBeDefined();
      expect(cartItem.variants).toBeDefined();
      expect(cartItem.variants.length).toBe(1);
      expect(cartItem.variants[0].variantId).toBe(testVariant.id);
      expect(cartItem.variants[0].optionId).toBe(testVariantOption.id);
    });

    it('should update quantity if same item already exists', async () => {
      // Add item first time
      await Cart.addItem({
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 1
      });

      // Add same item again
      const cartItem = await Cart.addItem({
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 2
      });

      expect(cartItem.quantity).toBe(3); // 1 + 2
    });

    it('should fail to add item with invalid product', async () => {
      const itemData = {
        customerId: testUser.id,
        productId: 99999,
        quantity: 1
      };

      await expect(Cart.addItem(itemData)).rejects.toThrow();
    });

    it('should fail to add item with invalid quantity', async () => {
      const itemData = {
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 0
      };

      await expect(Cart.addItem(itemData)).rejects.toThrow();
    });

    it('should fail to add unavailable product', async () => {
      // Make product unavailable
      await pool.query('UPDATE products SET is_available = false WHERE id = $1', [testProduct.id]);

      const itemData = {
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 1
      };

      await expect(Cart.addItem(itemData)).rejects.toThrow();

      // Restore product availability
      await pool.query('UPDATE products SET is_available = true WHERE id = $1', [testProduct.id]);
    });
  });

  describe('Cart.getItems', () => {
    beforeEach(async () => {
      // Add test items to cart
      await Cart.addItem({
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 2,
        specialInstructions: 'Test instructions'
      });
    });

    it('should get cart items with details', async () => {
      const result = await Cart.getItems(testUser.id);

      expect(result).toBeDefined();
      expect(result.items).toBeDefined();
      expect(Array.isArray(result.items)).toBe(true);
      expect(result.items.length).toBeGreaterThan(0);
      expect(result.items[0]).toHaveProperty('productName');
      expect(result.items[0]).toHaveProperty('productPrice');
      expect(result.items[0]).toHaveProperty('categoryName');
      expect(result.summary).toBeDefined();
      expect(result.summary).toHaveProperty('totalItems');
      expect(result.summary).toHaveProperty('subtotal');
      expect(result.summary).toHaveProperty('taxAmount');
      expect(result.summary).toHaveProperty('totalAmount');
    });

    it('should return empty cart for user with no items', async () => {
      // Clear cart first
      await Cart.clearCart(testUser.id);

      const result = await Cart.getItems(testUser.id);

      expect(result.items).toEqual([]);
      expect(result.summary.totalItems).toBe(0);
      expect(result.summary.totalAmount).toBe(0);
    });

    it('should include variant details in cart items', async () => {
      // Add item with variant
      await Cart.addItem({
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 1,
        variants: [
          {
            variantId: testVariant.id,
            optionId: testVariantOption.id
          }
        ]
      });

      const result = await Cart.getItems(testUser.id);
      const itemWithVariant = result.items.find(item => item.variants && item.variants.length > 0);

      expect(itemWithVariant).toBeDefined();
      expect(itemWithVariant.variants[0]).toHaveProperty('variantName');
      expect(itemWithVariant.variants[0]).toHaveProperty('optionName');
      expect(itemWithVariant.variants[0]).toHaveProperty('additionalPrice');
    });
  });

  describe('Cart.updateItem', () => {
    let cartItemId;

    beforeEach(async () => {
      const cartItem = await Cart.addItem({
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 1,
        specialInstructions: 'Original instructions'
      });
      cartItemId = cartItem.id;
    });

    it('should update cart item quantity and instructions', async () => {
      const updatedItem = await Cart.updateItem(cartItemId, testUser.id, {
        quantity: 3,
        specialInstructions: 'Updated instructions'
      });

      expect(updatedItem).toBeDefined();
      expect(updatedItem.quantity).toBe(3);
      expect(updatedItem.specialInstructions).toBe('Updated instructions');
    });

    it('should update cart item variants', async () => {
      const updatedItem = await Cart.updateItem(cartItemId, testUser.id, {
        quantity: 2,
        variants: [
          {
            variantId: testVariant.id,
            optionId: testVariantOption.id
          }
        ]
      });

      expect(updatedItem).toBeDefined();
      expect(updatedItem.variants).toBeDefined();
      expect(updatedItem.variants.length).toBe(1);
    });

    it('should fail to update non-existent cart item', async () => {
      await expect(Cart.updateItem(99999, testUser.id, { quantity: 1 })).rejects.toThrow();
    });

    it('should fail to update another user cart item', async () => {
      const anotherUser = await createTestUser('customer2', 'customer2@test.com', 'Customer 2');
      
      await expect(Cart.updateItem(cartItemId, anotherUser.id, { quantity: 1 })).rejects.toThrow();
    });

    it('should fail to update with invalid quantity', async () => {
      await expect(Cart.updateItem(cartItemId, testUser.id, { quantity: 0 })).rejects.toThrow();
    });
  });

  describe('Cart.removeItem', () => {
    let cartItemId;

    beforeEach(async () => {
      const cartItem = await Cart.addItem({
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 1
      });
      cartItemId = cartItem.id;
    });

    it('should remove cart item', async () => {
      const result = await Cart.removeItem(cartItemId, testUser.id);

      expect(result).toBe(true);

      // Verify item is removed
      const checkResult = await pool.query('SELECT * FROM cart_items WHERE id = $1', [cartItemId]);
      expect(checkResult.rows.length).toBe(0);
    });

    it('should fail to remove non-existent cart item', async () => {
      await expect(Cart.removeItem(99999, testUser.id)).rejects.toThrow();
    });

    it('should fail to remove another user cart item', async () => {
      const anotherUser = await createTestUser('customer3', 'customer3@test.com', 'Customer 3');
      
      await expect(Cart.removeItem(cartItemId, anotherUser.id)).rejects.toThrow();
    });
  });

  describe('Cart.clearCart', () => {
    beforeEach(async () => {
      // Add multiple items to cart
      await Cart.addItem({
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 1
      });
      await Cart.addItem({
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 2
      });
    });

    it('should clear all cart items', async () => {
      const result = await Cart.clearCart(testUser.id);

      expect(result).toBe(true);

      // Verify all items are removed
      const checkResult = await pool.query('SELECT * FROM cart_items WHERE customer_id = $1', [testUser.id]);
      expect(checkResult.rows.length).toBe(0);
    });

    it('should succeed even with empty cart', async () => {
      // Clear cart first
      await Cart.clearCart(testUser.id);

      const result = await Cart.clearCart(testUser.id);
      expect(result).toBe(true);
    });
  });

  describe('Cart.validateCart', () => {
    beforeEach(async () => {
      await Cart.addItem({
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 2
      });
    });

    it('should validate cart successfully', async () => {
      const validation = await Cart.validateCart(testUser.id);

      expect(validation).toBeDefined();
      expect(validation.isValid).toBe(true);
      expect(Array.isArray(validation.errors)).toBe(true);
      expect(Array.isArray(validation.warnings)).toBe(true);
      expect(validation.errors.length).toBe(0);
    });

    it('should detect unavailable products', async () => {
      // Make product unavailable
      await pool.query('UPDATE products SET is_available = false WHERE id = $1', [testProduct.id]);

      const validation = await Cart.validateCart(testUser.id);

      expect(validation.isValid).toBe(false);
      expect(validation.errors.length).toBeGreaterThan(0);
      expect(validation.errors[0]).toContain('unavailable');

      // Restore product availability
      await pool.query('UPDATE products SET is_available = true WHERE id = $1', [testProduct.id]);
    });

    it('should detect price changes', async () => {
      // Change product price
      await pool.query('UPDATE products SET price = $1 WHERE id = $2', [150, testProduct.id]);

      const validation = await Cart.validateCart(testUser.id);

      expect(validation.isValid).toBe(true);
      expect(validation.warnings.length).toBeGreaterThan(0);
      expect(validation.warnings[0]).toContain('price');

      // Restore original price
      await pool.query('UPDATE products SET price = $1 WHERE id = $2', [100, testProduct.id]);
    });

    it('should detect empty cart', async () => {
      // Clear cart first
      await Cart.clearCart(testUser.id);

      const validation = await Cart.validateCart(testUser.id);

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('Cart is empty');
    });

    it('should detect invalid variants', async () => {
      // Add item with variant first
      const cartItem = await Cart.addItem({
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 1,
        variants: [
          {
            variantId: testVariant.id,
            optionId: testVariantOption.id
          }
        ]
      });

      // Delete the variant option to make it invalid
      await pool.query('DELETE FROM product_variant_options WHERE id = $1', [testVariantOption.id]);

      const validation = await Cart.validateCart(testUser.id);

      expect(validation.isValid).toBe(false);
      expect(validation.errors.length).toBeGreaterThan(0);

      // Restore variant option
      await pool.query(
        'INSERT INTO product_variant_options (id, variant_id, name, additional_price) VALUES ($1, $2, $3, $4)',
        [testVariantOption.id, testVariant.id, 'Large', 20]
      );
    });
  });

  describe('Cart.convertToOrderItems', () => {
    beforeEach(async () => {
      await Cart.addItem({
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 2,
        specialInstructions: 'Extra hot',
        variants: [
          {
            variantId: testVariant.id,
            optionId: testVariantOption.id
          }
        ]
      });
    });

    it('should convert cart items to order items format', async () => {
      const orderItems = await Cart.convertToOrderItems(testUser.id);

      expect(Array.isArray(orderItems)).toBe(true);
      expect(orderItems.length).toBeGreaterThan(0);
      expect(orderItems[0]).toHaveProperty('productId');
      expect(orderItems[0]).toHaveProperty('quantity');
      expect(orderItems[0]).toHaveProperty('unitPrice');
      expect(orderItems[0]).toHaveProperty('specialInstructions');
      expect(orderItems[0]).toHaveProperty('variants');
    });

    it('should calculate correct unit price with variants', async () => {
      const orderItems = await Cart.convertToOrderItems(testUser.id);
      const item = orderItems[0];

      // Base price: 100, Variant: +20 = 120
      expect(item.unitPrice).toBe(120);
    });

    it('should return empty array for empty cart', async () => {
      await Cart.clearCart(testUser.id);

      const orderItems = await Cart.convertToOrderItems(testUser.id);
      expect(orderItems).toEqual([]);
    });
  });

  describe('Cart calculations', () => {
    it('should calculate cart summary correctly', async () => {
      await Cart.addItem({
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 2 // 2 * 100 = 200
      });

      const result = await Cart.getItems(testUser.id);

      expect(result.summary.totalItems).toBe(2);
      expect(result.summary.subtotal).toBe(200);
      expect(result.summary.taxAmount).toBe(20); // 10% of subtotal
      expect(result.summary.totalAmount).toBe(220); // subtotal + tax
    });

    it('should calculate summary with variants', async () => {
      await Cart.addItem({
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 1,
        variants: [
          {
            variantId: testVariant.id,
            optionId: testVariantOption.id // +20
          }
        ]
      });

      const result = await Cart.getItems(testUser.id);

      expect(result.summary.subtotal).toBe(120); // (100 + 20) * 1
      expect(result.summary.taxAmount).toBe(12); // 10% of subtotal
      expect(result.summary.totalAmount).toBe(132); // subtotal + tax
    });

    it('should handle multiple items with different variants', async () => {
      // Add item without variant
      await Cart.addItem({
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 1 // 100 * 1 = 100
      });

      // Add item with variant
      await Cart.addItem({
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 2, // (100 + 20) * 2 = 240
        variants: [
          {
            variantId: testVariant.id,
            optionId: testVariantOption.id
          }
        ]
      });

      const result = await Cart.getItems(testUser.id);

      expect(result.summary.totalItems).toBe(3); // 1 + 2
      expect(result.summary.subtotal).toBe(340); // 100 + 240
      expect(result.summary.taxAmount).toBe(34); // 10% of subtotal
      expect(result.summary.totalAmount).toBe(374); // subtotal + tax
    });
  });

  describe('Cart item validation', () => {
    it('should validate cart item data', async () => {
      const validItemData = {
        customerId: testUser.id,
        productId: testProduct.id,
        quantity: 1
      };

      const isValid = await Cart.validateItemData(validItemData);
      expect(isValid).toBe(true);
    });

    it('should reject invalid cart item data', async () => {
      const invalidItemData = {
        customerId: testUser.id,
        productId: 99999,
        quantity: 0
      };

      const isValid = await Cart.validateItemData(invalidItemData);
      expect(isValid).toBe(false);
    });

    it('should validate variant combinations', async () => {
      const validVariants = [
        {
          variantId: testVariant.id,
          optionId: testVariantOption.id
        }
      ];

      const isValid = await Cart.validateVariants(testProduct.id, validVariants);
      expect(isValid).toBe(true);
    });

    it('should reject invalid variant combinations', async () => {
      const invalidVariants = [
        {
          variantId: 99999,
          optionId: 99999
        }
      ];

      const isValid = await Cart.validateVariants(testProduct.id, invalidVariants);
      expect(isValid).toBe(false);
    });
  });
});
