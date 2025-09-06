const orderController = require('../../../controllers/orderController');
const Order = require('../../../models/Order');
const OrderItem = require('../../../models/OrderItem');
const Cart = require('../../../models/Cart');

// Mock the models
jest.mock('../../../models/Order');
jest.mock('../../../models/OrderItem');
jest.mock('../../../models/Cart');

describe('Order Controller Unit Tests', () => {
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

  describe('createOrder', () => {
    it('should create order successfully', async () => {
      const mockOrder = {
        id: 1,
        orderNumber: 'ORD20250823001',
        customerId: 1,
        totalAmount: 220,
        status: 'pending'
      };

      mockReq.body = {
        items: [
          {
            productId: 1,
            quantity: 2,
            specialInstructions: 'Extra hot'
          }
        ],
        orderType: 'dine_in',
        tableNumber: 'T01',
        customerName: 'Test Customer',
        customerPhone: '081-234-5678',
        paymentMethod: 'cash'
      };

      Order.create.mockResolvedValue(mockOrder);

      await orderController.createOrder(mockReq, mockRes, mockNext);

      expect(Order.create).toHaveBeenCalledWith({
        customerId: 1,
        items: mockReq.body.items,
        orderType: 'dine_in',
        tableNumber: 'T01',
        customerName: 'Test Customer',
        customerPhone: '081-234-5678',
        paymentMethod: 'cash'
      });
      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        message: 'Order created successfully',
        data: mockOrder
      });
    });

    it('should create order from cart', async () => {
      const mockOrderItems = [
        { productId: 1, quantity: 2, unitPrice: 100 }
      ];
      const mockOrder = {
        id: 1,
        orderNumber: 'ORD20250823001',
        customerId: 1,
        totalAmount: 220,
        status: 'pending'
      };

      mockReq.body = {
        fromCart: true,
        orderType: 'takeaway',
        customerName: 'Test Customer',
        paymentMethod: 'card'
      };

      Cart.convertToOrderItems.mockResolvedValue(mockOrderItems);
      Order.create.mockResolvedValue(mockOrder);
      Cart.clearCart.mockResolvedValue(true);

      await orderController.createOrder(mockReq, mockRes, mockNext);

      expect(Cart.convertToOrderItems).toHaveBeenCalledWith(1);
      expect(Order.create).toHaveBeenCalledWith({
        customerId: 1,
        items: mockOrderItems,
        orderType: 'takeaway',
        customerName: 'Test Customer',
        paymentMethod: 'card'
      });
      expect(Cart.clearCart).toHaveBeenCalledWith(1);
      expect(mockRes.status).toHaveBeenCalledWith(201);
    });

    it('should handle validation errors', async () => {
      mockReq.body = {
        items: [],
        orderType: 'invalid_type'
      };

      Order.create.mockRejectedValue(new Error('Validation failed'));

      await orderController.createOrder(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should handle empty cart error', async () => {
      mockReq.body = {
        fromCart: true,
        orderType: 'dine_in'
      };

      Cart.convertToOrderItems.mockResolvedValue([]);

      await orderController.createOrder(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Cart is empty'
      });
    });
  });

  describe('getAllOrders', () => {
    it('should get all orders for staff/admin', async () => {
      const mockResult = {
        orders: [
          { id: 1, orderNumber: 'ORD001', customerId: 1 },
          { id: 2, orderNumber: 'ORD002', customerId: 2 }
        ],
        pagination: { page: 1, limit: 20, total: 2 }
      };

      mockReq.user.role = 'staff';
      mockReq.query = { page: '1', limit: '20' };

      Order.findAll.mockResolvedValue(mockResult);

      await orderController.getAllOrders(mockReq, mockRes, mockNext);

      expect(Order.findAll).toHaveBeenCalledWith({
        page: 1,
        limit: 20
      });
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        data: mockResult.orders,
        pagination: mockResult.pagination
      });
    });

    it('should deny access for customers', async () => {
      mockReq.user.role = 'customer';

      await orderController.getAllOrders(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Access denied. Staff or admin role required.'
      });
    });

    it('should handle database errors', async () => {
      mockReq.user.role = 'staff';
      Order.findAll.mockRejectedValue(new Error('Database error'));

      await orderController.getAllOrders(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('getMyOrders', () => {
    it('should get customer own orders', async () => {
      const mockResult = {
        orders: [
          { id: 1, orderNumber: 'ORD001', customerId: 1 }
        ],
        pagination: { page: 1, limit: 20, total: 1 }
      };

      mockReq.query = { page: '1', limit: '20' };

      Order.findByCustomerId.mockResolvedValue(mockResult);

      await orderController.getMyOrders(mockReq, mockRes, mockNext);

      expect(Order.findByCustomerId).toHaveBeenCalledWith(1, {
        page: 1,
        limit: 20
      });
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        data: mockResult.orders,
        pagination: mockResult.pagination
      });
    });

    it('should handle filters correctly', async () => {
      mockReq.query = {
        status: 'pending',
        orderType: 'dine_in',
        dateFrom: '2025-08-01',
        dateTo: '2025-08-31'
      };

      Order.findByCustomerId.mockResolvedValue({
        orders: [],
        pagination: { page: 1, limit: 20, total: 0 }
      });

      await orderController.getMyOrders(mockReq, mockRes, mockNext);

      expect(Order.findByCustomerId).toHaveBeenCalledWith(1, {
        status: 'pending',
        orderType: 'dine_in',
        dateFrom: '2025-08-01',
        dateTo: '2025-08-31',
        page: 1,
        limit: 20
      });
    });
  });

  describe('getOrderById', () => {
    it('should get order by ID for staff/admin', async () => {
      const mockOrder = {
        id: 1,
        orderNumber: 'ORD001',
        customerId: 2,
        status: 'pending'
      };

      mockReq.user.role = 'staff';
      mockReq.params.id = '1';

      Order.findById.mockResolvedValue(mockOrder);

      await orderController.getOrderById(mockReq, mockRes, mockNext);

      expect(Order.findById).toHaveBeenCalledWith(1);
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        data: mockOrder
      });
    });

    it('should deny access to other customer orders', async () => {
      const mockOrder = {
        id: 1,
        orderNumber: 'ORD001',
        customerId: 2, // Different customer
        status: 'pending'
      };

      mockReq.user.role = 'customer';
      mockReq.user.id = 1; // Current user ID
      mockReq.params.id = '1';

      Order.findById.mockResolvedValue(mockOrder);

      await orderController.getOrderById(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Access denied. You can only view your own orders.'
      });
    });

    it('should return 404 for non-existent order', async () => {
      mockReq.params.id = '999';
      Order.findById.mockResolvedValue(null);

      await orderController.getOrderById(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Order not found'
      });
    });
  });

  describe('getMyOrderById', () => {
    it('should get customer own order by ID', async () => {
      const mockOrder = {
        id: 1,
        orderNumber: 'ORD001',
        customerId: 1,
        status: 'pending'
      };

      mockReq.params.id = '1';
      Order.findById.mockResolvedValue(mockOrder);

      await orderController.getMyOrderById(mockReq, mockRes, mockNext);

      expect(Order.findById).toHaveBeenCalledWith(1);
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        data: mockOrder
      });
    });

    it('should deny access to other customer orders', async () => {
      const mockOrder = {
        id: 1,
        orderNumber: 'ORD001',
        customerId: 2, // Different customer
        status: 'pending'
      };

      mockReq.params.id = '1';
      Order.findById.mockResolvedValue(mockOrder);

      await orderController.getMyOrderById(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Access denied. You can only view your own orders.'
      });
    });
  });

  describe('updateOrderStatus', () => {
    it('should update order status for staff/admin', async () => {
      const mockOrder = {
        id: 1,
        orderNumber: 'ORD001',
        status: 'confirmed'
      };

      mockReq.user.role = 'staff';
      mockReq.params.id = '1';
      mockReq.body = {
        status: 'confirmed',
        notes: 'Order confirmed by staff'
      };

      Order.updateStatus.mockResolvedValue(mockOrder);

      await orderController.updateOrderStatus(mockReq, mockRes, mockNext);

      expect(Order.updateStatus).toHaveBeenCalledWith(1, 'confirmed', 1, 'Order confirmed by staff');
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        message: 'Order status updated successfully',
        data: mockOrder
      });
    });

    it('should deny access for customers', async () => {
      mockReq.user.role = 'customer';
      mockReq.params.id = '1';
      mockReq.body = { status: 'confirmed' };

      await orderController.updateOrderStatus(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Access denied. Staff or admin role required.'
      });
    });

    it('should handle invalid status', async () => {
      mockReq.user.role = 'staff';
      mockReq.params.id = '1';
      mockReq.body = { status: 'invalid_status' };

      Order.updateStatus.mockRejectedValue(new Error('Invalid status'));

      await orderController.updateOrderStatus(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('updatePaymentStatus', () => {
    it('should update payment status for staff/admin', async () => {
      const mockOrder = {
        id: 1,
        orderNumber: 'ORD001',
        paymentStatus: 'paid',
        paymentMethod: 'card'
      };

      mockReq.user.role = 'staff';
      mockReq.params.id = '1';
      mockReq.body = {
        paymentStatus: 'paid',
        paymentMethod: 'card'
      };

      Order.updatePaymentStatus.mockResolvedValue(mockOrder);

      await orderController.updatePaymentStatus(mockReq, mockRes, mockNext);

      expect(Order.updatePaymentStatus).toHaveBeenCalledWith(1, 'paid', 'card');
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        message: 'Payment status updated successfully',
        data: mockOrder
      });
    });

    it('should deny access for customers', async () => {
      mockReq.user.role = 'customer';

      await orderController.updatePaymentStatus(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
    });
  });

  describe('cancelOrder', () => {
    it('should cancel order for staff/admin', async () => {
      const mockOrder = {
        id: 1,
        orderNumber: 'ORD001',
        status: 'cancelled'
      };

      mockReq.user.role = 'staff';
      mockReq.params.id = '1';
      mockReq.body = { reason: 'Customer request' };

      Order.cancel.mockResolvedValue(mockOrder);

      await orderController.cancelOrder(mockReq, mockRes, mockNext);

      expect(Order.cancel).toHaveBeenCalledWith(1, 1, 'Customer request');
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        message: 'Order cancelled successfully',
        data: mockOrder
      });
    });

    it('should allow customer to cancel own pending order', async () => {
      const mockOrder = {
        id: 1,
        orderNumber: 'ORD001',
        customerId: 1,
        status: 'pending'
      };

      mockReq.user.role = 'customer';
      mockReq.params.id = '1';
      mockReq.body = { reason: 'Changed mind' };

      Order.findById.mockResolvedValue(mockOrder);
      Order.cancel.mockResolvedValue({ ...mockOrder, status: 'cancelled' });

      await orderController.cancelOrder(mockReq, mockRes, mockNext);

      expect(Order.cancel).toHaveBeenCalledWith(1, 1, 'Changed mind');
      expect(mockRes.status).toHaveBeenCalledWith(200);
    });

    it('should deny customer cancelling other customer orders', async () => {
      const mockOrder = {
        id: 1,
        orderNumber: 'ORD001',
        customerId: 2, // Different customer
        status: 'pending'
      };

      mockReq.user.role = 'customer';
      mockReq.params.id = '1';
      mockReq.body = { reason: 'Test' };

      Order.findById.mockResolvedValue(mockOrder);

      await orderController.cancelOrder(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Access denied. You can only cancel your own orders.'
      });
    });

    it('should deny customer cancelling non-pending orders', async () => {
      const mockOrder = {
        id: 1,
        orderNumber: 'ORD001',
        customerId: 1,
        status: 'completed'
      };

      mockReq.user.role = 'customer';
      mockReq.params.id = '1';
      mockReq.body = { reason: 'Test' };

      Order.findById.mockResolvedValue(mockOrder);

      await orderController.cancelOrder(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Only pending orders can be cancelled by customers.'
      });
    });
  });

  describe('getOrderStatistics', () => {
    it('should get statistics for staff/admin', async () => {
      const mockStats = {
        totalOrders: 100,
        completedOrders: 80,
        pendingOrders: 15,
        preparingOrders: 3,
        readyOrders: 2,
        cancelledOrders: 5,
        totalRevenue: 25000,
        averageOrderValue: 250
      };

      mockReq.user.role = 'staff';
      mockReq.query = {
        dateFrom: '2025-08-01',
        dateTo: '2025-08-31'
      };

      Order.getStatistics.mockResolvedValue(mockStats);

      await orderController.getOrderStatistics(mockReq, mockRes, mockNext);

      expect(Order.getStatistics).toHaveBeenCalledWith({
        dateFrom: '2025-08-01',
        dateTo: '2025-08-31'
      });
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        data: mockStats
      });
    });

    it('should deny access for customers', async () => {
      mockReq.user.role = 'customer';

      await orderController.getOrderStatistics(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Access denied. Staff or admin role required.'
      });
    });
  });

  describe('getOrderItems', () => {
    it('should get order items for staff/admin', async () => {
      const mockItems = [
        {
          id: 1,
          productName: 'Test Product',
          quantity: 2,
          unitPrice: 100
        }
      ];

      mockReq.user.role = 'staff';
      mockReq.params.id = '1';

      OrderItem.findByOrderId.mockResolvedValue(mockItems);

      await orderController.getOrderItems(mockReq, mockRes, mockNext);

      expect(OrderItem.findByOrderId).toHaveBeenCalledWith(1);
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        data: mockItems
      });
    });

    it('should get order items for customer own order', async () => {
      const mockOrder = {
        id: 1,
        customerId: 1,
        status: 'pending'
      };
      const mockItems = [
        {
          id: 1,
          productName: 'Test Product',
          quantity: 2,
          unitPrice: 100
        }
      ];

      mockReq.user.role = 'customer';
      mockReq.params.id = '1';

      Order.findById.mockResolvedValue(mockOrder);
      OrderItem.findByOrderId.mockResolvedValue(mockItems);

      await orderController.getOrderItems(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        data: mockItems
      });
    });

    it('should deny access to other customer order items', async () => {
      const mockOrder = {
        id: 1,
        customerId: 2, // Different customer
        status: 'pending'
      };

      mockReq.user.role = 'customer';
      mockReq.params.id = '1';

      Order.findById.mockResolvedValue(mockOrder);

      await orderController.getOrderItems(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Access denied. You can only view your own order items.'
      });
    });
  });

  describe('Error handling', () => {
    it('should handle invalid order ID format', async () => {
      mockReq.params.id = 'invalid';
      Order.findById.mockResolvedValue(null);

      await orderController.getOrderById(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Order not found'
      });
    });

    it('should handle missing required fields', async () => {
      mockReq.body = {}; // Empty body

      await orderController.createOrder(mockReq, mockRes, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        message: 'Missing required fields'
      });
    });

    it('should handle database connection errors', async () => {
      mockReq.user.role = 'staff';
      Order.findAll.mockRejectedValue(new Error('Database connection failed'));

      await orderController.getAllOrders(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });
  });
});
