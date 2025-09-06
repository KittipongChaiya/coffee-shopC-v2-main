import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { CartComponent } from './cart.component';
import { CartService, CartSummary, CartItem } from '../../../core/services/cart.service';
import { OrderService } from '../../../core/services/order.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';

describe('CartComponent', () => {
  let component: CartComponent;
  let fixture: ComponentFixture<CartComponent>;
  let mockCartService: jasmine.SpyObj<CartService>;
  let mockOrderService: jasmine.SpyObj<OrderService>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;
  let mockLoadingService: jasmine.SpyObj<LoadingService>;
  let mockRouter: jasmine.SpyObj<Router>;

  const mockCartSummary: CartSummary = {
    userId: 1,
    itemCount: 2,
    totalAmount: 250,
    items: [
      {
        id: 1,
        userId: 1,
        productId: 1,
        productName: 'Americano',
        currentPrice: 80,
        imageUrl: '/images/americano.jpg',
        isAvailable: true,
        categoryName: 'Hot Coffee',
        quantity: 2,
        specialInstructions: 'Extra shot',
        estimatedTotal: 160,
        selectedVariants: [],
        createdAt: '2025-08-23T00:00:00Z',
        updatedAt: '2025-08-23T00:00:00Z'
      },
      {
        id: 2,
        userId: 1,
        productId: 2,
        productName: 'Latte',
        currentPrice: 95,
        imageUrl: '/images/latte.jpg',
        isAvailable: true,
        categoryName: 'Hot Coffee',
        quantity: 1,
        specialInstructions: '',
        estimatedTotal: 95,
        selectedVariants: [
          {
            id: 1,
            name: 'Large',
            type: 'size',
            priceModifier: 15
          }
        ],
        createdAt: '2025-08-23T00:00:00Z',
        updatedAt: '2025-08-23T00:00:00Z'
      }
    ]
  };

  beforeEach(async () => {
    const cartServiceSpy = jasmine.createSpyObj('CartService', [
      'getCart', 'updateQuantity', 'removeFromCart', 'updateSpecialInstructions',
      'clearCart', 'validateCart', 'calculateItemTotal', 'calculateSubtotal',
      'calculateTax', 'calculateTotal', 'formatCurrency', 'isCartEmpty',
      'getValidationIssuesSummary'
    ], {
      cart$: of(mockCartSummary),
      loading$: of(false)
    });

    const orderServiceSpy = jasmine.createSpyObj('OrderService', [
      'createOrderFromCart'
    ]);

    const notificationServiceSpy = jasmine.createSpyObj('NotificationService', [
      'showSuccess', 'showError', 'showWarning'
    ]);

    const loadingServiceSpy = jasmine.createSpyObj('LoadingService', [
      'show', 'hide'
    ]);

    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    await TestBed.configureTestingModule({
      imports: [CartComponent, FormsModule],
      providers: [
        { provide: CartService, useValue: cartServiceSpy },
        { provide: OrderService, useValue: orderServiceSpy },
        { provide: NotificationService, useValue: notificationServiceSpy },
        { provide: LoadingService, useValue: loadingServiceSpy },
        { provide: Router, useValue: routerSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CartComponent);
    component = fixture.componentInstance;
    mockCartService = TestBed.inject(CartService) as jasmine.SpyObj<CartService>;
    mockOrderService = TestBed.inject(OrderService) as jasmine.SpyObj<OrderService>;
    mockNotificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    mockLoadingService = TestBed.inject(LoadingService) as jasmine.SpyObj<LoadingService>;
    mockRouter = TestBed.inject(Router) as jasmine.SpyObj<Router>;
  });

  beforeEach(() => {
    mockCartService.getCart.and.returnValue(of({
      success: true,
      data: mockCartSummary
    }));
    mockCartService.calculateItemTotal.and.returnValue(160);
    mockCartService.calculateSubtotal.and.returnValue(255);
    mockCartService.calculateTax.and.returnValue(25.5);
    mockCartService.calculateTotal.and.returnValue(280.5);
    mockCartService.formatCurrency.and.returnValue('฿280.50');
    mockCartService.isCartEmpty.and.returnValue(false);
    
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load cart on init', () => {
    expect(mockCartService.getCart).toHaveBeenCalled();
    expect(component.cart).toEqual(mockCartSummary);
  });

  it('should update quantity', () => {
    const item = mockCartSummary.items[0];
    const newQuantity = 3;

    mockCartService.updateQuantity.and.returnValue(of({
      success: true,
      data: mockCartSummary
    }));

    component.updateQuantity(item, newQuantity);

    expect(mockCartService.updateQuantity).toHaveBeenCalledWith(item.productId, newQuantity);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('อัปเดตจำนวนสินค้าสำเร็จ');
  });

  it('should remove item when quantity is 0', () => {
    const item = mockCartSummary.items[0];
    spyOn(component, 'removeItem');

    component.updateQuantity(item, 0);

    expect(component.removeItem).toHaveBeenCalledWith(item);
  });

  it('should remove item from cart', () => {
    const item = mockCartSummary.items[0];
    spyOn(window, 'confirm').and.returnValue(true);

    mockCartService.removeFromCart.and.returnValue(of({
      success: true,
      data: mockCartSummary
    }));

    component.removeItem(item);

    expect(mockCartService.removeFromCart).toHaveBeenCalledWith(item.productId);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ลบสินค้าออกจากตะกร้าสำเร็จ');
  });

  it('should not remove item if user cancels', () => {
    const item = mockCartSummary.items[0];
    spyOn(window, 'confirm').and.returnValue(false);

    component.removeItem(item);

    expect(mockCartService.removeFromCart).not.toHaveBeenCalled();
  });

  it('should update special instructions', () => {
    const item = mockCartSummary.items[0];
    const instructions = 'No sugar';

    mockCartService.updateSpecialInstructions.and.returnValue(of({
      success: true,
      data: mockCartSummary
    }));

    component.updateSpecialInstructions(item, instructions);

    expect(mockCartService.updateSpecialInstructions).toHaveBeenCalledWith(item.productId, instructions);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('อัปเดตคำสั่งพิเศษสำเร็จ');
  });

  it('should clear cart', () => {
    spyOn(window, 'confirm').and.returnValue(true);

    mockCartService.clearCart.and.returnValue(of({
      success: true,
      data: { ...mockCartSummary, items: [], itemCount: 0, totalAmount: 0 }
    }));

    component.clearCart();

    expect(mockCartService.clearCart).toHaveBeenCalled();
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ล้างตะกร้าสินค้าสำเร็จ');
    expect(component.showCheckoutForm).toBeFalse();
  });

  it('should validate cart for checkout', () => {
    const validationResult = {
      valid: true,
      issues: [],
      items: mockCartSummary.items
    };

    mockCartService.validateCart.and.returnValue(of({
      success: true,
      data: validationResult
    }));

    component.validateCartForCheckout();

    expect(mockCartService.validateCart).toHaveBeenCalled();
    expect(component.validationResult).toEqual(validationResult);
    expect(component.showCheckoutForm).toBeTrue();
  });

  it('should show warning for invalid cart', () => {
    const validationResult = {
      valid: false,
      issues: [
        {
          type: 'unavailable' as const,
          productId: 1,
          productName: 'Americano',
          message: 'Product not available'
        }
      ],
      items: mockCartSummary.items
    };

    mockCartService.validateCart.and.returnValue(of({
      success: true,
      data: validationResult
    }));
    mockCartService.getValidationIssuesSummary.and.returnValue('1 รายการไม่พร้อมจำหน่าย');

    component.validateCartForCheckout();

    expect(mockNotificationService.showWarning).toHaveBeenCalledWith('ตะกร้าสินค้ามีปัญหา: 1 รายการไม่พร้อมจำหน่าย');
    expect(component.showCheckoutForm).toBeFalse();
  });

  it('should proceed to checkout', () => {
    spyOn(component, 'validateCartForCheckout');

    component.proceedToCheckout();

    expect(component.validateCartForCheckout).toHaveBeenCalled();
  });

  it('should show warning for empty cart on checkout', () => {
    component.cart = { ...mockCartSummary, itemCount: 0, items: [] };

    component.proceedToCheckout();

    expect(mockNotificationService.showWarning).toHaveBeenCalledWith('ตะกร้าสินค้าว่างเปล่า');
  });

  it('should submit order successfully', () => {
    component.showCheckoutForm = true;
    component.checkoutForm = {
      orderType: 'dine_in',
      tableNumber: 'T01',
      customerName: 'Test Customer',
      customerPhone: '081-234-5678',
      deliveryAddress: '',
      specialInstructions: 'Test instructions',
      paymentMethod: 'cash'
    };

    const orderResponse = {
      success: true,
      data: {
        order: { id: 1, orderNumber: 'ORD20250823001' },
        items: [],
        statusHistory: []
      }
    };

    mockOrderService.createOrderFromCart.and.returnValue(of(orderResponse));

    component.submitOrder();

    expect(mockLoadingService.show).toHaveBeenCalled();
    expect(mockOrderService.createOrderFromCart).toHaveBeenCalledWith({
      orderType: 'dine_in',
      tableNumber: 'T01',
      customerName: 'Test Customer',
      customerPhone: '081-234-5678',
      deliveryAddress: undefined,
      specialInstructions: 'Test instructions',
      paymentMethod: 'cash'
    });
    expect(mockLoadingService.hide).toHaveBeenCalled();
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('สร้างออเดอร์สำเร็จ');
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/orders', 1]);
  });

  it('should handle order creation error', () => {
    component.showCheckoutForm = true;
    component.checkoutForm = {
      orderType: 'dine_in',
      tableNumber: 'T01',
      customerName: '',
      customerPhone: '',
      deliveryAddress: '',
      specialInstructions: '',
      paymentMethod: 'cash'
    };

    mockOrderService.createOrderFromCart.and.returnValue(throwError('Order creation failed'));

    component.submitOrder();

    expect(mockLoadingService.hide).toHaveBeenCalled();
    expect(mockNotificationService.showError).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการสร้างออเดอร์');
  });

  it('should cancel checkout', () => {
    component.showCheckoutForm = true;
    component.validationResult = { valid: true, issues: [], items: [] };

    component.cancelCheckout();

    expect(component.showCheckoutForm).toBeFalse();
    expect(component.validationResult).toBeNull();
  });

  it('should navigate to continue shopping', () => {
    component.continueShopping();

    expect(mockRouter.navigate).toHaveBeenCalledWith(['/menu']);
  });

  it('should calculate totals correctly', () => {
    const item = mockCartSummary.items[0];

    const itemTotal = component.calculateItemTotal(item);
    const subtotal = component.calculateSubtotal();
    const tax = component.calculateTax();
    const total = component.calculateTotal();

    expect(itemTotal).toBe(160);
    expect(subtotal).toBe(255);
    expect(tax).toBe(25.5);
    expect(total).toBe(280.5);
  });

  it('should format currency correctly', () => {
    const formatted = component.formatCurrency(280.5);
    expect(formatted).toBe('฿280.50');
  });

  it('should get order type text', () => {
    expect(component.getOrderTypeText('dine_in')).toBe('ทานที่ร้าน');
    expect(component.getOrderTypeText('takeaway')).toBe('ซื้อกลับ');
    expect(component.getOrderTypeText('delivery')).toBe('ส่งถึงที่');
  });

  it('should get payment method text', () => {
    expect(component.getPaymentMethodText('cash')).toBe('เงินสด');
    expect(component.getPaymentMethodText('card')).toBe('บัตรเครดิต/เดบิต');
    expect(component.getPaymentMethodText('digital_wallet')).toBe('กระเป๋าเงินดิจิทัล');
    expect(component.getPaymentMethodText('points')).toBe('แต้มสะสม');
  });

  it('should get variant display text', () => {
    const variants = [
      { name: 'Large', type: 'size', priceModifier: 15 },
      { name: 'Extra Hot', type: 'temperature', priceModifier: 0 }
    ];

    const displayText = component.getVariantDisplayText(variants);
    expect(displayText).toBe('Large, Extra Hot');
  });

  it('should return empty string for no variants', () => {
    const displayText = component.getVariantDisplayText([]);
    expect(displayText).toBe('');
  });

  it('should handle cart loading error', () => {
    mockCartService.getCart.and.returnValue(throwError('Load error'));

    component.ngOnInit();

    expect(mockNotificationService.showError).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการโหลดตะกร้าสินค้า');
  });

  it('should validate checkout form for dine_in', () => {
    component.checkoutForm = {
      orderType: 'dine_in',
      tableNumber: '',
      customerName: '',
      customerPhone: '',
      deliveryAddress: '',
      specialInstructions: '',
      paymentMethod: 'cash'
    };

    component.submitOrder();

    expect(mockNotificationService.showWarning).toHaveBeenCalledWith('กรุณาระบุหมายเลขโต๊ะ');
  });

  it('should validate checkout form for delivery', () => {
    component.checkoutForm = {
      orderType: 'delivery',
      tableNumber: '',
      customerName: '',
      customerPhone: '',
      deliveryAddress: '',
      specialInstructions: '',
      paymentMethod: 'cash'
    };

    component.submitOrder();

    expect(mockNotificationService.showWarning).toHaveBeenCalledWith('กรุณาระบุที่อยู่จัดส่ง');
  });
});
