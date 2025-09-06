import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { of, throwError } from 'rxjs';

import { OrderDetailComponent } from './order-detail.component';
import { OrderService, Order, OrderItem } from '../../../core/services/order.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';

describe('OrderDetailComponent', () => {
  let component: OrderDetailComponent;
  let fixture: ComponentFixture<OrderDetailComponent>;
  let mockOrderService: jasmine.SpyObj<OrderService>;
  let mockAuthService: jasmine.SpyObj<AuthService>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;
  let mockLoadingService: jasmine.SpyObj<LoadingService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockActivatedRoute: any;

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

  const mockOrderItems: OrderItem[] = [
    {
      id: 1,
      orderId: 1,
      productId: 1,
      productName: 'Americano',
      productImage: '/images/americano.jpg',
      quantity: 2,
      unitPrice: 80,
      specialInstructions: 'Extra hot',
      variants: [
        {
          id: 1,
          variantName: 'Size',
          optionName: 'Large',
          additionalPrice: 20
        }
      ]
    },
    {
      id: 2,
      orderId: 1,
      productId: 2,
      productName: 'Croissant',
      productImage: '/images/croissant.jpg',
      quantity: 1,
      unitPrice: 90,
      specialInstructions: '',
      variants: []
    }
  ];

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
      'getOrderById', 'getMyOrderById', 'getOrderItems', 'updateOrderStatus',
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

    mockActivatedRoute = {
      params: of({ id: '1' })
    };

    await TestBed.configureTestingModule({
      imports: [OrderDetailComponent, FormsModule],
      providers: [
        { provide: OrderService, useValue: orderServiceSpy },
        { provide: AuthService, useValue: authServiceSpy },
        { provide: NotificationService, useValue: notificationServiceSpy },
        { provide: LoadingService, useValue: loadingServiceSpy },
        { provide: Router, useValue: routerSpy },
        { provide: ActivatedRoute, useValue: mockActivatedRoute }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(OrderDetailComponent);
    component = fixture.componentInstance;
    mockOrderService = TestBed.inject(OrderService) as jasmine.SpyObj<OrderService>;
    mockAuthService = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;
    mockNotificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    mockLoadingService = TestBed.inject(LoadingService) as jasmine.SpyObj<LoadingService>;
    mockRouter = TestBed.inject(Router) as jasmine.SpyObj<Router>;
  });

  beforeEach(() => {
    mockAuthService.getCurrentUser.and.returnValue(mockUser);
    mockOrderService.getOrderById.and.returnValue(of({
      success: true,
      data: mockOrder
    }));
    mockOrderService.getOrderItems.and.returnValue(of({
      success: true,
      data: mockOrderItems
    }));
    mockOrderService.getOrderStatusText.and.returnValue('รอดำเนินการ');
    mockOrderService.getOrderStatusClass.and.returnValue('text-warning');
    mockOrderService.getPaymentStatusText.and.returnValue('รอชำระเงิน');
    mockOrderService.getPaymentStatusClass.and.returnValue('text-warning');
    mockOrderService.getOrderTypeText.and.returnValue('ทานที่ร้าน');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load order details on init', () => {
    fixture.detectChanges();

    expect(component.orderId).toBe(1);
    expect(component.order).toEqual(mockOrder);
    expect(component.orderItems).toEqual(mockOrderItems);
    expect(mockOrderService.getOrderById).toHaveBeenCalledWith(1);
    expect(mockOrderService.getOrderItems).toHaveBeenCalledWith(1);
  });

  it('should load order for customer user', () => {
    mockAuthService.getCurrentUser.and.returnValue({ ...mockUser, role: 'customer' });
    mockOrderService.getMyOrderById.and.returnValue(of({
      success: true,
      data: mockOrder
    }));

    component.loadOrderDetails();

    expect(mockOrderService.getMyOrderById).toHaveBeenCalledWith(1);
  });

  it('should handle order not found', () => {
    mockOrderService.getOrderById.and.returnValue(of({
      success: false,
      data: null
    }));

    component.loadOrderDetails();

    expect(mockNotificationService.showError).toHaveBeenCalledWith('ไม่พบข้อมูลออเดอร์');
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/orders']);
  });

  it('should handle load order error', () => {
    mockOrderService.getOrderById.and.returnValue(throwError('Load error'));

    component.loadOrderDetails();

    expect(mockNotificationService.showError).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการโหลดข้อมูลออเดอร์');
    expect(component.loading).toBeFalse();
  });

  it('should handle load order items error', () => {
    mockOrderService.getOrderItems.and.returnValue(throwError('Load items error'));

    component.loadOrderItems();

    expect(mockNotificationService.showError).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการโหลดรายการสินค้า');
    expect(component.loading).toBeFalse();
  });

  it('should open and close status modal', () => {
    component.openStatusModal('confirmed');

    expect(component.showStatusModal).toBeTrue();
    expect(component.selectedStatus).toBe('confirmed');
    expect(component.statusNote).toBe('');

    component.closeStatusModal();

    expect(component.showStatusModal).toBeFalse();
    expect(component.selectedStatus).toBe('');
    expect(component.statusNote).toBe('');
  });

  it('should update order status', () => {
    component.order = mockOrder;
    component.selectedStatus = 'confirmed';
    component.statusNote = 'Confirmed by staff';

    mockOrderService.updateOrderStatus.and.returnValue(of({
      success: true,
      data: { ...mockOrder, status: 'confirmed' }
    }));

    component.updateOrderStatus();

    expect(mockOrderService.updateOrderStatus).toHaveBeenCalledWith(1, 'confirmed', 'Confirmed by staff');
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('อัปเดตสถานะออเดอร์สำเร็จ');
    expect(component.showStatusModal).toBeFalse();
  });

  it('should handle update status error', () => {
    component.order = mockOrder;
    component.selectedStatus = 'confirmed';

    mockOrderService.updateOrderStatus.and.returnValue(throwError('Update error'));

    component.updateOrderStatus();

    expect(mockNotificationService.showError).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการอัปเดตสถานะออเดอร์');
    expect(component.updating).toBeFalse();
  });

  it('should open and close payment modal', () => {
    component.order = mockOrder;

    component.openPaymentModal();

    expect(component.showPaymentModal).toBeTrue();
    expect(component.selectedPaymentStatus).toBe('pending');
    expect(component.selectedPaymentMethod).toBe('cash');

    component.closePaymentModal();

    expect(component.showPaymentModal).toBeFalse();
    expect(component.selectedPaymentStatus).toBe('');
    expect(component.selectedPaymentMethod).toBe('');
  });

  it('should update payment status', () => {
    component.order = mockOrder;
    component.selectedPaymentStatus = 'paid';
    component.selectedPaymentMethod = 'card';

    mockOrderService.updatePaymentStatus.and.returnValue(of({
      success: true,
      data: { ...mockOrder, paymentStatus: 'paid', paymentMethod: 'card' }
    }));

    component.updatePaymentStatus();

    expect(mockOrderService.updatePaymentStatus).toHaveBeenCalledWith(1, 'paid', 'card');
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('อัปเดตสถานะการชำระเงินสำเร็จ');
    expect(component.showPaymentModal).toBeFalse();
  });

  it('should open and close cancel modal', () => {
    component.openCancelModal();

    expect(component.showCancelModal).toBeTrue();
    expect(component.cancelReason).toBe('');

    component.closeCancelModal();

    expect(component.showCancelModal).toBeFalse();
    expect(component.cancelReason).toBe('');
  });

  it('should cancel order with confirmation', () => {
    component.order = mockOrder;
    component.cancelReason = 'Customer request';

    spyOn(window, 'confirm').and.returnValue(true);
    mockOrderService.cancelOrder.and.returnValue(of({
      success: true,
      data: { ...mockOrder, status: 'cancelled' }
    }));

    component.cancelOrder();

    expect(mockOrderService.cancelOrder).toHaveBeenCalledWith(1, 'Customer request');
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ยกเลิกออเดอร์สำเร็จ');
    expect(component.showCancelModal).toBeFalse();
  });

  it('should not cancel order without confirmation', () => {
    component.order = mockOrder;
    spyOn(window, 'confirm').and.returnValue(false);

    component.cancelOrder();

    expect(mockOrderService.cancelOrder).not.toHaveBeenCalled();
  });

  it('should navigate back to orders list', () => {
    component.goBack();

    expect(mockRouter.navigate).toHaveBeenCalledWith(['/orders']);
  });

  it('should check if user is staff or admin', () => {
    expect(component.isStaffOrAdmin()).toBeTrue();

    mockAuthService.getCurrentUser.and.returnValue({ ...mockUser, role: 'customer' });
    expect(component.isStaffOrAdmin()).toBeFalse();
  });

  it('should check if order can be updated by staff', () => {
    component.order = { ...mockOrder, status: 'pending' };
    expect(component.canUpdateOrder()).toBeTrue();

    component.order = { ...mockOrder, status: 'completed' };
    expect(component.canUpdateOrder()).toBeFalse();

    mockAuthService.getCurrentUser.and.returnValue({ ...mockUser, role: 'customer' });
    expect(component.canUpdateOrder()).toBeFalse();
  });

  it('should check if order can be cancelled by staff', () => {
    component.order = { ...mockOrder, status: 'pending' };
    expect(component.canCancelOrder()).toBeTrue();

    component.order = { ...mockOrder, status: 'completed' };
    expect(component.canCancelOrder()).toBeFalse();
  });

  it('should check if order can be cancelled by customer', () => {
    mockAuthService.getCurrentUser.and.returnValue({ ...mockUser, role: 'customer', id: 1 });
    component.order = { ...mockOrder, customerId: 1, status: 'pending' };
    expect(component.canCancelOrder()).toBeTrue();

    component.order = { ...mockOrder, customerId: 2, status: 'pending' };
    expect(component.canCancelOrder()).toBeFalse();

    component.order = { ...mockOrder, customerId: 1, status: 'completed' };
    expect(component.canCancelOrder()).toBeFalse();
  });

  it('should get next statuses correctly', () => {
    component.order = { ...mockOrder, status: 'pending' };
    expect(component.getNextStatuses()).toEqual(['confirmed', 'cancelled']);

    component.order = { ...mockOrder, status: 'confirmed' };
    expect(component.getNextStatuses()).toEqual(['preparing', 'cancelled']);

    component.order = { ...mockOrder, status: 'preparing' };
    expect(component.getNextStatuses()).toEqual(['ready', 'cancelled']);

    component.order = { ...mockOrder, status: 'ready' };
    expect(component.getNextStatuses()).toEqual(['completed']);

    component.order = { ...mockOrder, status: 'completed' };
    expect(component.getNextStatuses()).toEqual([]);

    component.order = { ...mockOrder, status: 'cancelled' };
    expect(component.getNextStatuses()).toEqual([]);
  });

  it('should get status and payment badge classes', () => {
    expect(component.getStatusBadgeClass('pending')).toBe('badge bg-warning');
    expect(component.getStatusBadgeClass('completed')).toBe('badge bg-success');
    expect(component.getStatusBadgeClass('cancelled')).toBe('badge bg-danger');
    expect(component.getStatusBadgeClass('unknown')).toBe('badge bg-secondary');

    expect(component.getPaymentBadgeClass('pending')).toBe('badge bg-warning');
    expect(component.getPaymentBadgeClass('paid')).toBe('badge bg-success');
    expect(component.getPaymentBadgeClass('failed')).toBe('badge bg-danger');
    expect(component.getPaymentBadgeClass('unknown')).toBe('badge bg-secondary');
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

    expect(component.formatDateTime('')).toBe('-');
    expect(component.formatDate('')).toBe('-');
    expect(component.formatTime('')).toBe('-');
  });

  it('should calculate item total correctly', () => {
    const item = mockOrderItems[0]; // Americano with Large size variant
    const total = component.calculateItemTotal(item);
    
    // (80 + 20) * 2 = 200
    expect(total).toBe(200);

    const itemWithoutVariants = mockOrderItems[1]; // Croissant
    const totalWithoutVariants = component.calculateItemTotal(itemWithoutVariants);
    
    // 90 * 1 = 90
    expect(totalWithoutVariants).toBe(90);
  });

  it('should track items by id', () => {
    const item = mockOrderItems[0];
    const trackResult = component.trackByItemId(0, item);
    expect(trackResult).toBe(item.id);
  });

  it('should unsubscribe on destroy', () => {
    spyOn(component['subscription'], 'unsubscribe');

    component.ngOnDestroy();

    expect(component['subscription'].unsubscribe).toHaveBeenCalled();
  });
});
