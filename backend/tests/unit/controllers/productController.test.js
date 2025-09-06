const productController = require('../../../controllers/productController');
const Product = require('../../../models/Product');
const { validationResult } = require('express-validator');

// Mock dependencies
jest.mock('../../../models/Product');
jest.mock('express-validator');

describe('Product Controller', () => {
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

  describe('getAllProducts', () => {
    it('should return all products successfully', async () => {
      const mockProducts = [
        { id: 1, name: 'Latte', price: 120.00, is_available: true },
        { id: 2, name: 'Cappuccino', price: 110.00, is_available: true }
      ];
      Product.findAll.mockResolvedValue(mockProducts);

      await productController.getAllProducts(req, res, next);

      expect(Product.findAll).toHaveBeenCalledWith({});
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: mockProducts,
        message: 'Products retrieved successfully'
      });
    });

    it('should filter products by category', async () => {
      req.query.category_id = '1';
      const mockProducts = [
        { id: 1, name: 'Latte', category_id: 1, is_available: true }
      ];
      Product.findAll.mockResolvedValue(mockProducts);

      await productController.getAllProducts(req, res, next);

      expect(Product.findAll).toHaveBeenCalledWith({
        category_id: 1
      });
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: mockProducts,
        message: 'Products retrieved successfully'
      });
    });

    it('should filter featured products', async () => {
      req.query.is_featured = 'true';
      const mockProducts = [
        { id: 1, name: 'Special Latte', is_featured: true, is_available: true }
      ];
      Product.findAll.mockResolvedValue(mockProducts);

      await productController.getAllProducts(req, res, next);

      expect(Product.findAll).toHaveBeenCalledWith({
        is_featured: true
      });
    });

    it('should handle search functionality', async () => {
      req.query.search = 'latte';
      const mockProducts = [
        { id: 1, name: 'Caffe Latte', description: 'Rich coffee with milk' }
      ];
      Product.findAll.mockResolvedValue(mockProducts);

      await productController.getAllProducts(req, res, next);

      expect(Product.findAll).toHaveBeenCalledWith({
        search: 'latte'
      });
    });

    it('should handle sorting', async () => {
      req.query.sort_by = 'price';
      req.query.sort_order = 'DESC';
      const mockProducts = [
        { id: 1, name: 'Premium Latte', price: 150.00 },
        { id: 2, name: 'Regular Latte', price: 120.00 }
      ];
      Product.findAll.mockResolvedValue(mockProducts);

      await productController.getAllProducts(req, res, next);

      expect(Product.findAll).toHaveBeenCalledWith({
        sort_by: 'price',
        sort_order: 'DESC'
      });
    });

    it('should handle database errors', async () => {
      const error = new Error('Database error');
      Product.findAll.mockRejectedValue(error);

      await productController.getAllProducts(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe('getProductById', () => {
    it('should return product by id successfully', async () => {
      req.params.id = '1';
      const mockProduct = {
        id: 1,
        name: 'Latte',
        price: 120.00,
        category_name: 'Coffee'
      };
      Product.findById.mockResolvedValue(mockProduct);

      await productController.getProductById(req, res, next);

      expect(Product.findById).toHaveBeenCalledWith(1);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: mockProduct,
        message: 'Product retrieved successfully'
      });
    });

    it('should return 404 when product not found', async () => {
      req.params.id = '999';
      Product.findById.mockResolvedValue(null);

      await productController.getProductById(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Product not found'
      });
    });

    it('should handle invalid id parameter', async () => {
      req.params.id = 'invalid';
      const error = new Error('Product ID must be a number');
      Product.findById.mockRejectedValue(error);

      await productController.getProductById(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe('createProduct', () => {
    it('should create product successfully', async () => {
      req.body = {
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
      const mockCreatedProduct = { id: 1, ...req.body, is_available: true };
      Product.create.mockResolvedValue(mockCreatedProduct);

      await productController.createProduct(req, res, next);

      expect(Product.create).toHaveBeenCalledWith(req.body);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: mockCreatedProduct,
        message: 'Product created successfully'
      });
    });

    it('should handle validation errors', async () => {
      validationResult.mockReturnValue({
        isEmpty: () => false,
        array: () => [
          { msg: 'Name is required', param: 'name' },
          { msg: 'Price must be a number', param: 'price' }
        ]
      });

      await productController.createProduct(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Validation failed',
        errors: [
          { msg: 'Name is required', param: 'name' },
          { msg: 'Price must be a number', param: 'price' }
        ]
      });
    });

    it('should require admin or staff role', async () => {
      req.user.role = 'customer';

      await productController.createProduct(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Access denied. Admin or staff role required.'
      });
    });

    it('should allow staff to create products', async () => {
      req.user.role = 'staff';
      req.body = {
        category_id: 1,
        name: 'Staff Latte',
        price: 120.00
      };
      const mockCreatedProduct = { id: 1, ...req.body, is_available: true };
      Product.create.mockResolvedValue(mockCreatedProduct);

      await productController.createProduct(req, res, next);

      expect(Product.create).toHaveBeenCalledWith(req.body);
      expect(res.status).toHaveBeenCalledWith(201);
    });
  });

  describe('updateProduct', () => {
    it('should update product successfully', async () => {
      req.params.id = '1';
      req.body = {
        name: 'Updated Latte',
        price: 130.00,
        description: 'Updated description'
      };
      const mockUpdatedProduct = { id: 1, ...req.body };
      Product.update.mockResolvedValue(mockUpdatedProduct);

      await productController.updateProduct(req, res, next);

      expect(Product.update).toHaveBeenCalledWith(1, req.body);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: mockUpdatedProduct,
        message: 'Product updated successfully'
      });
    });

    it('should return 404 when product not found', async () => {
      req.params.id = '999';
      req.body = { name: 'Test' };
      Product.update.mockResolvedValue(null);

      await productController.updateProduct(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Product not found'
      });
    });

    it('should require admin or staff role', async () => {
      req.user.role = 'customer';
      req.params.id = '1';
      req.body = { name: 'Test' };

      await productController.updateProduct(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Access denied. Admin or staff role required.'
      });
    });
  });

  describe('deleteProduct', () => {
    it('should soft delete product successfully', async () => {
      req.params.id = '1';
      Product.delete.mockResolvedValue(true);

      await productController.deleteProduct(req, res, next);

      expect(Product.delete).toHaveBeenCalledWith(1, false);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Product deleted successfully'
      });
    });

    it('should hard delete product when specified', async () => {
      req.params.id = '1';
      req.query.hard = 'true';
      Product.delete.mockResolvedValue(true);

      await productController.deleteProduct(req, res, next);

      expect(Product.delete).toHaveBeenCalledWith(1, true);
    });

    it('should return 404 when product not found', async () => {
      req.params.id = '999';
      Product.delete.mockResolvedValue(false);

      await productController.deleteProduct(req, res, next);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Product not found'
      });
    });

    it('should require admin role for deletion', async () => {
      req.user.role = 'staff';
      req.params.id = '1';

      await productController.deleteProduct(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Access denied. Admin role required.'
      });
    });
  });

  describe('getProductStatistics', () => {
    it('should return product statistics successfully', async () => {
      const mockStats = {
        total_products: 25,
        available_products: 20,
        featured_products: 5,
        avg_price: 125.50
      };
      Product.getStatistics.mockResolvedValue(mockStats);

      await productController.getProductStatistics(req, res, next);

      expect(Product.getStatistics).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: mockStats,
        message: 'Product statistics retrieved successfully'
      });
    });

    it('should require admin or staff role', async () => {
      req.user.role = 'customer';

      await productController.getProductStatistics(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Access denied. Admin or staff role required.'
      });
    });
  });

  describe('reorderProducts', () => {
    it('should reorder products successfully', async () => {
      req.body = {
        products: [
          { id: 1, sort_order: 1 },
          { id: 2, sort_order: 2 }
        ]
      };
      Product.reorder.mockResolvedValue();

      await productController.reorderProducts(req, res, next);

      expect(Product.reorder).toHaveBeenCalledWith(req.body.products);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        message: 'Products reordered successfully'
      });
    });

    it('should validate reorder data', async () => {
      req.body = { products: [] };
      const error = new Error('Order data is required');
      Product.reorder.mockRejectedValue(error);

      await productController.reorderProducts(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });

    it('should require admin or staff role', async () => {
      req.user.role = 'customer';
      req.body = { products: [{ id: 1, sort_order: 1 }] };

      await productController.reorderProducts(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: 'Access denied. Admin or staff role required.'
      });
    });
  });

  describe('getProductsByCategory', () => {
    it('should return products by category successfully', async () => {
      req.params.categoryId = '1';
      const mockProducts = [
        { id: 1, name: 'Latte', category_id: 1 },
        { id: 2, name: 'Cappuccino', category_id: 1 }
      ];
      Product.findByCategory.mockResolvedValue(mockProducts);

      await productController.getProductsByCategory(req, res, next);

      expect(Product.findByCategory).toHaveBeenCalledWith(1);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: mockProducts,
        message: 'Products retrieved successfully'
      });
    });

    it('should handle invalid category id', async () => {
      req.params.categoryId = 'invalid';
      const error = new Error('Category ID must be a number');
      Product.findByCategory.mockRejectedValue(error);

      await productController.getProductsByCategory(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });
});
