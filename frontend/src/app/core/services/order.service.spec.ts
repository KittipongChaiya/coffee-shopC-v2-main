import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { OrderService, Order, OrderFilters, OrderStatistics } from './order.service';
import { environment } from '../../../environments/environment';

describe('OrderService', () => {
  let service: OrderService;
  let httpMock: HttpTestingController;
  const apiUrl = `${environment.apiUrl}/orders`;

  const mockOrder: Order = {
    id: 1,
    orderNumber: 'ORD20250823001',
    customerId: 1,
    totalAmount: 250,
    subtotal: 227.27,
    taxAmount: 22.73,
    discountAmount: 0,
    status: 'pending',
    orderType: 'dine_in',
    paymentStatus: 'pending',
    paymentMethod: 'cash',
    tableNumber: 'T01',
    customerName: 'Test Customer',
    customerPhone: '081-234-5678',
    deliveryAddress: '',
    specialInstructions: 'No sugar',
    estimatedReadyTime: '',
    completedAt: '',
    createdAt: '2025-08-23T02:00:00Z',
    updatedAt: '2025-08-23T02:00:00Z'
  };

  const mockStatistics: OrderStatistics = {
    totalOrders: 10,
    completedOrders: 6,
    pendingOrders: 2,
    preparingOrders: 1,
    readyOrders: 1,
    cancelledOrders: 0,
    totalRevenue: 2500,
    averageOrderValue: 250
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [OrderService]
    });
    service = TestBed.inject(OrderService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getAllOrders', () => {
    it('should fetch all orders with filters', () => {
      const filters: OrderFilters = {
        status: 'pending',
        orderType: 'dine_in',
        page: 1,
        limit: 20
      };

      const mockResponse = {
        success: true,
        data: [mockOrder],
        pagination: { page: 1, limit: 20, total: 1 }
      };

      service.getAllOrders(filters).subscribe(response => {
        expect(response).toEqual(mockResponse);
        expect(response.data.length).toBe(1);
        expect(response.data[0]).toEqual(mockOrder);
      });

      const req = httpMock.expectOne(request => {
        return request.url === apiUrl && 
               request.params.get('status') === 'pending' &&
               request.params.get('orderType') === 'dine_in' &&
               request.params.get('page') === '1' &&
               request.params.get('limit') === '20';
      });
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should fetch all orders without filters', () => {
      const mockResponse = {
        success: true,
        data: [mockOrder],
        pagination: { page: 1, limit: 20, total: 1 }
      };

      service.getAllOrders().subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should update orders subject on successful response', () => {
      const mockResponse = {
        success: true,
        data: [mockOrder],
        pagination: { page: 1, limit: 20, total: 1 }
      };

      service.orders$.subscribe(orders => {
        if (orders.length > 0) {
          expect(orders).toEqual([mockOrder]);
        }
      });

      service.getAllOrders().subscribe();

      const req = httpMock.expectOne(apiUrl);
      req.flush(mockResponse);
    });
  });

  describe('getMyOrders', () => {
    it('should fetch customer orders', () => {
      const filters: OrderFilters = {
        status: 'completed',
        page: 1,
        limit: 10
      };

      const mockResponse = {
        success: true,
        data: [mockOrder],
        pagination: { page: 1, limit: 10, total: 1 }
      };

      service.getMyOrders(filters).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(request => {
        return request.url === `${apiUrl}/my-orders` &&
               request.params.get('status') === 'completed' &&
               request.params.get('page') === '1' &&
               request.params.get('limit') === '10';
      });
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('getOrderById', () => {
    it('should fetch order by ID', () => {
      const orderId = 1;
      const mockResponse = {
        success: true,
        data: mockOrder
      };

      service.getOrderById(orderId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        expect(response.data).toEqual(mockOrder);
      });

      const req = httpMock.expectOne(`${apiUrl}/${orderId}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('getMyOrderById', () => {
    it('should fetch customer order by ID', () => {
      const orderId = 1;
      const mockResponse = {
        success: true,
        data: mockOrder
      };

      service.getMyOrderById(orderId).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${apiUrl}/my-orders/${orderId}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('getOrderItems', () => {
    it('should fetch order items', () => {
      const orderId = 1;
      const mockItems = [
        {
          id: 1,
          orderId: 1,
          productId: 1,
          productName: 'Test Product',
          quantity: 2,
          unitPrice: 100,
          specialInstructions: 'Extra hot',
          variants: []
        }
      ];

      const mockResponse = {
        success: true,
        data: mockItems
      };

      service.getOrderItems(orderId).subscribe(response => {
        expect(response).toEqual(mockResponse);
        expect(response.data.length).toBe(1);
      });

      const req = httpMock.expectOne(`${apiUrl}/${orderId}/items`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('createOrderFromCart', () => {
    it('should create order from cart', () => {
      const orderData = {
        orderType: 'takeaway' as const,
        customerName: 'Test Customer',
        customerPhone: '081-234-5678',
        paymentMethod: 'card' as const
      };

      const mockResponse = {
        success: true,
        data: mockOrder
      };

      service.createOrderFromCart(orderData).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ ...orderData, fromCart: true });
      req.flush(mockResponse);
    });
  });

  describe('createOrder', () => {
    it('should create order directly', () => {
      const orderData = {
        items: [
          {
            productId: 1,
            quantity: 2,
            specialInstructions: 'Extra hot'
          }
        ],
        orderType: 'dine_in' as const,
        tableNumber: 'T01',
        customerName: 'Test Customer',
        paymentMethod: 'cash' as const
      };

      const mockResponse = {
        success: true,
        data: mockOrder
      };

      service.createOrder(orderData).subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(orderData);
      req.flush(mockResponse);
    });
  });

  describe('updateOrderStatus', () => {
    it('should update order status', () => {
      const orderId = 1;
      const status = 'confirmed';
      const notes = 'Order confirmed by staff';

      const mockResponse = {
        success: true,
        data: { ...mockOrder, status: 'confirmed' }
      };

      service.updateOrderStatus(orderId, status, notes).subscribe(response => {
        expect(response).toEqual(mockResponse);
        expect(response.data.status).toBe('confirmed');
      });

      const req = httpMock.expectOne(`${apiUrl}/${orderId}/status`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ status, notes });
      req.flush(mockResponse);
    });
  });

  describe('updatePaymentStatus', () => {
    it('should update payment status', () => {
      const orderId = 1;
      const paymentStatus = 'paid';
      const paymentMethod = 'card';

      const mockResponse = {
        success: true,
        data: { ...mockOrder, paymentStatus: 'paid', paymentMethod: 'card' }
      };

      service.updatePaymentStatus(orderId, paymentStatus, paymentMethod).subscribe(response => {
        expect(response).toEqual(mockResponse);
        expect(response.data.paymentStatus).toBe('paid');
        expect(response.data.paymentMethod).toBe('card');
      });

      const req = httpMock.expectOne(`${apiUrl}/${orderId}/payment`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ paymentStatus, paymentMethod });
      req.flush(mockResponse);
    });
  });

  describe('cancelOrder', () => {
    it('should cancel order', () => {
      const orderId = 1;
      const reason = 'Customer request';

      const mockResponse = {
        success: true,
        data: { ...mockOrder, status: 'cancelled' }
      };

      service.cancelOrder(orderId, reason).subscribe(response => {
        expect(response).toEqual(mockResponse);
        expect(response.data.status).toBe('cancelled');
      });

      const req = httpMock.expectOne(`${apiUrl}/${orderId}`);
      expect(req.request.method).toBe('DELETE');
      expect(req.request.body).toEqual({ reason });
      req.flush(mockResponse);
    });
  });

  describe('getOrderStatistics', () => {
    it('should fetch order statistics', () => {
      const filters = {
        dateFrom: '2025-08-01',
        dateTo: '2025-08-31'
      };

      const mockResponse = {
        success: true,
        data: mockStatistics
      };

      service.getOrderStatistics(filters).subscribe(response => {
        expect(response).toEqual(mockResponse);
        expect(response.data).toEqual(mockStatistics);
      });

      const req = httpMock.expectOne(request => {
        return request.url === `${apiUrl}/statistics` &&
               request.params.get('dateFrom') === '2025-08-01' &&
               request.params.get('dateTo') === '2025-08-31';
      });
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should fetch statistics without filters', () => {
      const mockResponse = {
        success: true,
        data: mockStatistics
      };

      service.getOrderStatistics().subscribe(response => {
        expect(response).toEqual(mockResponse);
      });

      const req = httpMock.expectOne(`${apiUrl}/statistics`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('Helper methods', () => {
    it('should get order status text', () => {
      expect(service.getOrderStatusText('pending')).toBe('รอดำเนินการ');
      expect(service.getOrderStatusText('confirmed')).toBe('ยืนยันแล้ว');
      expect(service.getOrderStatusText('preparing')).toBe('กำลังเตรียม');
      expect(service.getOrderStatusText('ready')).toBe('พร้อมเสิร์ฟ');
      expect(service.getOrderStatusText('completed')).toBe('เสร็จสิ้น');
      expect(service.getOrderStatusText('cancelled')).toBe('ยกเลิก');
      expect(service.getOrderStatusText('unknown')).toBe('ไม่ทราบสถานะ');
    });

    it('should get order status class', () => {
      expect(service.getOrderStatusClass('pending')).toBe('text-warning');
      expect(service.getOrderStatusClass('confirmed')).toBe('text-info');
      expect(service.getOrderStatusClass('preparing')).toBe('text-primary');
      expect(service.getOrderStatusClass('ready')).toBe('text-success');
      expect(service.getOrderStatusClass('completed')).toBe('text-success');
      expect(service.getOrderStatusClass('cancelled')).toBe('text-danger');
      expect(service.getOrderStatusClass('unknown')).toBe('text-muted');
    });

    it('should get payment status text', () => {
      expect(service.getPaymentStatusText('pending')).toBe('รอชำระเงิน');
      expect(service.getPaymentStatusText('paid')).toBe('ชำระเงินแล้ว');
      expect(service.getPaymentStatusText('failed')).toBe('ชำระเงินไม่สำเร็จ');
      expect(service.getPaymentStatusText('refunded')).toBe('คืนเงินแล้ว');
      expect(service.getPaymentStatusText('unknown')).toBe('ไม่ทราบสถานะ');
    });

    it('should get payment status class', () => {
      expect(service.getPaymentStatusClass('pending')).toBe('text-warning');
      expect(service.getPaymentStatusClass('paid')).toBe('text-success');
      expect(service.getPaymentStatusClass('failed')).toBe('text-danger');
      expect(service.getPaymentStatusClass('refunded')).toBe('text-info');
      expect(service.getPaymentStatusClass('unknown')).toBe('text-muted');
    });

    it('should get order type text', () => {
      expect(service.getOrderTypeText('dine_in')).toBe('ทานที่ร้าน');
      expect(service.getOrderTypeText('takeaway')).toBe('ซื้อกลับ');
      expect(service.getOrderTypeText('delivery')).toBe('จัดส่ง');
      expect(service.getOrderTypeText('unknown')).toBe('ไม่ระบุ');
    });
  });

  describe('State management', () => {
    it('should refresh orders', () => {
      const mockResponse = {
        success: true,
        data: [mockOrder],
        pagination: { page: 1, limit: 20, total: 1 }
      };

      service.refreshOrders();

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should clear current order', () => {
      service.clearCurrentOrder();

      service.currentOrder$.subscribe(order => {
        expect(order).toBeNull();
      });
    });

    it('should update loading state', () => {
      service.loading$.subscribe(loading => {
        // Loading state should change during API calls
        expect(typeof loading).toBe('boolean');
      });

      service.getAllOrders().subscribe();

      const req = httpMock.expectOne(apiUrl);
      req.flush({ success: true, data: [], pagination: { page: 1, limit: 20, total: 0 } });
    });
  });

  describe('Error handling', () => {
    it('should handle HTTP errors', () => {
      service.getAllOrders().subscribe({
        next: () => fail('Should have failed'),
        error: (error) => {
          expect(error.status).toBe(500);
        }
      });

      const req = httpMock.expectOne(apiUrl);
      req.flush('Server Error', { status: 500, statusText: 'Internal Server Error' });
    });

    it('should handle network errors', () => {
      service.getOrderById(1).subscribe({
        next: () => fail('Should have failed'),
        error: (error) => {
          expect(error).toBeTruthy();
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/1`);
      req.error(new ErrorEvent('Network error'));
    });
  });

  describe('Parameter handling', () => {
    it('should handle empty filters', () => {
      const filters: OrderFilters = {};

      service.getAllOrders(filters).subscribe();

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.params.keys().length).toBe(0);
      req.flush({ success: true, data: [], pagination: { page: 1, limit: 20, total: 0 } });
    });

    it('should handle null and undefined values in filters', () => {
      const filters: OrderFilters = {
        status: '',
        orderType: undefined as any,
        page: null as any,
        limit: 0
      };

      service.getAllOrders(filters).subscribe();

      const req = httpMock.expectOne(apiUrl);
      // Should not include empty, null, undefined, or zero values
      expect(req.request.params.keys().length).toBe(0);
      req.flush({ success: true, data: [], pagination: { page: 1, limit: 20, total: 0 } });
    });

    it('should convert numbers to strings in parameters', () => {
      const filters: OrderFilters = {
        page: 2,
        limit: 50
      };

      service.getAllOrders(filters).subscribe();

      const req = httpMock.expectOne(request => {
        return request.url === apiUrl &&
               request.params.get('page') === '2' &&
               request.params.get('limit') === '50';
      });
      req.flush({ success: true, data: [], pagination: { page: 2, limit: 50, total: 0 } });
    });
  });
});
