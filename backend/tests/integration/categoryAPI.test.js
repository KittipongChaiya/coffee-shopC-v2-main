const request = require('supertest');
const app = require('../../server');
const db = require('../../config/database');
const jwt = require('jsonwebtoken');

describe('Category API Integration Tests', () => {
  let adminToken, staffToken, customerToken;
  let testCategoryId;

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
    await db.query('DELETE FROM categories WHERE name LIKE $1', ['Test%']);
  });

  afterAll(async () => {
    // Clean up test data
    await db.query('DELETE FROM categories WHERE name LIKE $1', ['Test%']);
    await db.end();
  });

  describe('GET /api/categories', () => {
    beforeAll(async () => {
      // Insert test categories
      await db.query(`
        INSERT INTO categories (name, description, is_active, sort_order) 
        VALUES 
        ('Test Coffee', 'Test coffee category', true, 1),
        ('Test Tea', 'Test tea category', true, 2),
        ('Test Inactive', 'Test inactive category', false, 3)
      `);
    });

    it('should return all active categories for public access', async () => {
      const response = await request(app)
        .get('/api/categories')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body.data.length).toBeGreaterThan(0);
      
      // Should only return active categories
      response.body.data.forEach(category => {
        expect(category.is_active).toBe(true);
      });
    });

    it('should return all categories including inactive for admin', async () => {
      const response = await request(app)
        .get('/api/categories?include_inactive=true')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
      
      // Should include inactive categories
      const hasInactive = response.body.data.some(category => !category.is_active);
      expect(hasInactive).toBe(true);
    });

    it('should return categories sorted by sort_order', async () => {
      const response = await request(app)
        .get('/api/categories')
        .expect(200);

      const categories = response.body.data;
      for (let i = 1; i < categories.length; i++) {
        expect(categories[i].sort_order).toBeGreaterThanOrEqual(categories[i-1].sort_order);
      }
    });
  });

  describe('GET /api/categories/:id', () => {
    beforeAll(async () => {
      const result = await db.query(`
        INSERT INTO categories (name, description, is_active) 
        VALUES ('Test Single Category', 'Test description', true) 
        RETURNING id
      `);
      testCategoryId = result.rows[0].id;
    });

    it('should return category by id', async () => {
      const response = await request(app)
        .get(`/api/categories/${testCategoryId}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(testCategoryId);
      expect(response.body.data.name).toBe('Test Single Category');
    });

    it('should return 404 for non-existent category', async () => {
      const response = await request(app)
        .get('/api/categories/99999')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Category not found');
    });

    it('should return 400 for invalid category id', async () => {
      const response = await request(app)
        .get('/api/categories/invalid')
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/categories', () => {
    it('should create new category with admin token', async () => {
      const categoryData = {
        name: 'Test New Category',
        description: 'Test new category description',
        image_url: 'test-new.jpg'
      };

      const response = await request(app)
        .post('/api/categories')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(categoryData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe(categoryData.name);
      expect(response.body.data.description).toBe(categoryData.description);
      expect(response.body.data.is_active).toBe(true);
    });

    it('should return 403 for non-admin users', async () => {
      const categoryData = {
        name: 'Test Unauthorized Category',
        description: 'Should not be created'
      };

      await request(app)
        .post('/api/categories')
        .set('Authorization', `Bearer ${customerToken}`)
        .send(categoryData)
        .expect(403);

      await request(app)
        .post('/api/categories')
        .set('Authorization', `Bearer ${staffToken}`)
        .send(categoryData)
        .expect(403);
    });

    it('should return 401 for unauthenticated requests', async () => {
      const categoryData = {
        name: 'Test Unauthenticated Category'
      };

      await request(app)
        .post('/api/categories')
        .send(categoryData)
        .expect(401);
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/api/categories')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Validation failed');
      expect(response.body.errors).toBeInstanceOf(Array);
    });

    it('should handle duplicate category names', async () => {
      const categoryData = {
        name: 'Test Duplicate Category',
        description: 'First category'
      };

      // Create first category
      await request(app)
        .post('/api/categories')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(categoryData)
        .expect(201);

      // Try to create duplicate
      const response = await request(app)
        .post('/api/categories')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(categoryData)
        .expect(409);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('already exists');
    });

    it('should validate name length', async () => {
      const categoryData = {
        name: 'a'.repeat(101), // Exceeds 100 character limit
        description: 'Test description'
      };

      const response = await request(app)
        .post('/api/categories')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(categoryData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.errors).toBeInstanceOf(Array);
    });
  });

  describe('PUT /api/categories/:id', () => {
    let updateCategoryId;

    beforeAll(async () => {
      const result = await db.query(`
        INSERT INTO categories (name, description, is_active) 
        VALUES ('Test Update Category', 'Original description', true) 
        RETURNING id
      `);
      updateCategoryId = result.rows[0].id;
    });

    it('should update category with admin token', async () => {
      const updateData = {
        name: 'Test Updated Category',
        description: 'Updated description'
      };

      const response = await request(app)
        .put(`/api/categories/${updateCategoryId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe(updateData.name);
      expect(response.body.data.description).toBe(updateData.description);
    });

    it('should return 404 for non-existent category', async () => {
      const updateData = {
        name: 'Test Non-existent Update'
      };

      const response = await request(app)
        .put('/api/categories/99999')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updateData)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Category not found');
    });

    it('should return 403 for non-admin users', async () => {
      const updateData = {
        name: 'Test Unauthorized Update'
      };

      await request(app)
        .put(`/api/categories/${updateCategoryId}`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send(updateData)
        .expect(403);
    });

    it('should validate update data', async () => {
      const response = await request(app)
        .put(`/api/categories/${updateCategoryId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('DELETE /api/categories/:id', () => {
    let deleteCategoryId;

    beforeEach(async () => {
      const result = await db.query(`
        INSERT INTO categories (name, description, is_active) 
        VALUES ('Test Delete Category', 'To be deleted', true) 
        RETURNING id
      `);
      deleteCategoryId = result.rows[0].id;
    });

    it('should soft delete category with admin token', async () => {
      const response = await request(app)
        .delete(`/api/categories/${deleteCategoryId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('deleted successfully');

      // Verify soft delete
      const result = await db.query('SELECT is_active FROM categories WHERE id = $1', [deleteCategoryId]);
      expect(result.rows[0].is_active).toBe(false);
    });

    it('should hard delete category when specified', async () => {
      const response = await request(app)
        .delete(`/api/categories/${deleteCategoryId}?hard=true`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);

      // Verify hard delete
      const result = await db.query('SELECT * FROM categories WHERE id = $1', [deleteCategoryId]);
      expect(result.rows.length).toBe(0);
    });

    it('should return 404 for non-existent category', async () => {
      const response = await request(app)
        .delete('/api/categories/99999')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Category not found');
    });

    it('should return 403 for non-admin users', async () => {
      await request(app)
        .delete(`/api/categories/${deleteCategoryId}`)
        .set('Authorization', `Bearer ${customerToken}`)
        .expect(403);

      await request(app)
        .delete(`/api/categories/${deleteCategoryId}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(403);
    });
  });

  describe('GET /api/categories/:id/products', () => {
    let categoryWithProductsId;

    beforeAll(async () => {
      // Create category
      const categoryResult = await db.query(`
        INSERT INTO categories (name, description, is_active) 
        VALUES ('Test Category with Products', 'Has products', true) 
        RETURNING id
      `);
      categoryWithProductsId = categoryResult.rows[0].id;

      // Create products for this category
      await db.query(`
        INSERT INTO products (category_id, name, price, is_available) 
        VALUES 
        ($1, 'Test Product 1', 100.00, true),
        ($1, 'Test Product 2', 150.00, true),
        ($1, 'Test Product 3', 200.00, false)
      `, [categoryWithProductsId]);
    });

    it('should return category with product count', async () => {
      const response = await request(app)
        .get(`/api/categories/${categoryWithProductsId}/products`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(categoryWithProductsId);
      expect(response.body.data.product_count).toBe(2); // Only available products
    });
  });

  describe('POST /api/categories/reorder', () => {
    let reorderCategoryIds = [];

    beforeAll(async () => {
      // Create categories for reordering
      const categories = await Promise.all([
        db.query(`INSERT INTO categories (name, sort_order, is_active) VALUES ('Test Reorder 1', 1, true) RETURNING id`),
        db.query(`INSERT INTO categories (name, sort_order, is_active) VALUES ('Test Reorder 2', 2, true) RETURNING id`),
        db.query(`INSERT INTO categories (name, sort_order, is_active) VALUES ('Test Reorder 3', 3, true) RETURNING id`)
      ]);
      
      reorderCategoryIds = categories.map(result => result.rows[0].id);
    });

    it('should reorder categories with admin token', async () => {
      const reorderData = {
        categories: [
          { id: reorderCategoryIds[0], sort_order: 3 },
          { id: reorderCategoryIds[1], sort_order: 1 },
          { id: reorderCategoryIds[2], sort_order: 2 }
        ]
      };

      const response = await request(app)
        .post('/api/categories/reorder')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(reorderData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('reordered successfully');

      // Verify reordering
      const result = await db.query(
        'SELECT id, sort_order FROM categories WHERE id = ANY($1) ORDER BY sort_order',
        [reorderCategoryIds]
      );
      
      expect(result.rows[0].id).toBe(reorderCategoryIds[1]); // sort_order 1
      expect(result.rows[1].id).toBe(reorderCategoryIds[2]); // sort_order 2
      expect(result.rows[2].id).toBe(reorderCategoryIds[0]); // sort_order 3
    });

    it('should return 403 for non-admin users', async () => {
      const reorderData = {
        categories: [
          { id: reorderCategoryIds[0], sort_order: 1 }
        ]
      };

      await request(app)
        .post('/api/categories/reorder')
        .set('Authorization', `Bearer ${staffToken}`)
        .send(reorderData)
        .expect(403);
    });

    it('should validate reorder data', async () => {
      const response = await request(app)
        .post('/api/categories/reorder')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ categories: [] })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });
});
