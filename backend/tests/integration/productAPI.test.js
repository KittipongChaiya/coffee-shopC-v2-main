const request = require('supertest');
const app = require('../../server');
const db = require('../../config/database');
const jwt = require('jsonwebtoken');

describe('Product API Integration Tests', () => {
  let adminToken, staffToken, customerToken;
  let testCategoryId, testProductId;

  beforeAll(async () => {
    // Create test tokens
    adminToken = jwt.sign(
      { id: 1, username: 'admin', role: 'admin' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
    
    staffToken = jwt.sign(
      { id: 2, username: 'staff', role: 'staff' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
    
    customerToken = jwt.sign(
      { id: 3, username: 'customer', role: 'customer' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    // Clean up test data
    await db.query('DELETE FROM products WHERE name LIKE $1', ['Test%']);
    await db.query('DELETE FROM categories WHERE name LIKE $1', ['Test%']);

    // Create test category
    const categoryResult = await db.query(`
      INSERT INTO categories (name, description, is_active) 
      VALUES ('Test Product Category', 'For product testing', true) 
      RETURNING id
    `);
    testCategoryId = categoryResult.rows[0].id;
  });

  afterAll(async () => {
    // Clean up test data
    await db.query('DELETE FROM products WHERE name LIKE $1', ['Test%']);
    await db.query('DELETE FROM categories WHERE name LIKE $1', ['Test%']);
    await db.end();
  });

  describe('GET /api/products', () => {
    beforeAll(async () => {
      // Insert test products
      await db.query(`
        INSERT INTO products (category_id, name, description, price, is_available, is_featured, preparation_time, calories, allergens, tags) 
        VALUES 
        ($1, 'Test Latte', 'Delicious test latte', 120.00, true, true, 5, 150, ARRAY['milk'], ARRAY['hot', 'coffee']),
        ($1, 'Test Cappuccino', 'Great test cappuccino', 110.00, true, false, 4, 120, ARRAY['milk'], ARRAY['hot', 'coffee']),
        ($1, 'Test Unavailable', 'Not available product', 100.00, false, false, 3, 100, ARRAY[], ARRAY['test'])
      `, [testCategoryId]);
    });

    it('should return all available products for public access', async () => {
      const response = await request(app)
        .get('/api/products')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body.data.length).toBeGreaterThan(0);
      
      // Should only return available products
      response.body.data.forEach(product => {
        expect(product.is_available).toBe(true);
      });
    });

    it('should filter products by category', async () => {
      const response = await request(app)
        .get(`/api/products?category_id=${testCategoryId}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.forEach(product => {
        expect(product.category_id).toBe(testCategoryId);
      });
    });

    it('should filter featured products', async () => {
      const response = await request(app)
        .get('/api/products?is_featured=true')
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.forEach(product => {
        expect(product.is_featured).toBe(true);
      });
    });

    it('should search products by name', async () => {
      const response = await request(app)
        .get('/api/products?search=latte')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.length).toBeGreaterThan(0);
      response.body.data.forEach(product => {
        expect(product.name.toLowerCase()).toContain('latte');
      });
    });

    it('should sort products by price ascending', async () => {
      const response = await request(app)
        .get('/api/products?sort_by=price&sort_order=ASC')
        .expect(200);

      expect(response.body.success).toBe(true);
      const products = response.body.data;
      for (let i = 1; i < products.length; i++) {
        expect(parseFloat(products[i].price)).toBeGreaterThanOrEqual(parseFloat(products[i-1].price));
      }
    });

    it('should sort products by price descending', async () => {
      const response = await request(app)
        .get('/api/products?sort_by=price&sort_order=DESC')
        .expect(200);

      expect(response.body.success).toBe(true);
      const products = response.body.data;
      for (let i = 1; i < products.length; i++) {
        expect(parseFloat(products[i].price)).toBeLessThanOrEqual(parseFloat(products[i-1].price));
      }
    });

    it('should include all products including unavailable for admin', async () => {
      const response = await request(app)
        .get('/api/products?include_unavailable=true')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      const hasUnavailable = response.body.data.some(product => !product.is_available);
      expect(hasUnavailable).toBe(true);
    });
  });

  describe('GET /api/products/:id', () => {
    beforeAll(async () => {
      const result = await db.query(`
        INSERT INTO products (category_id, name, description, price, is_available) 
        VALUES ($1, 'Test Single Product', 'Single product for testing', 125.00, true) 
        RETURNING id
      `, [testCategoryId]);
      testProductId = result.rows[0].id;
    });

    it('should return product by id with category info', async () => {
      const response = await request(app)
        .get(`/api/products/${testProductId}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(testProductId);
      expect(response.body.data.name).toBe('Test Single Product');
      expect(response.body.data.category_name).toBe('Test Product Category');
    });

    it('should return 404 for non-existent product', async () => {
      const response = await request(app)
        .get('/api/products/99999')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Product not found');
    });

    it('should return 400 for invalid product id', async () => {
      const response = await request(app)
        .get('/api/products/invalid')
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/products', () => {
    it('should create new product with admin token', async () => {
      const productData = {
        category_id: testCategoryId,
        name: 'Test New Product',
        description: 'New product for testing',
        price: 135.00,
        image_url: 'test-new.jpg',
        preparation_time: 6,
        calories: 180,
        allergens: ['milk', 'nuts'],
        tags: ['hot', 'coffee', 'premium']
      };

      const response = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(productData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe(productData.name);
      expect(response.body.data.price).toBe(productData.price.toString());
      expect(response.body.data.is_available).toBe(true);
      expect(response.body.data.allergens).toEqual(productData.allergens);
      expect(response.body.data.tags).toEqual(productData.tags);
    });

    it('should create new product with staff token', async () => {
      const productData = {
        category_id: testCategoryId,
        name: 'Test Staff Product',
        description: 'Product created by staff',
        price: 115.00
      };

      const response = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${staffToken}`)
        .send(productData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe(productData.name);
    });

    it('should return 403 for customer users', async () => {
      const productData = {
        category_id: testCategoryId,
        name: 'Test Unauthorized Product',
        price: 100.00
      };

      await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${customerToken}`)
        .send(productData)
        .expect(403);
    });

    it('should return 401 for unauthenticated requests', async () => {
      const productData = {
        category_id: testCategoryId,
        name: 'Test Unauthenticated Product',
        price: 100.00
      };

      await request(app)
        .post('/api/products')
        .send(productData)
        .expect(401);
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Validation failed');
      expect(response.body.errors).toBeInstanceOf(Array);
    });

    it('should validate price format', async () => {
      const productData = {
        category_id: testCategoryId,
        name: 'Test Invalid Price Product',
        price: -10
      };

      const response = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(productData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.errors).toBeInstanceOf(Array);
    });

    it('should validate category exists', async () => {
      const productData = {
        category_id: 99999,
        name: 'Test Invalid Category Product',
        price: 100.00
      };

      const response = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(productData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('PUT /api/products/:id', () => {
    let updateProductId;

    beforeAll(async () => {
      const result = await db.query(`
        INSERT INTO products (category_id, name, description, price, is_available) 
        VALUES ($1, 'Test Update Product', 'Original description', 100.00, true) 
        RETURNING id
      `, [testCategoryId]);
      updateProductId = result.rows[0].id;
    });

    it('should update product with admin token', async () => {
      const updateData = {
        name: 'Test Updated Product',
        description: 'Updated description',
        price: 130.00,
        is_featured: true
      };

      const response = await request(app)
        .put(`/api/products/${updateProductId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe(updateData.name);
      expect(response.body.data.description).toBe(updateData.description);
      expect(response.body.data.price).toBe(updateData.price.toString());
      expect(response.body.data.is_featured).toBe(true);
    });

    it('should update product with staff token', async () => {
      const updateData = {
        name: 'Test Staff Updated Product',
        price: 125.00
      };

      const response = await request(app)
        .put(`/api/products/${updateProductId}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe(updateData.name);
    });

    it('should return 404 for non-existent product', async () => {
      const updateData = {
        name: 'Test Non-existent Update'
      };

      const response = await request(app)
        .put('/api/products/99999')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updateData)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Product not found');
    });

    it('should return 403 for customer users', async () => {
      const updateData = {
        name: 'Test Unauthorized Update'
      };

      await request(app)
        .put(`/api/products/${updateProductId}`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send(updateData)
        .expect(403);
    });
  });

  describe('DELETE /api/products/:id', () => {
    let deleteProductId;

    beforeEach(async () => {
      const result = await db.query(`
        INSERT INTO products (category_id, name, price, is_available) 
        VALUES ($1, 'Test Delete Product', 100.00, true) 
        RETURNING id
      `, [testCategoryId]);
      deleteProductId = result.rows[0].id;
    });

    it('should soft delete product with admin token', async () => {
      const response = await request(app)
        .delete(`/api/products/${deleteProductId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('deleted successfully');

      // Verify soft delete
      const result = await db.query('SELECT is_available FROM products WHERE id = $1', [deleteProductId]);
      expect(result.rows[0].is_available).toBe(false);
    });

    it('should hard delete product when specified', async () => {
      const response = await request(app)
        .delete(`/api/products/${deleteProductId}?hard=true`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);

      // Verify hard delete
      const result = await db.query('SELECT * FROM products WHERE id = $1', [deleteProductId]);
      expect(result.rows.length).toBe(0);
    });

    it('should return 403 for staff users (only admin can delete)', async () => {
      await request(app)
        .delete(`/api/products/${deleteProductId}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(403);
    });

    it('should return 404 for non-existent product', async () => {
      const response = await request(app)
        .delete('/api/products/99999')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Product not found');
    });
  });

  describe('GET /api/products/statistics', () => {
    it('should return product statistics for admin', async () => {
      const response = await request(app)
        .get('/api/products/statistics')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('total_products');
      expect(response.body.data).toHaveProperty('available_products');
      expect(response.body.data).toHaveProperty('featured_products');
      expect(response.body.data).toHaveProperty('avg_price');
      expect(typeof response.body.data.total_products).toBe('number');
      expect(typeof response.body.data.avg_price).toBe('number');
    });

    it('should return product statistics for staff', async () => {
      const response = await request(app)
        .get('/api/products/statistics')
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('total_products');
    });

    it('should return 403 for customer users', async () => {
      await request(app)
        .get('/api/products/statistics')
        .set('Authorization', `Bearer ${customerToken}`)
        .expect(403);
    });
  });

  describe('POST /api/products/reorder', () => {
    let reorderProductIds = [];

    beforeAll(async () => {
      // Create products for reordering
      const products = await Promise.all([
        db.query(`INSERT INTO products (category_id, name, price, sort_order, is_available) VALUES ($1, 'Test Reorder 1', 100.00, 1, true) RETURNING id`, [testCategoryId]),
        db.query(`INSERT INTO products (category_id, name, price, sort_order, is_available) VALUES ($1, 'Test Reorder 2', 110.00, 2, true) RETURNING id`, [testCategoryId]),
        db.query(`INSERT INTO products (category_id, name, price, sort_order, is_available) VALUES ($1, 'Test Reorder 3', 120.00, 3, true) RETURNING id`, [testCategoryId])
      ]);
      
      reorderProductIds = products.map(result => result.rows[0].id);
    });

    it('should reorder products with admin token', async () => {
      const reorderData = {
        products: [
          { id: reorderProductIds[0], sort_order: 3 },
          { id: reorderProductIds[1], sort_order: 1 },
          { id: reorderProductIds[2], sort_order: 2 }
        ]
      };

      const response = await request(app)
        .post('/api/products/reorder')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(reorderData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('reordered successfully');

      // Verify reordering
      const result = await db.query(
        'SELECT id, sort_order FROM products WHERE id = ANY($1) ORDER BY sort_order',
        [reorderProductIds]
      );
      
      expect(result.rows[0].id).toBe(reorderProductIds[1]); // sort_order 1
      expect(result.rows[1].id).toBe(reorderProductIds[2]); // sort_order 2
      expect(result.rows[2].id).toBe(reorderProductIds[0]); // sort_order 3
    });

    it('should reorder products with staff token', async () => {
      const reorderData = {
        products: [
          { id: reorderProductIds[0], sort_order: 1 },
          { id: reorderProductIds[1], sort_order: 2 }
        ]
      };

      const response = await request(app)
        .post('/api/products/reorder')
        .set('Authorization', `Bearer ${staffToken}`)
        .send(reorderData)
        .expect(200);

      expect(response.body.success).toBe(true);
    });

    it('should return 403 for customer users', async () => {
      const reorderData = {
        products: [
          { id: reorderProductIds[0], sort_order: 1 }
        ]
      };

      await request(app)
        .post('/api/products/reorder')
        .set('Authorization', `Bearer ${customerToken}`)
        .send(reorderData)
        .expect(403);
    });
  });

  describe('GET /api/categories/:categoryId/products', () => {
    it('should return products by category', async () => {
      const response = await request(app)
        .get(`/api/categories/${testCategoryId}/products`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
      response.body.data.forEach(product => {
        expect(product.category_id).toBe(testCategoryId);
        expect(product.is_available).toBe(true);
      });
    });

    it('should return 400 for invalid category id', async () => {
      const response = await request(app)
        .get('/api/categories/invalid/products')
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });
});
