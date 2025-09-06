import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';

import { OrderService, Order, OrderItem } from '../../../core/services/order.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';

@Component({
  selector: 'app-order-detail',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './order-detail.component.html',
  styleUrls: ['./order-detail.component.scss']
})
export class OrderDetailComponent implements OnInit, OnDestroy {
  order: Order | null = null;
  orderItems: OrderItem[] = [];
  loading = false;
  updating = false;
  orderId: number = 0;
  
  // Status update form
  showStatusModal = false;
  selectedStatus = '';
  statusNote = '';
  
  // Payment update form
  showPaymentModal = false;
  selectedPaymentStatus = '';
  selectedPaymentMethod = '';
  
  // Cancel order form
  showCancelModal = false;
  cancelReason = '';
  
  private subscription = new Subscription();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private orderService: OrderService,
    private authService: AuthService,
    private notificationService: NotificationService,
    private loadingService: LoadingService
  ) {}

  ngOnInit(): void {
    this.route.params.subscribe(params => {
      this.orderId = +params['id'];
      if (this.orderId) {
        this.loadOrderDetails();
      }
    });
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }

  loadOrderDetails(): void {
    this.loading = true;
    this.loadingService.show();

    const loadOrder$ = this.isStaffOrAdmin() 
      ? this.orderService.getOrderById(this.orderId)
      : this.orderService.getMyOrderById(this.orderId);

    this.subscription.add(
      loadOrder$.subscribe({
        next: (response) => {
          if (response.success) {
            this.order = response.data;
            this.loadOrderItems();
          } else {
            this.notificationService.showError('ไม่พบข้อมูลออเดอร์');
            this.router.navigate(['/orders']);
          }
        },
        error: (error) => {
          console.error('Error loading order:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการโหลดข้อมูลออเดอร์');
          this.loading = false;
          this.loadingService.hide();
        }
      })
    );
  }

  loadOrderItems(): void {
    if (!this.order) return;

    this.subscription.add(
      this.orderService.getOrderItems(this.order.id).subscribe({
        next: (response) => {
          if (response.success) {
            this.orderItems = response.data;
          }
          this.loading = false;
          this.loadingService.hide();
        },
        error: (error) => {
          console.error('Error loading order items:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการโหลดรายการสินค้า');
          this.loading = false;
          this.loadingService.hide();
        }
      })
    );
  }

  // Status Management
  openStatusModal(status: string): void {
    this.selectedStatus = status;
    this.statusNote = '';
    this.showStatusModal = true;
  }

  closeStatusModal(): void {
    this.showStatusModal = false;
    this.selectedStatus = '';
    this.statusNote = '';
  }

  updateOrderStatus(): void {
    if (!this.order || !this.selectedStatus) return;

    this.updating = true;
    this.subscription.add(
      this.orderService.updateOrderStatus(this.order.id, this.selectedStatus, this.statusNote).subscribe({
        next: (response) => {
          if (response.success) {
            this.order = response.data;
            this.notificationService.showSuccess('อัปเดตสถานะออเดอร์สำเร็จ');
            this.closeStatusModal();
          }
          this.updating = false;
        },
        error: (error) => {
          console.error('Error updating order status:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการอัปเดตสถานะออเดอร์');
          this.updating = false;
        }
      })
    );
  }

  // Payment Management
  openPaymentModal(): void {
    this.selectedPaymentStatus = this.order?.paymentStatus || '';
    this.selectedPaymentMethod = this.order?.paymentMethod || '';
    this.showPaymentModal = true;
  }

  closePaymentModal(): void {
    this.showPaymentModal = false;
    this.selectedPaymentStatus = '';
    this.selectedPaymentMethod = '';
  }

  updatePaymentStatus(): void {
    if (!this.order || !this.selectedPaymentStatus) return;

    this.updating = true;
    this.subscription.add(
      this.orderService.updatePaymentStatus(
        this.order.id, 
        this.selectedPaymentStatus, 
        this.selectedPaymentMethod
      ).subscribe({
        next: (response) => {
          if (response.success) {
            this.order = response.data;
            this.notificationService.showSuccess('อัปเดตสถานะการชำระเงินสำเร็จ');
            this.closePaymentModal();
          }
          this.updating = false;
        },
        error: (error) => {
          console.error('Error updating payment status:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการอัปเดตสถานะการชำระเงิน');
          this.updating = false;
        }
      })
    );
  }

  // Cancel Order
  openCancelModal(): void {
    this.cancelReason = '';
    this.showCancelModal = true;
  }

  closeCancelModal(): void {
    this.showCancelModal = false;
    this.cancelReason = '';
  }

  cancelOrder(): void {
    if (!this.order) return;

    if (!confirm('คุณแน่ใจหรือไม่ที่จะยกเลิกออเดอร์นี้?')) {
      return;
    }

    this.updating = true;
    this.subscription.add(
      this.orderService.cancelOrder(this.order.id, this.cancelReason).subscribe({
        next: (response) => {
          if (response.success) {
            this.order = response.data;
            this.notificationService.showSuccess('ยกเลิกออเดอร์สำเร็จ');
            this.closeCancelModal();
          }
          this.updating = false;
        },
        error: (error) => {
          console.error('Error cancelling order:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการยกเลิกออเดอร์');
          this.updating = false;
        }
      })
    );
  }

  // Navigation
  goBack(): void {
    this.router.navigate(['/orders']);
  }

  // Helper Methods
  isStaffOrAdmin(): boolean {
    const user = this.authService.getCurrentUser();
    return user?.role === 'staff' || user?.role === 'admin';
  }

  canUpdateOrder(): boolean {
    if (!this.order || !this.isStaffOrAdmin()) return false;
    return !['completed', 'cancelled'].includes(this.order.status);
  }

  canCancelOrder(): boolean {
    if (!this.order) return false;
    
    if (this.isStaffOrAdmin()) {
      return !['completed', 'cancelled'].includes(this.order.status);
    } else {
      // Customer can only cancel their own pending orders
      const user = this.authService.getCurrentUser();
      return user?.id === this.order.customerId && 
             this.order.status === 'pending';
    }
  }

  getNextStatuses(): string[] {
    if (!this.order) return [];
    
    const statusFlow: { [key: string]: string[] } = {
      'pending': ['confirmed', 'cancelled'],
      'confirmed': ['preparing', 'cancelled'],
      'preparing': ['ready', 'cancelled'],
      'ready': ['completed'],
      'completed': [],
      'cancelled': []
    };
    
    return statusFlow[this.order.status] || [];
  }

  getOrderStatusText(status: string): string {
    return this.orderService.getOrderStatusText(status);
  }

  getOrderStatusClass(status: string): string {
    return this.orderService.getOrderStatusClass(status);
  }

  getPaymentStatusText(status: string): string {
    return this.orderService.getPaymentStatusText(status);
  }

  getPaymentStatusClass(status: string): string {
    return this.orderService.getPaymentStatusClass(status);
  }

  getOrderTypeText(type: string): string {
    return this.orderService.getOrderTypeText(type);
  }

  getStatusBadgeClass(status: string): string {
    const classes: { [key: string]: string } = {
      'pending': 'badge bg-warning',
      'confirmed': 'badge bg-info',
      'preparing': 'badge bg-primary',
      'ready': 'badge bg-success',
      'completed': 'badge bg-success',
      'cancelled': 'badge bg-danger'
    };
    return classes[status] || 'badge bg-secondary';
  }

  getPaymentBadgeClass(status: string): string {
    const classes: { [key: string]: string } = {
      'pending': 'badge bg-warning',
      'paid': 'badge bg-success',
      'failed': 'badge bg-danger',
      'refunded': 'badge bg-info'
    };
    return classes[status] || 'badge bg-secondary';
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB'
    }).format(amount);
  }

  formatDateTime(dateTime: string): string {
    if (!dateTime) return '-';
    return new Date(dateTime).toLocaleString('th-TH', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  formatDate(dateTime: string): string {
    if (!dateTime) return '-';
    return new Date(dateTime).toLocaleDateString('th-TH');
  }

  formatTime(dateTime: string): string {
    if (!dateTime) return '-';
    return new Date(dateTime).toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  calculateItemTotal(item: OrderItem): number {
    let total = item.unitPrice * item.quantity;
    
    // Add variant prices
    if (item.variants && item.variants.length > 0) {
      const variantTotal = item.variants.reduce((sum, variant) => 
        sum + (variant.additionalPrice || 0), 0
      );
      total += variantTotal * item.quantity;
    }
    
    return total;
  }

  trackByItemId(index: number, item: OrderItem): number {
    return item.id;
  }
}
