import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil, debounceTime, distinctUntilChanged } from 'rxjs/operators';

import { OrderService, Order, OrderFilters, OrderStatistics } from '../../../core/services/order.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';

@Component({
  selector: 'app-order-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './order-list.component.html',
  styleUrls: ['./order-list.component.scss']
})
export class OrderListComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  private searchSubject = new Subject<string>();
  
  orders: Order[] = [];
  loading = false;
  statistics: OrderStatistics | null = null;
  
  // Filters
  filters: OrderFilters = {
    status: '',
    orderType: '',
    paymentStatus: '',
    dateFrom: '',
    dateTo: '',
    page: 1,
    limit: 20
  };
  
  // Search and pagination
  searchTerm = '';
  totalPages = 1;
  currentPage = 1;
  
  // Filter options
  statusOptions = [
    { value: '', label: 'ทุกสถานะ' },
    { value: 'pending', label: 'รอดำเนินการ' },
    { value: 'confirmed', label: 'ยืนยันแล้ว' },
    { value: 'preparing', label: 'กำลังเตรียม' },
    { value: 'ready', label: 'พร้อมเสิร์ฟ' },
    { value: 'completed', label: 'เสร็จสิ้น' },
    { value: 'cancelled', label: 'ยกเลิก' }
  ];
  
  orderTypeOptions = [
    { value: '', label: 'ทุกประเภท' },
    { value: 'dine_in', label: 'ทานที่ร้าน' },
    { value: 'takeaway', label: 'ซื้อกลับ' },
    { value: 'delivery', label: 'ส่งถึงที่' }
  ];
  
  paymentStatusOptions = [
    { value: '', label: 'ทุกสถานะ' },
    { value: 'pending', label: 'รอชำระเงิน' },
    { value: 'paid', label: 'ชำระแล้ว' },
    { value: 'failed', label: 'ชำระไม่สำเร็จ' },
    { value: 'refunded', label: 'คืนเงินแล้ว' }
  ];
  
  // View mode
  viewMode: 'card' | 'table' = 'card';
  
  // Auto refresh
  autoRefresh = true;
  refreshInterval: any;

  constructor(
    private orderService: OrderService,
    private authService: AuthService,
    private notificationService: NotificationService,
    private loadingService: LoadingService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.initializeComponent();
    this.setupSearchSubscription();
    this.loadOrders();
    this.loadStatistics();
    this.setupAutoRefresh();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.clearAutoRefresh();
  }

  private initializeComponent(): void {
    // Set default date range (today)
    const today = new Date();
    this.filters.dateFrom = today.toISOString().split('T')[0];
    this.filters.dateTo = today.toISOString().split('T')[0];
  }

  private setupSearchSubscription(): void {
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(searchTerm => {
      this.searchTerm = searchTerm;
      this.filters.page = 1;
      this.loadOrders();
    });
  }

  private setupAutoRefresh(): void {
    if (this.autoRefresh) {
      this.refreshInterval = setInterval(() => {
        this.loadOrders(false); // Silent refresh
        this.loadStatistics();
      }, 30000); // Refresh every 30 seconds
    }
  }

  private clearAutoRefresh(): void {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
      this.refreshInterval = null;
    }
  }

  // Load orders
  loadOrders(showLoading = true): void {
    if (showLoading) {
      this.loading = true;
    }

    // Use appropriate service method based on user role
    const loadMethod = this.isStaffOrAdmin() 
      ? this.orderService.getAllOrders(this.filters)
      : this.orderService.getMyOrders(this.filters);

    loadMethod
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.orders = response.data;
            if (response.pagination) {
              this.currentPage = response.pagination.page;
              this.totalPages = Math.ceil((response.pagination.total || 0) / this.filters.limit!);
            }
          }
          this.loading = false;
        },
        error: (error) => {
          console.error('Error loading orders:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการโหลดข้อมูลออเดอร์');
          this.loading = false;
        }
      });
  }

  // Load statistics (for staff/admin)
  loadStatistics(): void {
    if (!this.isStaffOrAdmin()) return;

    const statsFilters = {
      dateFrom: this.filters.dateFrom,
      dateTo: this.filters.dateTo
    };

    this.orderService.getOrderStatistics(statsFilters)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.statistics = response.data;
          }
        },
        error: (error) => {
          console.error('Error loading statistics:', error);
        }
      });
  }

  // Apply filters
  applyFilters(): void {
    this.filters.page = 1;
    this.loadOrders();
    this.loadStatistics();
  }

  // Clear filters
  clearFilters(): void {
    this.filters = {
      status: '',
      orderType: '',
      paymentStatus: '',
      dateFrom: '',
      dateTo: '',
      page: 1,
      limit: 20
    };
    this.searchTerm = '';
    this.loadOrders();
    this.loadStatistics();
  }

  // Search orders
  onSearch(term: string): void {
    this.searchSubject.next(term);
  }

  // Pagination
  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.filters.page = page;
      this.currentPage = page;
      this.loadOrders();
    }
  }

  nextPage(): void {
    this.goToPage(this.currentPage + 1);
  }

  previousPage(): void {
    this.goToPage(this.currentPage - 1);
  }

  // View order details
  viewOrderDetails(order: Order): void {
    this.router.navigate(['/orders', order.id]);
  }

  // Update order status (for staff/admin)
  updateOrderStatus(order: Order, newStatus: string, notes?: string): void {
    if (!this.isStaffOrAdmin()) {
      this.notificationService.showError('ไม่มีสิทธิ์ในการอัปเดตสถานะออเดอร์');
      return;
    }

    this.orderService.updateOrderStatus(order.id, newStatus, notes)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.notificationService.showSuccess('อัปเดตสถานะออเดอร์สำเร็จ');
            this.loadOrders(false);
            this.loadStatistics();
          }
        },
        error: (error) => {
          console.error('Error updating order status:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการอัปเดตสถานะออเดอร์');
        }
      });
  }

  // Update payment status (for staff/admin)
  updatePaymentStatus(order: Order, paymentStatus: string, paymentMethod?: string): void {
    if (!this.isStaffOrAdmin()) {
      this.notificationService.showError('ไม่มีสิทธิ์ในการอัปเดตสถานะการชำระเงิน');
      return;
    }

    this.orderService.updatePaymentStatus(order.id, paymentStatus, paymentMethod)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.notificationService.showSuccess('อัปเดตสถานะการชำระเงินสำเร็จ');
            this.loadOrders(false);
            this.loadStatistics();
          }
        },
        error: (error) => {
          console.error('Error updating payment status:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการอัปเดตสถานะการชำระเงิน');
        }
      });
  }

  // Cancel order
  cancelOrder(order: Order, reason?: string): void {
    if (!confirm(`ต้องการยกเลิกออเดอร์ ${order.orderNumber} หรือไม่?`)) {
      return;
    }

    this.orderService.cancelOrder(order.id, reason)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.notificationService.showSuccess('ยกเลิกออเดอร์สำเร็จ');
            this.loadOrders(false);
            this.loadStatistics();
          }
        },
        error: (error) => {
          console.error('Error cancelling order:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการยกเลิกออเดอร์');
        }
      });
  }

  // Toggle auto refresh
  toggleAutoRefresh(): void {
    this.autoRefresh = !this.autoRefresh;
    if (this.autoRefresh) {
      this.setupAutoRefresh();
    } else {
      this.clearAutoRefresh();
    }
  }

  // Toggle view mode
  toggleViewMode(): void {
    this.viewMode = this.viewMode === 'card' ? 'table' : 'card';
  }

  // Refresh data
  refreshData(): void {
    this.loadOrders();
    this.loadStatistics();
  }

  // Helper methods
  isStaffOrAdmin(): boolean {
    const user = this.authService.getCurrentUser();
    return user?.role === 'staff' || user?.role === 'admin';
  }

  canUpdateOrder(order: Order): boolean {
    return this.isStaffOrAdmin() && order.status !== 'completed' && order.status !== 'cancelled';
  }

  canCancelOrder(order: Order): boolean {
    if (this.isStaffOrAdmin()) {
      return order.status !== 'completed' && order.status !== 'cancelled';
    }
    // Customers can only cancel their own pending orders
    const user = this.authService.getCurrentUser();
    return user?.id === order.customerId && order.status === 'pending';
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

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(amount);
  }

  formatDateTime(dateTime: string): string {
    return new Date(dateTime).toLocaleString('th-TH');
  }

  formatDate(date: string): string {
    return new Date(date).toLocaleDateString('th-TH');
  }

  formatTime(dateTime: string): string {
    return new Date(dateTime).toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  // Get next possible statuses for an order
  getNextStatuses(currentStatus: string): string[] {
    const statusFlow: { [key: string]: string[] } = {
      'pending': ['confirmed', 'cancelled'],
      'confirmed': ['preparing', 'cancelled'],
      'preparing': ['ready', 'cancelled'],
      'ready': ['completed'],
      'completed': [],
      'cancelled': []
    };
    return statusFlow[currentStatus] || [];
  }

  // Get status badge class
  getStatusBadgeClass(status: string): string {
    const classMap: { [key: string]: string } = {
      'pending': 'badge bg-warning',
      'confirmed': 'badge bg-info',
      'preparing': 'badge bg-primary',
      'ready': 'badge bg-success',
      'completed': 'badge bg-success',
      'cancelled': 'badge bg-danger'
    };
    return classMap[status] || 'badge bg-secondary';
  }

  // Get payment status badge class
  getPaymentBadgeClass(status: string): string {
    const classMap: { [key: string]: string } = {
      'pending': 'badge bg-warning',
      'paid': 'badge bg-success',
      'failed': 'badge bg-danger',
      'refunded': 'badge bg-info'
    };
    return classMap[status] || 'badge bg-secondary';
  }

  // Track by function for ngFor
  trackByOrderId(index: number, order: Order): number {
    return order.id;
  }
}
