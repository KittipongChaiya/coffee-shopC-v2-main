import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { of, throwError, Subject } from 'rxjs';

import { OrderListComponent } from './order-list.component';
import { OrderService, Order, OrderStatistics } from '../../../core/services/order.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';

describe('OrderListComponent', () => {
  let component: OrderListComponent;
  let fixture: ComponentFixture<OrderListComponent>;
  let mockOrderService: jasmine.SpyObj<OrderService>;
  let mockAuthService: jasmine.SpyObj<AuthService>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;
  let mockLoadingService: jasmine.SpyObj<LoadingService>;
  let mockRouter: jasmine.SpyObj<Router>;

  const mockOrders: Order[] = [
    {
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
    },
    {
      id: 2,
      orderNumber: 'ORD20250823002',
      customerId: 2,
      totalAmount: 180,
      subtotal: 163.64,
      taxAmount: 16.36,
      discountAmount: 0,
      status: 'preparing',
      orderType: 'takeaway',
      paymentStatus: 'paid',
      paymentMethod: 'card',
      tableNumber: '',
      customerName: 'Another Customer',
      customerPhone: '082-345-6789',
      deliveryAddress: '',
      specialInstructions: '',
      estimatedReadyTime: '',
      completedAt: '',
      createdAt: '2025-08-23T02:30:00Z',
      updatedAt: '2025-08-23T02:30:00Z'
    }
  ];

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

  const mockUser = {
    id: 1,
    username: 'staff1',
    email: 'staff1@test.com',
    role: 'staff',
    firstName: 'Staff',
    lastName: 'User'
  };

  beforeEach(async () => {
    const orderServiceSpy = jasmine.createSpyObj('OrderService', [
      'getAllOrders', 'getMyOrders', 'getOrderStatistics', 'updateOrderStatus',
      'updatePaymentStatus', 'cancelOrder', 'getOrderStatusText', 'getOrderStatusClass',
      'getPaymentStatusText', 'getPaymentStatusClass', 'getOrderTypeText'
    ]);

    const authServiceSpy = jasmine.createSpyObj('AuthService', [
      'getCurrentUser'
    ]);

    const notificationServiceSpy = jasmine.createSpyObj('NotificationService', [
      'showSuccess', 'showError', 'showWarning'
    ]);

    const loadingServiceSpy = jasmine.createSpyObj('LoadingService', [
      'show', 'hide'
    ]);

    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    await TestBed.configureTestingModule({
      imports: [OrderListComponent, FormsModule],
      providers: [
        { provide: OrderService, useValue: orderServiceSpy },
        { provide: AuthService, useValue: authServiceSpy },
        { provide: NotificationService, useValue: notificationServiceSpy },
        { provide: LoadingService, useValue: loadingServiceSpy },
        { provide: Router, useValue: routerSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(OrderListComponent);
    component = fixture.componentInstance;
    mockOrderService = TestBed.inject(OrderService) as jasmine.SpyObj<OrderService>;
    mockAuthService = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;
    mockNotificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    mockLoadingService = TestBed.inject(LoadingService) as jasmine.SpyObj<LoadingService>;
    mockRouter = TestBed.inject(Router) as jasmine.SpyObj<Router>;
  });

  beforeEach(() => {
    mockAuthService.getCurrentUser.and.returnValue(mockUser);
    mockOrderService.getAllOrders.and.returnValue(of({
      success: true,
      data: mockOrders,
      pagination: { page: 1, limit: 20, total: 2 }
    }));
    mockOrderService.getOrderStatistics.and.returnValue(of({
      success: true,
      data: mockStatistics
    }));
    mockOrderService.getOrderStatusText.and.returnValue('รอดำเนินการ');
    mockOrderService.getOrderStatusClass.and.returnValue('text-warning');
    mockOrderService.getPaymentStatusText.and.returnValue('รอชำระเงิน');
    mockOrderService.getPaymentStatusClass.and.returnValue('text-warning');
    mockOrderService.getOrderTypeText.and.returnValue('ทานที่ร้าน');

    // Clear any existing intervals
    if (component.refreshInterval) {
      clearInterval(component.refreshInterval);
    }
  });

  afterEach(() => {
    // Clean up intervals
    if (component.refreshInterval) {
      clearInterval(component.refreshInterval);
    }
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize component and load data on init', () => {
    fixture.detectChanges();

    expect(component.orders).toEqual(mockOrders);
    expect(component.statistics).toEqual(mockStatistics);
    expect(mockOrderService.getAllOrders).toHaveBeenCalled();
    expect(mockOrderService.getOrderStatistics).toHaveBeenCalled();
  });

  it('should load orders for staff/admin users', () => {
    component.loadOrders();

    expect(mockOrderService.getAllOrders).toHaveBeenCalledWith(component.filters);
    expect(component.orders).toEqual(mockOrders);
  });

  it('should load orders for customer users', () => {
    mockAuthService.getCurrentUser.and.returnValue({ ...mockUser, role: 'customer' });
    mockOrderService.getMyOrders.and.returnValue(of({
      success: true,
      data: mockOrders,
      pagination: { page: 1, limit: 20, total: 2 }
    }));

    component.loadOrders();

    expect(mockOrderService.getMyOrders).toHaveBeenCalledWith(component.filters);
  });

  it('should handle load orders error', () => {
    mockOrderService.getAllOrders.and.returnValue(throwError('Load error'));

    component.loadOrders();

    expect(mockNotificationService.showError).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการโหลดข้อมูลออเดอร์');
    expect(component.loading).toBeFalse();
  });

  it('should load statistics for staff/admin', () => {
    component.loadStatistics();

    expect(mockOrderService.getOrderStatistics).toHaveBeenCalled();
    expect(component.statistics).toEqual(mockStatistics);
  });

  it('should not load statistics for customers', () => {
    mockAuthService.getCurrentUser.and.returnValue({ ...mockUser, role: 'customer' });

    component.loadStatistics();

    expect(mockOrderService.getOrderStatistics).not.toHaveBeenCalled();
  });

  it('should apply filters', () => {
    spyOn(component, 'loadOrders');
    spyOn(component, 'loadStatistics');

    component.applyFilters();

    expect(component.filters.page).toBe(1);
    expect(component.loadOrders).toHaveBeenCalled();
    expect(component.loadStatistics).toHaveBeenCalled();
  });

  it('should clear filters', () => {
    component.filters.status = 'pending';
    component.filters.orderType = 'dine_in';
    component.searchTerm = 'test';
    spyOn(component, 'loadOrders');
    spyOn(component, 'loadStatistics');

    component.clearFilters();

    expect(component.filters.status).toBe('');
    expect(component.filters.orderType).toBe('');
    expect(component.searchTerm).toBe('');
    expect(component.loadOrders).toHaveBeenCalled();
    expect(component.loadStatistics).toHaveBeenCalled();
  });

  it('should handle search with debounce', fakeAsync(() => {
    spyOn(component, 'loadOrders');

    component.onSearch('test search');
    tick(300);

    expect(component.searchTerm).toBe('test search');
    expect(component.filters.page).toBe(1);
    expect(component.loadOrders).toHaveBeenCalled();
  }));

  it('should navigate to page', () => {
    spyOn(component, 'loadOrders');

    component.goToPage(2);

    expect(component.filters.page).toBe(2);
    expect(component.currentPage).toBe(2);
    expect(component.loadOrders).toHaveBeenCalled();
  });

  it('should not navigate to invalid page', () => {
    spyOn(component, 'loadOrders');
    component.totalPages = 5;

    component.goToPage(0);
    component.goToPage(6);

    expect(component.loadOrders).not.toHaveBeenCalled();
  });

  it('should navigate to next page', () => {
    spyOn(component, 'goToPage');
    component.currentPage = 2;

    component.nextPage();

    expect(component.goToPage).toHaveBeenCalledWith(3);
  });

  it('should navigate to previous page', () => {
    spyOn(component, 'goToPage');
    component.currentPage = 2;

    component.previousPage();

    expect(component.goToPage).toHaveBeenCalledWith(1);
  });

  it('should view order details', () => {
    const order = mockOrders[0];

    component.viewOrderDetails(order);

    expect(mockRouter.navigate).toHaveBeenCalledWith(['/orders', order.id]);
  });

  it('should update order status for staff/admin', () => {
    const order = mockOrders[0];
    mockOrderService.updateOrderStatus.and.returnValue(of({
      success: true,
      data: { ...order, status: 'confirmed' }
    }));
    spyOn(component, 'loadOrders');
    spyOn(component, 'loadStatistics');

    component.updateOrderStatus(order, 'confirmed', 'Updated by staff');

    expect(mockOrderService.updateOrderStatus).toHaveBeenCalledWith(order.id, 'confirmed', 'Updated by staff');
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('อัปเดตสถานะออเดอร์สำเร็จ');
    expect(component.loadOrders).toHaveBeenCalledWith(false);
    expect(component.loadStatistics).toHaveBeenCalled();
  });

  it('should not update order status for customers', () => {
    mockAuthService.getCurrentUser.and.returnValue({ ...mockUser, role: 'customer' });
    const order = mockOrders[0];

    component.updateOrderStatus(order, 'confirmed');

    expect(mockOrderService.updateOrderStatus).not.toHaveBeenCalled();
    expect(mockNotificationService.showError).toHaveBeenCalledWith('ไม่มีสิทธิ์ในการอัปเดตสถานะออเดอร์');
  });

  it('should handle update order status error', () => {
    const order = mockOrders[0];
    mockOrderService.updateOrderStatus.and.returnValue(throwError('Update error'));

    component.updateOrderStatus(order, 'confirmed');

    expect(mockNotificationService.showError).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการอัปเดตสถานะออเดอร์');
  });

  it('should update payment status for staff/admin', () => {
    const order = mockOrders[0];
    mockOrderService.updatePaymentStatus.and.returnValue(of({
      success: true,
      data: { ...order, paymentStatus: 'paid' }
    }));
    spyOn(component, 'loadOrders');
    spyOn(component, 'loadStatistics');

    component.updatePaymentStatus(order, 'paid', 'card');

    expect(mockOrderService.updatePaymentStatus).toHaveBeenCalledWith(order.id, 'paid', 'card');
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('อัปเดตสถานะการชำระเงินสำเร็จ');
    expect(component.loadOrders).toHaveBeenCalledWith(false);
    expect(component.loadStatistics).toHaveBeenCalled();
  });

  it('should cancel order with confirmation', () => {
    const order = mockOrders[0];
    spyOn(window, 'confirm').and.returnValue(true);
    mockOrderService.cancelOrder.and.returnValue(of({
      success: true,
      data: { ...order, status: 'cancelled' }
    }));
    spyOn(component, 'loadOrders');
    spyOn(component, 'loadStatistics');

    component.cancelOrder(order, 'Customer request');

    expect(mockOrderService.cancelOrder).toHaveBeenCalledWith(order.id, 'Customer request');
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ยกเลิกออเดอร์สำเร็จ');
    expect(component.loadOrders).toHaveBeenCalledWith(false);
    expect(component.loadStatistics).toHaveBeenCalled();
  });

  it('should not cancel order without confirmation', () => {
    const order = mockOrders[0];
    spyOn(window, 'confirm').and.returnValue(false);

    component.cancelOrder(order);

    expect(mockOrderService.cancelOrder).not.toHaveBeenCalled();
  });

  it('should toggle auto refresh', () => {
    component.autoRefresh = true;

    component.toggleAutoRefresh();

    expect(component.autoRefresh).toBeFalse();
  });

  it('should toggle view mode', () => {
    component.viewMode = 'card';

    component.toggleViewMode();

    expect(component.viewMode).toBe('table');

    component.toggleViewMode();

    expect(component.viewMode).toBe('card');
  });

  it('should refresh data', () => {
    spyOn(component, 'loadOrders');
    spyOn(component, 'loadStatistics');

    component.refreshData();

    expect(component.loadOrders).toHaveBeenCalled();
    expect(component.loadStatistics).toHaveBeenCalled();
  });

  it('should check if user is staff or admin', () => {
    expect(component.isStaffOrAdmin()).toBeTrue();

    mockAuthService.getCurrentUser.and.returnValue({ ...mockUser, role: 'customer' });
    expect(component.isStaffOrAdmin()).toBeFalse();
  });

  it('should check if order can be updated', () => {
    const pendingOrder = { ...mockOrders[0], status: 'pending' };
    const completedOrder = { ...mockOrders[0], status: 'completed' };

    expect(component.canUpdateOrder(pendingOrder)).toBeTrue();
    expect(component.canUpdateOrder(completedOrder)).toBeFalse();
  });

  it('should check if order can be cancelled by staff', () => {
    const pendingOrder = { ...mockOrders[0], status: 'pending' };
    const completedOrder = { ...mockOrders[0], status: 'completed' };

    expect(component.canCancelOrder(pendingOrder)).toBeTrue();
    expect(component.canCancelOrder(completedOrder)).toBeFalse();
  });

  it('should check if order can be cancelled by customer', () => {
    mockAuthService.getCurrentUser.and.returnValue({ ...mockUser, role: 'customer', id: 1 });
    const ownPendingOrder = { ...mockOrders[0], customerId: 1, status: 'pending' };
    const otherOrder = { ...mockOrders[0], customerId: 2, status: 'pending' };
    const ownCompletedOrder = { ...mockOrders[0], customerId: 1, status: 'completed' };

    expect(component.canCancelOrder(ownPendingOrder)).toBeTrue();
    expect(component.canCancelOrder(otherOrder)).toBeFalse();
    expect(component.canCancelOrder(ownCompletedOrder)).toBeFalse();
  });

  it('should get next statuses correctly', () => {
    expect(component.getNextStatuses('pending')).toEqual(['confirmed', 'cancelled']);
    expect(component.getNextStatuses('confirmed')).toEqual(['preparing', 'cancelled']);
    expect(component.getNextStatuses('preparing')).toEqual(['ready', 'cancelled']);
    expect(component.getNextStatuses('ready')).toEqual(['completed']);
    expect(component.getNextStatuses('completed')).toEqual([]);
    expect(component.getNextStatuses('cancelled')).toEqual([]);
  });

  it('should format currency correctly', () => {
    const amount = 250.50;
    const formatted = component.formatCurrency(amount);
    expect(formatted).toContain('250');
  });

  it('should format date and time correctly', () => {
    const dateTime = '2025-08-23T02:00:00Z';
    
    const formattedDateTime = component.formatDateTime(dateTime);
    const formattedDate = component.formatDate(dateTime);
    const formattedTime = component.formatTime(dateTime);

    expect(formattedDateTime).toBeTruthy();
    expect(formattedDate).toBeTruthy();
    expect(formattedTime).toBeTruthy();
  });

  it('should get badge classes correctly', () => {
    expect(component.getStatusBadgeClass('pending')).toBe('badge bg-warning');
    expect(component.getStatusBadgeClass('completed')).toBe('badge bg-success');
    expect(component.getStatusBadgeClass('cancelled')).toBe('badge bg-danger');

    expect(component.getPaymentBadgeClass('pending')).toBe('badge bg-warning');
    expect(component.getPaymentBadgeClass('paid')).toBe('badge bg-success');
    expect(component.getPaymentBadgeClass('failed')).toBe('badge bg-danger');
  });

  it('should track orders by id', () => {
    const order = mockOrders[0];
    const trackResult = component.trackByOrderId(0, order);
    expect(trackResult).toBe(order.id);
  });

  it('should clean up on destroy', () => {
    component.refreshInterval = setInterval(() => {}, 1000);
    spyOn(window, 'clearInterval');

    component.ngOnDestroy();

    expect(clearInterval).toHaveBeenCalled();
  });
});
