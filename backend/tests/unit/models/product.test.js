const Product = require('../../../models/Product');
const db = require('../../../config/database');

// Mock database
jest.mock('../../../config/database');

describe('Product Model', () => {
  let mockQuery;

  beforeEach(() => {
    mockQuery = jest.fn();
    db.query = mockQuery;
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should return all available products by default', async () => {
      const mockProducts = [
        { id: 1, name: 'Latte', price: 120.00, is_available: true },
        { id: 2, name: 'Cappuccino', price: 110.00, is_available: true }
      ];
      mockQuery.mockResolvedValue({ rows: mockProducts });

      const result = await Product.findAll();

      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining('SELECT p.*, c.name as category_name FROM products p'),
        [true]
      );
      expect(result).toEqual(mockProducts);
    });

    it('should filter by category when specified', async () => {
      const mockProducts = [
        { id: 1, name: 'Latte', category_id: 1, is_available: true }
      ];
      mockQuery.mockResolvedValue({ rows: mockProducts });

      const result = await Product.findAll({ category_id: 1 });

      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining('WHERE p.category_id = $2'),
        [true, 1]
      );
      expect(result).toEqual(mockProducts);
    });

    it('should filter by featured products', async () => {
      const mockProducts = [
        { id: 1, name: 'Special Latte', is_featured: true, is_available: true }
      ];
      mockQuery.mockResolvedValue({ rows: mockProducts });

      const result = await Product.findAll({ is_featured: true });

      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining('AND p.is_featured = $'),
        expect.arrayContaining([true, true])
      );
      expect(result).toEqual(mockProducts);
    });

    it('should sort products correctly', async () => {
      const mockProducts = [
        { id: 1, name: 'Americano', price: 80.00 },
        { id: 2, name: 'Latte', price: 120.00 }
      ];
      mockQuery.mockResolvedValue({ rows: mockProducts });

      await Product.findAll({ sort_by: 'price', sort_order: 'ASC' });

      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining('ORDER BY p.price ASC'),
        [true]
      );
    });

    it('should handle search functionality', async () => {
      const mockProducts = [
        { id: 1, name: 'Caffe Latte', description: 'Rich coffee with milk' }
      ];
      mockQuery.mockResolvedValue({ rows: mockProducts });

      await Product.findAll({ search: 'latte' });

      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining('AND (LOWER(p.name) LIKE $'),
        expect.arrayContaining([true, '%latte%'])
      );
    });
  });

  describe('findById', () => {
    it('should return product by id with category info', async () => {
      const mockProduct = {
        id: 1,
        name: 'Latte',
        price: 120.00,
        category_name: 'Coffee'
      };
      mockQuery.mockResolvedValue({ rows: [mockProduct] });

      const result = await Product.findById(1);

      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining('SELECT p.*, c.name as category_name FROM products p'),
        [1]
      );
      expect(result).toEqual(mockProduct);
    });

    it('should return null when product not found', async () => {
      mockQuery.mockResolvedValue({ rows: [] });

      const result = await Product.findById(999);

      expect(result).toBeNull();
    });

    it('should validate id parameter', async () => {
      await expect(Product.findById(null)).rejects.toThrow('Product ID is required');
      await expect(Product.findById('')).rejects.toThrow('Product ID is required');
      await expect(Product.findById('invalid')).rejects.toThrow('Product ID must be a number');
    });
  });

  describe('create', () => {
    it('should create new product with valid data', async () => {
      const productData = {
        category_id: 1,
        name: 'New Latte',
        description: 'Delicious coffee',
        price: 120.00,
        image_url: 'latte.jpg',
        preparation_time: 5,
        calories: 150,
        allergens: ['milk'],
        tags: ['hot', 'coffee']
      };
      const mockCreatedProduct = { id: 1, ...productData, is_available: true };
      mockQuery.mockResolvedValue({ rows: [mockCreatedProduct] });

      const result = await Product.create(productData);

      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO products'),
        expect.arrayContaining([
          productData.category_id,
          productData.name,
          productData.description,
          productData.price,
          productData.image_url,
          productData.preparation_time,
          productData.calories,
          productData.allergens,
          productData.tags
        ])
      );
      expect(result).toEqual(mockCreatedProduct);
    });

    it('should validate required fields', async () => {
      await expect(Product.create({})).rejects.toThrow('Category ID is required');
      await expect(Product.create({ category_id: 1 })).rejects.toThrow('Product name is required');
      await expect(Product.create({ category_id: 1, name: 'Test' })).rejects.toThrow('Product price is required');
    });

    it('should validate price format', async () => {
      const productData = {
        category_id: 1,
        name: 'Test Product',
        price: -10
      };

      await expect(Product.create(productData)).rejects.toThrow('Price must be greater than 0');
    });

    it('should validate name length', async () => {
      const productData = {
        category_id: 1,
        name: 'a'.repeat(101),
        price: 100
      };

      await expect(Product.create(productData)).rejects.toThrow('Product name must be 100 characters or less');
    });
  });

  describe('update', () => {
    it('should update product with valid data', async () => {
      const updateData = {
        name: 'Updated Latte',
        price: 130.00,
        description: 'Updated description'
      };
      const mockUpdatedProduct = { id: 1, ...updateData };
      mockQuery.mockResolvedValue({ rows: [mockUpdatedProduct] });

      const result = await Product.update(1, updateData);

      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE products SET'),
        expect.arrayContaining([updateData.name, updateData.price, updateData.description, 1])
      );
      expect(result).toEqual(mockUpdatedProduct);
    });

    it('should return null when product not found', async () => {
      mockQuery.mockResolvedValue({ rows: [] });

      const result = await Product.update(999, { name: 'Test' });

      expect(result).toBeNull();
    });

    it('should validate update data', async () => {
      await expect(Product.update(1, {})).rejects.toThrow('No update data provided');
      await expect(Product.update(1, { price: -10 })).rejects.toThrow('Price must be greater than 0');
    });
  });

  describe('delete', () => {
    it('should soft delete product by default', async () => {
      mockQuery.mockResolvedValue({ rows: [{ id: 1, is_available: false }] });

      const result = await Product.delete(1);

      expect(mockQuery).toHaveBeenCalledWith(
        'UPDATE products SET is_available = false, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *',
        [1]
      );
      expect(result).toBeTruthy();
    });

    it('should hard delete product when specified', async () => {
      mockQuery.mockResolvedValue({ rows: [{ id: 1 }] });

      const result = await Product.delete(1, true);

      expect(mockQuery).toHaveBeenCalledWith(
        'DELETE FROM products WHERE id = $1 RETURNING *',
        [1]
      );
      expect(result).toBeTruthy();
    });

    it('should return false when product not found', async () => {
      mockQuery.mockResolvedValue({ rows: [] });

      const result = await Product.delete(999);

      expect(result).toBeFalsy();
    });
  });

  describe('getStatistics', () => {
    it('should return product statistics', async () => {
      const mockStats = {
        total_products: '25',
        available_products: '20',
        featured_products: '5',
        avg_price: '125.50'
      };
      mockQuery.mockResolvedValue({ rows: [mockStats] });

      const result = await Product.getStatistics();

      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining('SELECT COUNT(*) as total_products')
      );
      expect(result).toEqual({
        total_products: 25,
        available_products: 20,
        featured_products: 5,
        avg_price: 125.50
      });
    });
  });

  describe('reorder', () => {
    it('should update sort order for products', async () => {
      const orderData = [
        { id: 1, sort_order: 1 },
        { id: 2, sort_order: 2 }
      ];
      mockQuery.mockResolvedValue({ rows: [] });

      await Product.reorder(orderData);

      expect(mockQuery).toHaveBeenCalledTimes(orderData.length);
      orderData.forEach((item, index) => {
        expect(mockQuery).toHaveBeenNthCalledWith(
          index + 1,
          'UPDATE products SET sort_order = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
          [item.sort_order, item.id]
        );
      });
    });

    it('should validate order data', async () => {
      await expect(Product.reorder([])).rejects.toThrow('Order data is required');
      await expect(Product.reorder([{ id: 1 }])).rejects.toThrow('Sort order is required for all items');
    });
  });

  describe('findByCategory', () => {
    it('should return products by category', async () => {
      const mockProducts = [
        { id: 1, name: 'Latte', category_id: 1 },
        { id: 2, name: 'Cappuccino', category_id: 1 }
      ];
      mockQuery.mockResolvedValue({ rows: mockProducts });

      const result = await Product.findByCategory(1);

      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining('WHERE p.category_id = $1'),
        [1, true]
      );
      expect(result).toEqual(mockProducts);
    });

    it('should validate category id', async () => {
      await expect(Product.findByCategory(null)).rejects.toThrow('Category ID is required');
      await expect(Product.findByCategory('invalid')).rejects.toThrow('Category ID must be a number');
    });
  });
});
