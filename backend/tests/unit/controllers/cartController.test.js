const cartController = require('../../../controllers/cartController');
const Cart = require('../../../models/Cart');

// Mock the Cart model
jest.mock('../../../models/Cart');

describe('Cart Controller Unit Tests', () => {
  let mockReq;
  let mockRes;
  let mockNext;

  beforeEach(() => {
    mockReq = {
      user: { id: 1, role: 'customer' },
      params: {},
      query: {},
      body: {}
    };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis()
    };
    mockNext = jest.fn();

    // Clear all mocks
    jest.clearAllMocks();
  });

  describe('addItem', () => {
    it('should add item to cart successfully', async () => {
      const mockCartItem = {
        id: 1,
        customerId: 1,
        productId: 1,
        quantity: 2,
        specialInstructions: 'Extra hot',
        variants: []
      };

      mockReq.body = {
        productId: 1,
        quantity: 2,
        specialInstructions: 'Extra hot',
        variants: []
      };

      Cart.addItem.mockResolvedValue(mockCartItem);

      await cartController.addItem(mockReq, mockRes, mockNext);

      expect(Cart.addItem).toHaveBeenCalledWith({
        customerId: 1,
        productId: 1,
        quantity: 2,
        specialInstructions: 'Extra hot',
        variants: []
      });
      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        message: 'Item added to cart successfully',
        data: mockCartItem
      });
    });

    it('should update existing item quantity', async () => {
      const mockCartItem = {
        id: 1,
        customerId: 1,
        productId: 1,
        quantity: 3, // Updated quantity
        specialInstructions: 'Extra hot',
        variants: []
      };

      mockReq.body = {
        productId: 1,
        quantity: 2
      };

      Cart.addItem.mockResolvedValue(mockCartItem);

      await cartController.addItem(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        message: 'Cart item updated successfully',
        data: mockCartItem
      });
    });

    it('should add item with variants', async () => {
      const mockCartItem = {
        id: 1,
        customerId: 1,
        productId: 1,
        quantity: 1,
        variants: [
          {
            variantId: 1,
            optionId: 1,
            variantName: 'Size',
            optionName: 'Large',
            additionalPrice: 20
          }
        ]
      };

      mockReq.body = {
        productId: 1,
        quantity: 1,
        variants: [
          {
            variantId: 1,
            optionId: 1
          }
        ]
      };

      Cart.addItem.mockResolvedValue(mockCartItem);

      await cartController.addItem(mockReq, mockRes, mockNext);

      expect(Cart.addItem).toHaveBeenCalledWith({
        customerId: 1,
        productId: 1,
        quantity: 1,
        variants: [
          {
            variantId: 1,
            optionId: 1
          }
        ]
      });
      expect(mockRes.status).toHaveBeenCalledWith(201);
    });

    it('should handle validation errors', async () => {
      mockReq.body = {
        productId: 1,
        quantity: 0 // Invalid quantity
      };

      Cart.addItem.mockRejectedValue(new Error('Invalid quantity'));

      await cartController.addItem(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should handle missing required fields', async () => {
      mockReq.body = {}; // Missing productId and quantity

      await cartController.addItem(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Product ID and quantity are required'
      });
    });

    it('should handle invalid product', async () => {
      mockReq.body = {
        productId: 99999,
        quantity: 1
      };

      Cart.addItem.mockRejectedValue(new Error('Product not found'));

      await cartController.addItem(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('getCart', () => {
    it('should get cart items successfully', async () => {
      const mockCartData = {
        items: [
          {
            id: 1,
            productId: 1,
            productName: 'Test Product',
            productPrice: 100,
            quantity: 2,
            specialInstructions: 'Extra hot',
            variants: []
          }
        ],
        summary: {
          totalItems: 2,
          subtotal: 200,
          taxAmount: 20,
          totalAmount: 220
        }
      };

      Cart.getItems.mockResolvedValue(mockCartData);

      await cartController.getCart(mockReq, mockRes, mockNext);

      expect(Cart.getItems).toHaveBeenCalledWith(1);
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        data: mockCartData
      });
    });

    it('should return empty cart', async () => {
      const mockEmptyCart = {
        items: [],
        summary: {
          totalItems: 0,
          subtotal: 0,
          taxAmount: 0,
          totalAmount: 0
        }
      };

      Cart.getItems.mockResolvedValue(mockEmptyCart);

      await cartController.getCart(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        data: mockEmptyCart
      });
    });

    it('should handle database errors', async () => {
      Cart.getItems.mockRejectedValue(new Error('Database error'));

      await cartController.getCart(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('updateItem', () => {
    it('should update cart item successfully', async () => {
      const mockUpdatedItem = {
        id: 1,
        customerId: 1,
        productId: 1,
        quantity: 3,
        specialInstructions: 'Updated instructions',
        variants: []
      };

      mockReq.params.id = '1';
      mockReq.body = {
        quantity: 3,
        specialInstructions: 'Updated instructions'
      };

      Cart.updateItem.mockResolvedValue(mockUpdatedItem);

      await cartController.updateItem(mockReq, mockRes, mockNext);

      expect(Cart.updateItem).toHaveBeenCalledWith(1, 1, {
        quantity: 3,
        specialInstructions: 'Updated instructions'
      });
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        message: 'Cart item updated successfully',
        data: mockUpdatedItem
      });
    });

    it('should update item with variants', async () => {
      const mockUpdatedItem = {
        id: 1,
        customerId: 1,
        productId: 1,
        quantity: 2,
        variants: [
          {
            variantId: 1,
            optionId: 2,
            variantName: 'Size',
            optionName: 'Medium',
            additionalPrice: 10
          }
        ]
      };

      mockReq.params.id = '1';
      mockReq.body = {
        quantity: 2,
        variants: [
          {
            variantId: 1,
            optionId: 2
          }
        ]
      };

      Cart.updateItem.mockResolvedValue(mockUpdatedItem);

      await cartController.updateItem(mockReq, mockRes, mockNext);

      expect(Cart.updateItem).toHaveBeenCalledWith(1, 1, {
        quantity: 2,
        variants: [
          {
            variantId: 1,
            optionId: 2
          }
        ]
      });
      expect(mockRes.status).toHaveBeenCalledWith(200);
    });

    it('should handle non-existent cart item', async () => {
      mockReq.params.id = '999';
      mockReq.body = { quantity: 1 };

      Cart.updateItem.mockRejectedValue(new Error('Cart item not found'));

      await cartController.updateItem(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should handle invalid quantity', async () => {
      mockReq.params.id = '1';
      mockReq.body = { quantity: 0 };

      Cart.updateItem.mockRejectedValue(new Error('Invalid quantity'));

      await cartController.updateItem(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should handle invalid item ID format', async () => {
      mockReq.params.id = 'invalid';
      mockReq.body = { quantity: 1 };

      await cartController.updateItem(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Invalid cart item ID'
      });
    });
  });

  describe('removeItem', () => {
    it('should remove cart item successfully', async () => {
      mockReq.params.id = '1';

      Cart.removeItem.mockResolvedValue(true);

      await cartController.removeItem(mockReq, mockRes, mockNext);

      expect(Cart.removeItem).toHaveBeenCalledWith(1, 1);
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        message: 'Item removed from cart successfully'
      });
    });

    it('should handle non-existent cart item', async () => {
      mockReq.params.id = '999';

      Cart.removeItem.mockRejectedValue(new Error('Cart item not found'));

      await cartController.removeItem(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should handle invalid item ID format', async () => {
      mockReq.params.id = 'invalid';

      await cartController.removeItem(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Invalid cart item ID'
      });
    });

    it('should handle unauthorized access', async () => {
      mockReq.params.id = '1';

      Cart.removeItem.mockRejectedValue(new Error('Access denied'));

      await cartController.removeItem(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('clearCart', () => {
    it('should clear cart successfully', async () => {
      Cart.clearCart.mockResolvedValue(true);

      await cartController.clearCart(mockReq, mockRes, mockNext);

      expect(Cart.clearCart).toHaveBeenCalledWith(1);
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        message: 'Cart cleared successfully'
      });
    });

    it('should handle empty cart', async () => {
      Cart.clearCart.mockResolvedValue(true);

      await cartController.clearCart(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        message: 'Cart cleared successfully'
      });
    });

    it('should handle database errors', async () => {
      Cart.clearCart.mockRejectedValue(new Error('Database error'));

      await cartController.clearCart(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('validateCart', () => {
    it('should validate cart successfully', async () => {
      const mockValidation = {
        isValid: true,
        errors: [],
        warnings: []
      };

      Cart.validateCart.mockResolvedValue(mockValidation);

      await cartController.validateCart(mockReq, mockRes, mockNext);

      expect(Cart.validateCart).toHaveBeenCalledWith(1);
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        data: mockValidation
      });
    });

    it('should return validation errors', async () => {
      const mockValidation = {
        isValid: false,
        errors: ['Product "Test Product" is no longer available'],
        warnings: ['Price of "Another Product" has changed from $100 to $120']
      };

      Cart.validateCart.mockResolvedValue(mockValidation);

      await cartController.validateCart(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        data: mockValidation
      });
    });

    it('should handle empty cart validation', async () => {
      const mockValidation = {
        isValid: false,
        errors: ['Cart is empty'],
        warnings: []
      };

      Cart.validateCart.mockResolvedValue(mockValidation);

      await cartController.validateCart(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        data: mockValidation
      });
    });

    it('should handle validation errors', async () => {
      Cart.validateCart.mockRejectedValue(new Error('Validation failed'));

      await cartController.validateCart(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('Error handling', () => {
    it('should handle missing user in request', async () => {
      mockReq.user = undefined;

      await cartController.getCart(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Authentication required'
      });
    });

    it('should handle invalid JSON in request body', async () => {
      mockReq.body = null;

      await cartController.addItem(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Product ID and quantity are required'
      });
    });

    it('should handle database connection errors', async () => {
      Cart.getItems.mockRejectedValue(new Error('Database connection failed'));

      await cartController.getCart(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should handle concurrent modification errors', async () => {
      mockReq.params.id = '1';
      mockReq.body = { quantity: 2 };

      Cart.updateItem.mockRejectedValue(new Error('Item was modified by another request'));

      await cartController.updateItem(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('Input validation', () => {
    it('should validate product ID is a number', async () => {
      mockReq.body = {
        productId: 'invalid',
        quantity: 1
      };

      await cartController.addItem(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Product ID must be a valid number'
      });
    });

    it('should validate quantity is a positive number', async () => {
      mockReq.body = {
        productId: 1,
        quantity: -1
      };

      await cartController.addItem(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Quantity must be a positive number'
      });
    });

    it('should validate quantity is not zero', async () => {
      mockReq.body = {
        productId: 1,
        quantity: 0
      };

      await cartController.addItem(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Quantity must be a positive number'
      });
    });

    it('should validate special instructions length', async () => {
      mockReq.body = {
        productId: 1,
        quantity: 1,
        specialInstructions: 'a'.repeat(501) // Too long
      };

      await cartController.addItem(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Special instructions must be 500 characters or less'
      });
    });

    it('should validate variants array format', async () => {
      mockReq.body = {
        productId: 1,
        quantity: 1,
        variants: 'invalid' // Should be array
      };

      await cartController.addItem(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Variants must be an array'
      });
    });

    it('should validate variant object structure', async () => {
      mockReq.body = {
        productId: 1,
        quantity: 1,
        variants: [
          {
            variantId: 'invalid', // Should be number
            optionId: 1
          }
        ]
      };

      await cartController.addItem(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Invalid variant format'
      });
    });
  });
});
