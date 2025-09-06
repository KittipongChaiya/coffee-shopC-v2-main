import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

import { CartService, CartSummary, CartItem, CartValidation } from '../../../core/services/cart.service';
import { OrderService, CreateOrderRequest } from '../../../core/services/order.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './cart.component.html',
  styleUrls: ['./cart.component.scss']
})
export class CartComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  cart: CartSummary = {
    userId: 0,
    itemCount: 0,
    totalAmount: 0,
    items: []
  };
  
  loading = false;
  validationResult: CartValidation | null = null;
  showCheckoutForm = false;
  
  // Checkout form data
  checkoutForm = {
    orderType: 'dine_in' as 'dine_in' | 'takeaway' | 'delivery',
    tableNumber: '',
    customerName: '',
    customerPhone: '',
    deliveryAddress: '',
    specialInstructions: '',
    paymentMethod: 'cash' as 'cash' | 'card' | 'digital_wallet' | 'points'
  };

  constructor(
    private cartService: CartService,
    private orderService: OrderService,
    private notificationService: NotificationService,
    private loadingService: LoadingService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadCart();
    this.subscribeToCartChanges();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadCart(): void {
    this.cartService.getCart()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.cart = response.data;
          }
        },
        error: (error) => {
          console.error('Error loading cart:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการโหลดตะกร้าสินค้า');
        }
      });
  }

  private subscribeToCartChanges(): void {
    this.cartService.cart$
      .pipe(takeUntil(this.destroy$))
      .subscribe(cart => {
        this.cart = cart;
      });

    this.cartService.loading$
      .pipe(takeUntil(this.destroy$))
      .subscribe(loading => {
        this.loading = loading;
      });
  }

  // Update item quantity
  updateQuantity(item: CartItem, quantity: number): void {
    if (quantity < 0) return;
    
    if (quantity === 0) {
      this.removeItem(item);
      return;
    }

    this.cartService.updateQuantity(item.productId, quantity)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.notificationService.showSuccess('อัปเดตจำนวนสินค้าสำเร็จ');
          }
        },
        error: (error) => {
          console.error('Error updating quantity:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการอัปเดตจำนวนสินค้า');
        }
      });
  }

  // Remove item from cart
  removeItem(item: CartItem): void {
    if (!confirm(`ต้องการลบ "${item.productName}" ออกจากตะกร้าหรือไม่?`)) {
      return;
    }

    this.cartService.removeFromCart(item.productId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.notificationService.showSuccess('ลบสินค้าออกจากตะกร้าสำเร็จ');
          }
        },
        error: (error) => {
          console.error('Error removing item:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการลบสินค้า');
        }
      });
  }

  // Update special instructions
  updateSpecialInstructions(item: CartItem, instructions: string): void {
    this.cartService.updateSpecialInstructions(item.productId, instructions)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.notificationService.showSuccess('อัปเดตคำสั่งพิเศษสำเร็จ');
          }
        },
        error: (error) => {
          console.error('Error updating instructions:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการอัปเดตคำสั่งพิเศษ');
        }
      });
  }

  // Clear entire cart
  clearCart(): void {
    if (!confirm('ต้องการล้างตะกร้าสินค้าทั้งหมดหรือไม่?')) {
      return;
    }

    this.cartService.clearCart()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.notificationService.showSuccess('ล้างตะกร้าสินค้าสำเร็จ');
            this.showCheckoutForm = false;
          }
        },
        error: (error) => {
          console.error('Error clearing cart:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการล้างตะกร้าสินค้า');
        }
      });
  }

  // Validate cart before checkout
  validateCartForCheckout(): void {
    this.cartService.validateCart()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.validationResult = response.data;
            if (response.data.valid) {
              this.showCheckoutForm = true;
            } else {
              this.notificationService.showWarning(
                `ตะกร้าสินค้ามีปัญหา: ${this.cartService.getValidationIssuesSummary(response.data.issues)}`
              );
            }
          }
        },
        error: (error) => {
          console.error('Error validating cart:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการตรวจสอบตะกร้าสินค้า');
        }
      });
  }

  // Proceed to checkout
  proceedToCheckout(): void {
    if (this.cart.itemCount === 0) {
      this.notificationService.showWarning('ตะกร้าสินค้าว่างเปล่า');
      return;
    }

    this.validateCartForCheckout();
  }

  // Submit order
  submitOrder(): void {
    if (!this.validateCheckoutForm()) {
      return;
    }

    this.loadingService.show();

    const orderData: CreateOrderRequest = {
      orderType: this.checkoutForm.orderType,
      tableNumber: this.checkoutForm.tableNumber || undefined,
      customerName: this.checkoutForm.customerName || undefined,
      customerPhone: this.checkoutForm.customerPhone || undefined,
      deliveryAddress: this.checkoutForm.deliveryAddress || undefined,
      specialInstructions: this.checkoutForm.specialInstructions || undefined,
      paymentMethod: this.checkoutForm.paymentMethod
    };

    this.orderService.createOrderFromCart(orderData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.loadingService.hide();
          if (response.success) {
            this.notificationService.showSuccess('สร้างออเดอร์สำเร็จ');
            this.router.navigate(['/orders', response.data.order.id]);
          }
        },
        error: (error) => {
          this.loadingService.hide();
          console.error('Error creating order:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการสร้างออเดอร์');
        }
      });
  }

  // Validate checkout form
  private validateCheckoutForm(): boolean {
    if (this.checkoutForm.orderType === 'dine_in' && !this.checkoutForm.tableNumber) {
      this.notificationService.showWarning('กรุณาระบุหมายเลขโต๊ะ');
      return false;
    }

    if (this.checkoutForm.orderType === 'delivery' && !this.checkoutForm.deliveryAddress) {
      this.notificationService.showWarning('กรุณาระบุที่อยู่จัดส่ง');
      return false;
    }

    if (!this.checkoutForm.paymentMethod) {
      this.notificationService.showWarning('กรุณาเลือกวิธีการชำระเงิน');
      return false;
    }

    return true;
  }

  // Cancel checkout
  cancelCheckout(): void {
    this.showCheckoutForm = false;
    this.validationResult = null;
    this.resetCheckoutForm();
  }

  // Reset checkout form
  private resetCheckoutForm(): void {
    this.checkoutForm = {
      orderType: 'dine_in',
      tableNumber: '',
      customerName: '',
      customerPhone: '',
      deliveryAddress: '',
      specialInstructions: '',
      paymentMethod: 'cash'
    };
  }

  // Calculate item total with variants
  calculateItemTotal(item: CartItem): number {
    return this.cartService.calculateItemTotal(item);
  }

  // Calculate subtotal
  calculateSubtotal(): number {
    return this.cartService.calculateSubtotal();
  }

  // Calculate tax
  calculateTax(): number {
    return this.cartService.calculateTax();
  }

  // Calculate total
  calculateTotal(): number {
    return this.cartService.calculateTotal();
  }

  // Format currency
  formatCurrency(amount: number): string {
    return this.cartService.formatCurrency(amount);
  }

  // Continue shopping
  continueShopping(): void {
    this.router.navigate(['/menu']);
  }

  // Get order type display text
  getOrderTypeText(type: string): string {
    const typeMap: { [key: string]: string } = {
      'dine_in': 'ทานที่ร้าน',
      'takeaway': 'ซื้อกลับ',
      'delivery': 'ส่งถึงที่'
    };
    return typeMap[type] || type;
  }

  // Get payment method display text
  getPaymentMethodText(method: string): string {
    const methodMap: { [key: string]: string } = {
      'cash': 'เงินสด',
      'card': 'บัตรเครดิต/เดบิต',
      'digital_wallet': 'กระเป๋าเงินดิจิทัล',
      'points': 'แต้มสะสม'
    };
    return methodMap[method] || method;
  }

  // Check if cart is empty
  get isCartEmpty(): boolean {
    return this.cartService.isCartEmpty();
  }

  // Get variant display text
  getVariantDisplayText(variants: any[]): string {
    if (!variants || variants.length === 0) return '';
    return variants.map(v => v.name).join(', ');
  }
}
