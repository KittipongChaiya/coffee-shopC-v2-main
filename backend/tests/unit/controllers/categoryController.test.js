const categoryController = require('../../../controllers/categoryController');
const Category = require('../../../models/Category');
const { validationResult } = require('express-validator');

// Mock dependencies
jest.mock('../../../models/Category');
jest.mock('express-validator');

describe('Category Controller', () => {
  let req, res, next;

  beforeEach(() => {
    req = {
      params: {},
      body: {},
      query: {},
      user: { id: 1, role: 'admin' }
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis()
    };
    next = jest.fn();
    
    // Mock validation result
    validationResult.mockReturnValue({
      isEmpty: () => true,
      array: () => []
    });
    
    jest.clearAllMocks();
  });

  describe('getAllCategories', () => {
    it('should return all categories successfully', async () => {
      const mockCategories = [
        { id: 1, name: 'Coffee', is_active: true },
        { id: 2, name: 'Tea', is_active: true }
      ];
      Category.findAll.mockResolvedValue(mockCategories);

      await categoryController.getAllCategories(req, res, next);

      expect(Category.findAll).toHaveBeenCalledWith(true);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: mockCategories,
        message: 'Categories retrieved successfully'
      });
    });

    it('should include inactive categories when specified', async () => {
      req.query.include_inactive = 'true';
      const mockCategories = [
        { id: 1, name: 'Coffee', is_active: true },
        { id: 2, name: 'Deleted Tea', is_active: false }
      ];
      Category.findAll.mockResolvedValue(mockCategories);

      await categoryController.getAllCategories(req, res, next);

      expect(Category.findAll).toHaveBeenCalledWith(false);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: mockCategories,
        message: 'Categories retrieved successfully'
      });
    });

    it('should handle database errors', async () => {
      const error = new Error('Database error');
      Category.findAll.mockRejectedValue(error);

      await categoryController.getAllCategories(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe('getCategoryById', () => {
    it('should return category by id successfully', async () => {
      req.params.id = '1';
      const mockCategory = { id: 1, name: 'Coffee', is_active: true };
      Category.findById.mockResolvedValue(mockCategory);

      await categoryController.getCategoryById(req, res, next);

      expect(Category.findById).toHaveBeenCalledWith(1);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: mockCategory,
        message: 'Category retrieved successfully'
      });
    });

    it('should return 404 when category not found', async () => {
      req.params.id = '999';
      Category.findById.mockResolvedValue(null);

      await categoryController.getCategoryById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Category not found'
      });
    });

    it('should handle invalid id parameter', async () => {
      req.params.id = 'invalid';
      const error = new Error('Category ID must be a number');
      Category.findById.mockRejectedValue(error);

      await categoryController.getCategoryById(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe('createCategory', () => {
    it('should create category successfully', async () => {
      req.body = {
        name: 'New Category',
        description: 'Test description',
        image_url: 'test.jpg'
      };
      const mockCreatedCategory = { id: 1, ...req.body, is_active: true };
      Category.create.mockResolvedValue(mockCreatedCategory);

      await categoryController.createCategory(req, res, next);

      expect(Category.create).toHaveBeenCalledWith(req.body);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: mockCreatedCategory,
        message: 'Category created successfully'
      });
    });

    it('should handle validation errors', async () => {
      validationResult.mockReturnValue({
        isEmpty: () => false,
        array: () => [{ msg: 'Name is required', param: 'name' }]
      });

      await categoryController.createCategory(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Validation failed',
        errors: [{ msg: 'Name is required', param: 'name' }]
      });
    });

    it('should handle duplicate category name', async () => {
      req.body = { name: 'Existing Category' };
      const error = new Error('Category name already exists');
      error.code = '23505';
      Category.create.mockRejectedValue(error);

      await categoryController.createCategory(req, res, next);

      expect(res.status).toHaveBeenCalledWith(409);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Category name already exists'
      });
    });

    it('should require admin role', async () => {
      req.user.role = 'customer';

      await categoryController.createCategory(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Access denied. Admin role required.'
      });
    });
  });

  describe('updateCategory', () => {
    it('should update category successfully', async () => {
      req.params.id = '1';
      req.body = {
        name: 'Updated Category',
        description: 'Updated description'
      };
      const mockUpdatedCategory = { id: 1, ...req.body };
      Category.update.mockResolvedValue(mockUpdatedCategory);

      await categoryController.updateCategory(req, res, next);

      expect(Category.update).toHaveBeenCalledWith(1, req.body);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: mockUpdatedCategory,
        message: 'Category updated successfully'
      });
    });

    it('should return 404 when category not found', async () => {
      req.params.id = '999';
      req.body = { name: 'Test' };
      Category.update.mockResolvedValue(null);

      await categoryController.updateCategory(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Category not found'
      });
    });

    it('should require admin role', async () => {
      req.user.role = 'staff';
      req.params.id = '1';
      req.body = { name: 'Test' };

      await categoryController.updateCategory(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Access denied. Admin role required.'
      });
    });
  });

  describe('deleteCategory', () => {
    it('should soft delete category successfully', async () => {
      req.params.id = '1';
      Category.delete.mockResolvedValue(true);

      await categoryController.deleteCategory(req, res, next);

      expect(Category.delete).toHaveBeenCalledWith(1, false);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Category deleted successfully'
      });
    });

    it('should hard delete category when specified', async () => {
      req.params.id = '1';
      req.query.hard = 'true';
      Category.delete.mockResolvedValue(true);

      await categoryController.deleteCategory(req, res, next);

      expect(Category.delete).toHaveBeenCalledWith(1, true);
    });

    it('should return 404 when category not found', async () => {
      req.params.id = '999';
      Category.delete.mockResolvedValue(false);

      await categoryController.deleteCategory(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Category not found'
      });
    });

    it('should require admin role', async () => {
      req.user.role = 'staff';
      req.params.id = '1';

      await categoryController.deleteCategory(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Access denied. Admin role required.'
      });
    });
  });

  describe('getCategoryWithProducts', () => {
    it('should return category with product count', async () => {
      req.params.id = '1';
      const mockCategory = { id: 1, name: 'Coffee' };
      const productCount = 5;
      
      Category.findById.mockResolvedValue(mockCategory);
      Category.getProductCount.mockResolvedValue(productCount);

      await categoryController.getCategoryWithProducts(req, res, next);

      expect(Category.findById).toHaveBeenCalledWith(1);
      expect(Category.getProductCount).toHaveBeenCalledWith(1);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: {
          ...mockCategory,
          product_count: productCount
        },
        message: 'Category with products retrieved successfully'
      });
    });

    it('should return 404 when category not found', async () => {
      req.params.id = '999';
      Category.findById.mockResolvedValue(null);

      await categoryController.getCategoryWithProducts(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Category not found'
      });
    });
  });

  describe('reorderCategories', () => {
    it('should reorder categories successfully', async () => {
      req.body = {
        categories: [
          { id: 1, sort_order: 1 },
          { id: 2, sort_order: 2 }
        ]
      };
      Category.reorder.mockResolvedValue();

      await categoryController.reorderCategories(req, res, next);

      expect(Category.reorder).toHaveBeenCalledWith(req.body.categories);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Categories reordered successfully'
      });
    });

    it('should validate reorder data', async () => {
      req.body = { categories: [] };
      const error = new Error('Order data is required');
      Category.reorder.mockRejectedValue(error);

      await categoryController.reorderCategories(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });

    it('should require admin role', async () => {
      req.user.role = 'staff';
      req.body = { categories: [{ id: 1, sort_order: 1 }] };

      await categoryController.reorderCategories(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Access denied. Admin role required.'
      });
    });
  });
});
