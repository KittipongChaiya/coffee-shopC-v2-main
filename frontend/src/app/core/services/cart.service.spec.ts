import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { CartService, CartItem, CartSummary } from './cart.service';
import { environment } from '../../../environments/environment';

describe('CartService', () => {
  let service: CartService;
  let httpMock: HttpTestingController;
  const apiUrl = `${environment.apiUrl}/cart`;

  const mockCartItem: CartItem = {
    id: 1,
    productId: 1,
    productName: 'Test Product',
    productImage: '/images/test.jpg',
    productPrice: 100,
    categoryName: 'Test Category',
    quantity: 2,
    specialInstructions: 'Extra hot',
    variants: [
      {
        id: 1,
        variantName: 'Size',
        optionName: 'Large',
        additionalPrice: 20
      }
    ],
    createdAt: '2025-08-23T02:00:00Z'
  };

  const mockCartSummary: CartSummary = {
    totalItems: 2,
    subtotal: 240,
    taxAmount: 24,
    totalAmount: 264
  };

  const mockCartData = {
    items: [mockCartItem],
    summary: mockCartSummary
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [CartService]
    });
    service = TestBed.inject(CartService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getCart', () => {
    it('should fetch cart items and summary', () => {
      const mockResponse = {
        success: true,
        data: mockCartData
      };

      service.getCart().subscribe(response => {
        expect(response).toEqual(mockResponse);
        expect(response.data.items.length).toBe(1);
        expect(response.data.summary).toEqual(mockCartSummary);
      });

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should update cart items subject on successful response', () => {
      const mockResponse = {
        success: true,
        data: mockCartData
      };

      service.cartItems$.subscribe(items => {
        if (items.length > 0) {
          expect(items).toEqual([mockCartItem]);
        }
      });

      service.getCart().subscribe();

      const req = httpMock.expectOne(apiUrl);
      req.flush(mockResponse);
    });

    it('should update cart summary subject on successful response', () => {
      const mockResponse = {
        success: true,
        data: mockCartData
      };

      service.cartSummary$.subscribe(summary => {
        if (summary && summary.totalItems > 0) {
          expect(summary).toEqual(mockCartSummary);
        }
      });

      service.getCart().subscribe();

      const req = httpMock.expectOne(apiUrl);
      req.flush(mockResponse);
    });

    it('should handle empty cart', () => {
      const mockEmptyCart = {
        items: [],
        summary: {
          totalItems: 0,
          subtotal: 0,
          taxAmount: 0,
          totalAmount: 0
        }
      };

      const mockResponse = {
        success: true,
        data: mockEmptyCart
      };

      service.getCart().subscribe(response => {
        expect(response.data.items).toEqual([]);
        expect(response.data.summary.totalItems).toBe(0);
      });

      const req = httpMock.expectOne(apiUrl);
      req.flush(mockResponse);
    });
  });

  describe('addItem', () => {
    it('should add item to cart', () => {
      const itemData = {
        productId: 1,
        quantity: 2,
        specialInstructions: 'Extra hot',
        variants: [
          {
            variantId: 1,
            optionId: 1
          }
        ]
      };

      const mockResponse = {
        success: true,
        data: mockCartItem
      };

      service.addItem(itemData).subscribe(response => {
        expect(response).toEqual(mockResponse);
        expect(response.data).toEqual(mockCartItem);
      });

      const req = httpMock.expectOne(`${apiUrl}/items`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(itemData);
      req.flush(mockResponse);
    });

    it('should refresh cart after adding item', () => {
      const itemData = {
        productId: 1,
        quantity: 1
      };

      const mockAddResponse = {
        success: true,
        data: mockCartItem
      };

      const mockCartResponse = {
        success: true,
        data: mockCartData
      };

      service.addItem(itemData).subscribe();

      // First request: add item
      const addReq = httpMock.expectOne(`${apiUrl}/items`);
      expect(addReq.request.method).toBe('POST');
      addReq.flush(mockAddResponse);

      // Second request: refresh cart
      const cartReq = httpMock.expectOne(apiUrl);
      expect(cartReq.request.method).toBe('GET');
      cartReq.flush(mockCartResponse);
    });
  });

  describe('updateItem', () => {
    it('should update cart item', () => {
      const itemId = 1;
      const updateData = {
        quantity: 3,
        specialInstructions: 'Updated instructions',
        variants: []
      };

      const updatedItem = {
        ...mockCartItem,
        quantity: 3,
        specialInstructions: 'Updated instructions'
      };

      const mockResponse = {
        success: true,
        data: updatedItem
      };

      service.updateItem(itemId, updateData).subscribe(response => {
        expect(response).toEqual(mockResponse);
        expect(response.data.quantity).toBe(3);
        expect(response.data.specialInstructions).toBe('Updated instructions');
      });

      const req = httpMock.expectOne(`${apiUrl}/items/${itemId}`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual(updateData);
      req.flush(mockResponse);
    });

    it('should refresh cart after updating item', () => {
      const itemId = 1;
      const updateData = { quantity: 3 };

      const mockUpdateResponse = {
        success: true,
        data: { ...mockCartItem, quantity: 3 }
      };

      const mockCartResponse = {
        success: true,
        data: mockCartData
      };

      service.updateItem(itemId, updateData).subscribe();

      // First request: update item
      const updateReq = httpMock.expectOne(`${apiUrl}/items/${itemId}`);
      expect(updateReq.request.method).toBe('PUT');
      updateReq.flush(mockUpdateResponse);

      // Second request: refresh cart
      const cartReq = httpMock.expectOne(apiUrl);
      expect(cartReq.request.method).toBe('GET');
      cartReq.flush(mockCartResponse);
    });
  });

  describe('removeItem', () => {
    it('should remove item from cart', () => {
      const itemId = 1;

      const mockResponse = {
        success: true,
        message: 'Item removed from cart successfully'
      };

      service.removeItem(itemId).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${apiUrl}/items/${itemId}`);
      expect(req.request.method).toBe('DELETE');
      req.flush(mockResponse);
    });

    it('should refresh cart after removing item', () => {
      const itemId = 1;

      const mockRemoveResponse = {
        success: true,
        message: 'Item removed from cart successfully'
      };

      const mockCartResponse = {
        success: true,
        data: { items: [], summary: { totalItems: 0, subtotal: 0, taxAmount: 0, totalAmount: 0 } }
      };

      service.removeItem(itemId).subscribe();

      // First request: remove item
      const removeReq = httpMock.expectOne(`${apiUrl}/items/${itemId}`);
      expect(removeReq.request.method).toBe('DELETE');
      removeReq.flush(mockRemoveResponse);

      // Second request: refresh cart
      const cartReq = httpMock.expectOne(apiUrl);
      expect(cartReq.request.method).toBe('GET');
      cartReq.flush(mockCartResponse);
    });
  });

  describe('clearCart', () => {
    it('should clear all cart items', () => {
      const mockResponse = {
        success: true,
        message: 'Cart cleared successfully'
      };

      service.clearCart().subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('DELETE');
      req.flush(mockResponse);
    });

    it('should refresh cart after clearing', () => {
      const mockClearResponse = {
        success: true,
        message: 'Cart cleared successfully'
      };

      const mockEmptyCartResponse = {
        success: true,
        data: { items: [], summary: { totalItems: 0, subtotal: 0, taxAmount: 0, totalAmount: 0 } }
      };

      service.clearCart().subscribe();

      // First request: clear cart
      const clearReq = httpMock.expectOne(apiUrl);
      expect(clearReq.request.method).toBe('DELETE');
      clearReq.flush(mockClearResponse);

      // Second request: refresh cart
      const cartReq = httpMock.expectOne(apiUrl);
      expect(cartReq.request.method).toBe('GET');
      cartReq.flush(mockEmptyCartResponse);
    });
  });

  describe('validateCart', () => {
    it('should validate cart successfully', () => {
      const mockValidation = {
        isValid: true,
        errors: [],
        warnings: []
      };

      const mockResponse = {
        success: true,
        data: mockValidation
      };

      service.validateCart().subscribe(response => {
        expect(response).toEqual(mockResponse);
        expect(response.data.isValid).toBe(true);
        expect(response.data.errors.length).toBe(0);
      });

      const req = httpMock.expectOne(`${apiUrl}/validate`);
      expect(req.request.method).toBe('POST');
      req.flush(mockResponse);
    });

    it('should return validation errors', () => {
      const mockValidation = {
        isValid: false,
        errors: ['Product "Test Product" is no longer available'],
        warnings: ['Price of "Another Product" has changed']
      };

      const mockResponse = {
        success: true,
        data: mockValidation
      };

      service.validateCart().subscribe(response => {
        expect(response.data.isValid).toBe(false);
        expect(response.data.errors.length).toBe(1);
        expect(response.data.warnings.length).toBe(1);
      });

      const req = httpMock.expectOne(`${apiUrl}/validate`);
      req.flush(mockResponse);
    });
  });

  describe('State management', () => {
    it('should refresh cart', () => {
      const mockResponse = {
        success: true,
        data: mockCartData
      };

      service.refreshCart();

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should clear cart state', () => {
      service.clearCartState();

      service.cartItems$.subscribe(items => {
        expect(items).toEqual([]);
      });

      service.cartSummary$.subscribe(summary => {
        expect(summary).toBeNull();
      });
    });

    it('should get cart item count', () => {
      service.cartSummary$.subscribe(summary => {
        if (summary) {
          const count = service.getCartItemCount();
          expect(count).toBe(summary.totalItems);
        }
      });

      // Simulate cart data
      service['cartSummarySubject'].next(mockCartSummary);
    });

    it('should get cart total', () => {
      service.cartSummary$.subscribe(summary => {
        if (summary) {
          const total = service.getCartTotal();
          expect(total).toBe(summary.totalAmount);
        }
      });

      // Simulate cart data
      service['cartSummarySubject'].next(mockCartSummary);
    });

    it('should check if cart is empty', () => {
      // Empty cart
      service['cartSummarySubject'].next({
        totalItems: 0,
        subtotal: 0,
        taxAmount: 0,
        totalAmount: 0
      });

      expect(service.isCartEmpty()).toBe(true);

      // Non-empty cart
      service['cartSummarySubject'].next(mockCartSummary);
      expect(service.isCartEmpty()).toBe(false);
    });
  });

  describe('Helper methods', () => {
    it('should calculate item total without variants', () => {
      const item = {
        ...mockCartItem,
        variants: []
      };

      const total = service.calculateItemTotal(item);
      expect(total).toBe(200); // 100 * 2
    });

    it('should calculate item total with variants', () => {
      const total = service.calculateItemTotal(mockCartItem);
      expect(total).toBe(240); // (100 + 20) * 2
    });

    it('should calculate item total with multiple variants', () => {
      const item = {
        ...mockCartItem,
        variants: [
          {
            id: 1,
            variantName: 'Size',
            optionName: 'Large',
            additionalPrice: 20
          },
          {
            id: 2,
            variantName: 'Extra',
            optionName: 'Extra Shot',
            additionalPrice: 15
          }
        ]
      };

      const total = service.calculateItemTotal(item);
      expect(total).toBe(270); // (100 + 20 + 15) * 2
    });

    it('should format currency', () => {
      const amount = 250.50;
      const formatted = service.formatCurrency(amount);
      expect(formatted).toContain('250');
    });

    it('should validate item data', () => {
      const validItem = {
        productId: 1,
        quantity: 2
      };

      const invalidItem = {
        productId: 0,
        quantity: -1
      };

      expect(service.validateItemData(validItem)).toBe(true);
      expect(service.validateItemData(invalidItem)).toBe(false);
    });

    it('should validate quantity', () => {
      expect(service.validateQuantity(1)).toBe(true);
      expect(service.validateQuantity(10)).toBe(true);
      expect(service.validateQuantity(0)).toBe(false);
      expect(service.validateQuantity(-1)).toBe(false);
      expect(service.validateQuantity(101)).toBe(false); // Assuming max quantity is 100
    });

    it('should validate special instructions', () => {
      expect(service.validateSpecialInstructions('')).toBe(true);
      expect(service.validateSpecialInstructions('Valid instructions')).toBe(true);
      expect(service.validateSpecialInstructions('a'.repeat(500))).toBe(true);
      expect(service.validateSpecialInstructions('a'.repeat(501))).toBe(false); // Too long
    });
  });

  describe('Error handling', () => {
    it('should handle HTTP errors', () => {
      service.getCart().subscribe({
        next: () => fail('Should have failed'),
        error: (error) => {
          expect(error.status).toBe(500);
        }
      });

      const req = httpMock.expectOne(apiUrl);
      req.flush('Server Error', { status: 500, statusText: 'Internal Server Error' });
    });

    it('should handle network errors', () => {
      service.addItem({ productId: 1, quantity: 1 }).subscribe({
        next: () => fail('Should have failed'),
        error: (error) => {
          expect(error).toBeTruthy();
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/items`);
      req.error(new ErrorEvent('Network error'));
    });

    it('should handle validation errors', () => {
      const invalidItem = {
        productId: 0,
        quantity: -1
      };

      service.addItem(invalidItem).subscribe({
        next: () => fail('Should have failed'),
        error: (error) => {
          expect(error.status).toBe(400);
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/items`);
      req.flush('Validation Error', { status: 400, statusText: 'Bad Request' });
    });
  });

  describe('Loading state', () => {
    it('should update loading state during API calls', () => {
      let loadingStates: boolean[] = [];

      service.loading$.subscribe(loading => {
        loadingStates.push(loading);
      });

      service.getCart().subscribe();

      const req = httpMock.expectOne(apiUrl);
      req.flush({ success: true, data: mockCartData });

      // Should have at least one true (loading) and one false (completed) state
      expect(loadingStates).toContain(true);
      expect(loadingStates).toContain(false);
    });
  });

  describe('Cart operations with variants', () => {
    it('should add item with complex variants', () => {
      const itemData = {
        productId: 1,
        quantity: 1,
        variants: [
          {
            variantId: 1,
            optionId: 1
          },
          {
            variantId: 2,
            optionId: 3
          }
        ]
      };

      const mockResponse = {
        success: true,
        data: {
          ...mockCartItem,
          variants: [
            {
              id: 1,
              variantName: 'Size',
              optionName: 'Large',
              additionalPrice: 20
            },
            {
              id: 2,
              variantName: 'Milk',
              optionName: 'Oat Milk',
              additionalPrice: 15
            }
          ]
        }
      };

      service.addItem(itemData).subscribe(response => {
        expect(response.data.variants?.length).toBe(2);
        expect(response.data.variants?.[0].variantName).toBe('Size');
        expect(response.data.variants?.[1].variantName).toBe('Milk');
      });

      const req = httpMock.expectOne(`${apiUrl}/items`);
      expect(req.request.body.variants).toEqual(itemData.variants);
      req.flush(mockResponse);
    });

    it('should update item variants', () => {
      const itemId = 1;
      const updateData = {
        quantity: 2,
        variants: [
          {
            variantId: 1,
            optionId: 2 // Changed option
          }
        ]
      };

      const mockResponse = {
        success: true,
        data: {
          ...mockCartItem,
          variants: [
            {
              id: 1,
              variantName: 'Size',
              optionName: 'Medium', // Updated option
              additionalPrice: 10
            }
          ]
        }
      };

      service.updateItem(itemId, updateData).subscribe(response => {
        expect(response.data.variants?.[0].optionName).toBe('Medium');
        expect(response.data.variants?.[0].additionalPrice).toBe(10);
      });

      const req = httpMock.expectOne(`${apiUrl}/items/${itemId}`);
      expect(req.request.body.variants).toEqual(updateData.variants);
      req.flush(mockResponse);
    });
  });
});
