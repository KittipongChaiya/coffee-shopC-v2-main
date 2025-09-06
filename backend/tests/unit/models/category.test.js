const Category = require('../../../models/Category');
const db = require('../../../config/database');

// Mock database
jest.mock('../../../config/database');

describe('Category Model', () => {
  let mockQuery;

  beforeEach(() => {
    mockQuery = jest.fn();
    db.query = mockQuery;
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should return all active categories by default', async () => {
      const mockCategories = [
        { id: 1, name: 'Coffee', is_active: true },
        { id: 2, name: 'Tea', is_active: true }
      ];
      mockQuery.mockResolvedValue({ rows: mockCategories });

      const result = await Category.findAll();

      expect(mockQuery).toHaveBeenCalledWith(
        'SELECT * FROM categories WHERE is_active = $1 ORDER BY sort_order ASC, name ASC',
        [true]
      );
      expect(result).toEqual(mockCategories);
    });

    it('should return all categories including inactive when specified', async () => {
      const mockCategories = [
        { id: 1, name: 'Coffee', is_active: true },
        { id: 2, name: 'Tea', is_active: false }
      ];
      mockQuery.mockResolvedValue({ rows: mockCategories });

      const result = await Category.findAll(false);

      expect(mockQuery).toHaveBeenCalledWith(
        'SELECT * FROM categories ORDER BY sort_order ASC, name ASC'
      );
      expect(result).toEqual(mockCategories);
    });

    it('should handle database errors', async () => {
      const error = new Error('Database connection failed');
      mockQuery.mockRejectedValue(error);

      await expect(Category.findAll()).rejects.toThrow('Database connection failed');
    });
  });

  describe('findById', () => {
    it('should return category by id', async () => {
      const mockCategory = { id: 1, name: 'Coffee', is_active: true };
      mockQuery.mockResolvedValue({ rows: [mockCategory] });

      const result = await Category.findById(1);

      expect(mockQuery).toHaveBeenCalledWith(
        'SELECT * FROM categories WHERE id = $1',
        [1]
      );
      expect(result).toEqual(mockCategory);
    });

    it('should return null when category not found', async () => {
      mockQuery.mockResolvedValue({ rows: [] });

      const result = await Category.findById(999);

      expect(result).toBeNull();
    });

    it('should validate id parameter', async () => {
      await expect(Category.findById(null)).rejects.toThrow('Category ID is required');
      await expect(Category.findById('')).rejects.toThrow('Category ID is required');
      await expect(Category.findById('invalid')).rejects.toThrow('Category ID must be a number');
    });
  });

  describe('create', () => {
    it('should create new category with valid data', async () => {
      const categoryData = {
        name: 'New Category',
        description: 'Test description',
        image_url: 'test.jpg'
      };
      const mockCreatedCategory = { id: 1, ...categoryData, is_active: true };
      mockQuery.mockResolvedValue({ rows: [mockCreatedCategory] });

      const result = await Category.create(categoryData);

      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO categories'),
        expect.arrayContaining([categoryData.name, categoryData.description, categoryData.image_url])
      );
      expect(result).toEqual(mockCreatedCategory);
    });

    it('should handle duplicate category name', async () => {
      const categoryData = { name: 'Existing Category' };
      const error = new Error('duplicate key value violates unique constraint');
      error.code = '23505';
      mockQuery.mockRejectedValue(error);

      await expect(Category.create(categoryData)).rejects.toThrow('Category name already exists');
    });

    it('should validate required fields', async () => {
      await expect(Category.create({})).rejects.toThrow('Category name is required');
      await expect(Category.create({ name: '' })).rejects.toThrow('Category name is required');
      await expect(Category.create({ name: 'a'.repeat(101) })).rejects.toThrow('Category name must be 100 characters or less');
    });
  });

  describe('update', () => {
    it('should update category with valid data', async () => {
      const updateData = {
        name: 'Updated Category',
        description: 'Updated description'
      };
      const mockUpdatedCategory = { id: 1, ...updateData };
      mockQuery.mockResolvedValue({ rows: [mockUpdatedCategory] });

      const result = await Category.update(1, updateData);

      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE categories SET'),
        expect.arrayContaining([updateData.name, updateData.description, 1])
      );
      expect(result).toEqual(mockUpdatedCategory);
    });

    it('should return null when category not found', async () => {
      mockQuery.mockResolvedValue({ rows: [] });

      const result = await Category.update(999, { name: 'Test' });

      expect(result).toBeNull();
    });

    it('should validate update data', async () => {
      await expect(Category.update(1, {})).rejects.toThrow('No update data provided');
      await expect(Category.update(1, { name: '' })).rejects.toThrow('Category name cannot be empty');
    });
  });

  describe('delete', () => {
    it('should soft delete category by default', async () => {
      mockQuery.mockResolvedValue({ rows: [{ id: 1, is_active: false }] });

      const result = await Category.delete(1);

      expect(mockQuery).toHaveBeenCalledWith(
        'UPDATE categories SET is_active = false, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *',
        [1]
      );
      expect(result).toBeTruthy();
    });

    it('should hard delete category when specified', async () => {
      mockQuery.mockResolvedValue({ rows: [{ id: 1 }] });

      const result = await Category.delete(1, true);

      expect(mockQuery).toHaveBeenCalledWith(
        'DELETE FROM categories WHERE id = $1 RETURNING *',
        [1]
      );
      expect(result).toBeTruthy();
    });

    it('should return false when category not found', async () => {
      mockQuery.mockResolvedValue({ rows: [] });

      const result = await Category.delete(999);

      expect(result).toBeFalsy();
    });
  });

  describe('getProductCount', () => {
    it('should return product count for category', async () => {
      mockQuery.mockResolvedValue({ rows: [{ count: '5' }] });

      const result = await Category.getProductCount(1);

      expect(mockQuery).toHaveBeenCalledWith(
        'SELECT COUNT(*) as count FROM products WHERE category_id = $1 AND is_available = true',
        [1]
      );
      expect(result).toBe(5);
    });

    it('should return 0 when no products found', async () => {
      mockQuery.mockResolvedValue({ rows: [{ count: '0' }] });

      const result = await Category.getProductCount(1);

      expect(result).toBe(0);
    });
  });

  describe('reorder', () => {
    it('should update sort order for categories', async () => {
      const orderData = [
        { id: 1, sort_order: 1 },
        { id: 2, sort_order: 2 }
      ];
      mockQuery.mockResolvedValue({ rows: [] });

      await Category.reorder(orderData);

      expect(mockQuery).toHaveBeenCalledTimes(orderData.length);
      orderData.forEach((item, index) => {
        expect(mockQuery).toHaveBeenNthCalledWith(
          index + 1,
          'UPDATE categories SET sort_order = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
          [item.sort_order, item.id]
        );
      });
    });

    it('should validate order data', async () => {
      await expect(Category.reorder([])).rejects.toThrow('Order data is required');
      await expect(Category.reorder([{ id: 1 }])).rejects.toThrow('Sort order is required for all items');
    });
  });
});
