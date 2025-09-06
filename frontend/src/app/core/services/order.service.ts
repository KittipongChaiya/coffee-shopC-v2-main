import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { tap, map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface Order {
  id: number;
  orderNumber: string;
  customerId: number;
  totalAmount: number;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'completed' | 'cancelled';
  orderType: 'dine_in' | 'takeaway' | 'delivery';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  paymentMethod?: 'cash' | 'card' | 'digital_wallet' | 'points';
  tableNumber?: string;
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  specialInstructions?: string;
  estimatedReadyTime?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number;
  productName: string;
  productImage?: string;
  productPrice?: number;
  quantity: number;
  unitPrice: number;
  totalPrice?: number;
  specialInstructions?: string;
  variants?: OrderItemVariant[];
  createdAt?: string;
}

export interface OrderItemVariant {
  id: number;
  variantName: string;
  optionName: string;
  variantType?: string;
  additionalPrice: number;
}

export interface OrderDetails {
  order: Order & {
    username?: string;
    email?: string;
    firstName?: string;
    lastName?: string;
    userPhone?: string;
    itemCount?: number;
    productNames?: string;
  };
  items: OrderItem[];
  statusHistory: OrderStatusHistory[];
}

export interface OrderStatusHistory {
  status: string;
  changedBy?: number;
  notes?: string;
  createdAt: string;
}

export interface CreateOrderRequest {
  items?: {
    productId: number;
    quantity: number;
    specialInstructions?: string;
  }[];
  orderType?: 'dine_in' | 'takeaway' | 'delivery';
  tableNumber?: string;
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  specialInstructions?: string;
  paymentMethod?: 'cash' | 'card' | 'digital_wallet' | 'points';
  customerId?: number;
}

export interface OrderFilters {
  status?: string;
  orderType?: string;
  paymentStatus?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface OrderStatistics {
  totalOrders: number;
  completedOrders: number;
  pendingOrders: number;
  preparingOrders: number;
  readyOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
  averageOrderValue: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  pagination?: {
    page: number;
    limit: number;
    total?: number;
  };
}

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private apiUrl = `${environment.apiUrl}/orders`;
  
  // State management
  private ordersSubject = new BehaviorSubject<Order[]>([]);
  private currentOrderSubject = new BehaviorSubject<OrderDetails | null>(null);
  private loadingSubject = new BehaviorSubject<boolean>(false);

  // Public observables
  public orders$ = this.ordersSubject.asObservable();
  public currentOrder$ = this.currentOrderSubject.asObservable();
  public loading$ = this.loadingSubject.asObservable();

  constructor(private http: HttpClient) {}

  // Get all orders (for staff/admin)
  getAllOrders(filters: OrderFilters = {}): Observable<ApiResponse<Order[]>> {
    this.loadingSubject.next(true);
    
    let params = new HttpParams();
    Object.keys(filters).forEach(key => {
      const value = (filters as any)[key];
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, value.toString());
      }
    });

    return this.http.get<ApiResponse<Order[]>>(this.apiUrl, { params })
      .pipe(
        tap(response => {
          if (response.success) {
            this.ordersSubject.next(response.data);
          }
          this.loadingSubject.next(false);
        })
      );
  }

  // Get my orders (for customers)
  getMyOrders(filters: OrderFilters = {}): Observable<ApiResponse<Order[]>> {
    this.loadingSubject.next(true);
    
    let params = new HttpParams();
    Object.keys(filters).forEach(key => {
      const value = (filters as any)[key];
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, value.toString());
      }
    });

    return this.http.get<ApiResponse<Order[]>>(`${this.apiUrl}/my-orders`, { params })
      .pipe(
        tap(response => {
          if (response.success) {
            this.ordersSubject.next(response.data);
          }
          this.loadingSubject.next(false);
        })
      );
  }

  // Get order by ID
  getOrderById(id: number): Observable<ApiResponse<Order>> {
    this.loadingSubject.next(true);
    
    return this.http.get<ApiResponse<Order>>(`${this.apiUrl}/${id}`)
      .pipe(
        tap(response => {
          this.loadingSubject.next(false);
        })
      );
  }

  // Get my order by ID (for customers)
  getMyOrderById(id: number): Observable<ApiResponse<Order>> {
    this.loadingSubject.next(true);
    
    return this.http.get<ApiResponse<Order>>(`${this.apiUrl}/my-orders/${id}`)
      .pipe(
        tap(response => {
          this.loadingSubject.next(false);
        })
      );
  }

  // Get order items
  getOrderItems(orderId: number): Observable<ApiResponse<OrderItem[]>> {
    return this.http.get<ApiResponse<OrderItem[]>>(`${this.apiUrl}/${orderId}/items`);
  }

  // Get orders by customer ID (for staff/admin)
  getOrdersByCustomer(customerId: number, filters: OrderFilters = {}): Observable<ApiResponse<Order[]>> {
    this.loadingSubject.next(true);
    
    let params = new HttpParams();
    Object.keys(filters).forEach(key => {
      const value = (filters as any)[key];
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, value.toString());
      }
    });

    return this.http.get<ApiResponse<Order[]>>(`${this.apiUrl}/customer/${customerId}`, { params })
      .pipe(
        tap(response => {
          if (response.success) {
            this.ordersSubject.next(response.data);
          }
          this.loadingSubject.next(false);
        })
      );
  }

  // Create order from cart
  createOrderFromCart(orderData: CreateOrderRequest): Observable<ApiResponse<OrderDetails>> {
    this.loadingSubject.next(true);
    
    return this.http.post<ApiResponse<OrderDetails>>(`${this.apiUrl}/from-cart`, orderData)
      .pipe(
        tap(response => {
          if (response.success) {
            this.currentOrderSubject.next(response.data);
            // Refresh orders list
            this.refreshOrders();
          }
          this.loadingSubject.next(false);
        })
      );
  }

  // Create order directly
  createOrder(orderData: CreateOrderRequest): Observable<ApiResponse<OrderDetails>> {
    this.loadingSubject.next(true);
    
    return this.http.post<ApiResponse<OrderDetails>>(this.apiUrl, orderData)
      .pipe(
        tap(response => {
          if (response.success) {
            this.currentOrderSubject.next(response.data);
            // Refresh orders list
            this.refreshOrders();
          }
          this.loadingSubject.next(false);
        })
      );
  }

  // Update order status
  updateOrderStatus(id: number, status: string, notes?: string): Observable<ApiResponse<Order>> {
    this.loadingSubject.next(true);
    
    const updateData = { status, notes };
    
    return this.http.patch<ApiResponse<Order>>(`${this.apiUrl}/${id}/status`, updateData)
      .pipe(
        tap(response => {
          if (response.success) {
            // Refresh current order if it's the same one
            const currentOrder = this.currentOrderSubject.value;
            if (currentOrder && currentOrder.order.id === id) {
              this.getOrderById(id).subscribe();
            }
            // Refresh orders list
            this.refreshOrders();
          }
          this.loadingSubject.next(false);
        })
      );
  }

  // Update payment status
  updatePaymentStatus(id: number, paymentStatus: string, paymentMethod?: string): Observable<ApiResponse<Order>> {
    this.loadingSubject.next(true);
    
    const updateData = { paymentStatus, paymentMethod };
    
    return this.http.patch<ApiResponse<Order>>(`${this.apiUrl}/${id}/payment`, updateData)
      .pipe(
        tap(response => {
          if (response.success) {
            // Refresh current order if it's the same one
            const currentOrder = this.currentOrderSubject.value;
            if (currentOrder && currentOrder.order.id === id) {
              this.getOrderById(id).subscribe();
            }
            // Refresh orders list
            this.refreshOrders();
          }
          this.loadingSubject.next(false);
        })
      );
  }

  // Cancel order
  cancelOrder(id: number, reason?: string): Observable<ApiResponse<Order>> {
    this.loadingSubject.next(true);
    
    const cancelData = { reason };
    
    return this.http.patch<ApiResponse<Order>>(`${this.apiUrl}/${id}/cancel`, cancelData)
      .pipe(
        tap(response => {
          if (response.success) {
            // Refresh current order if it's the same one
            const currentOrder = this.currentOrderSubject.value;
            if (currentOrder && currentOrder.order.id === id) {
              this.getOrderById(id).subscribe();
            }
            // Refresh orders list
            this.refreshOrders();
          }
          this.loadingSubject.next(false);
        })
      );
  }

  // Get order statistics
  getOrderStatistics(filters: { dateFrom?: string; dateTo?: string } = {}): Observable<ApiResponse<OrderStatistics>> {
    let params = new HttpParams();
    Object.keys(filters).forEach(key => {
      const value = (filters as any)[key];
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, value.toString());
      }
    });

    return this.http.get<ApiResponse<OrderStatistics>>(`${this.apiUrl}/statistics/summary`, { params });
  }

  // Helper methods
  private refreshOrders(): void {
    // Refresh orders list based on current user role
    // This could be enhanced to maintain current filters
    const currentOrders = this.ordersSubject.value;
    if (currentOrders.length > 0) {
      this.getMyOrders().subscribe();
    }
  }

  // Clear current order
  clearCurrentOrder(): void {
    this.currentOrderSubject.next(null);
  }

  // Get order status display text
  getOrderStatusText(status: string): string {
    const statusMap: { [key: string]: string } = {
      'pending': 'รอดำเนินการ',
      'confirmed': 'ยืนยันแล้ว',
      'preparing': 'กำลังเตรียม',
      'ready': 'พร้อมเสิร์ฟ',
      'completed': 'เสร็จสิ้น',
      'cancelled': 'ยกเลิก'
    };
    return statusMap[status] || status;
  }

  // Get payment status display text
  getPaymentStatusText(status: string): string {
    const statusMap: { [key: string]: string } = {
      'pending': 'รอชำระเงิน',
      'paid': 'ชำระแล้ว',
      'failed': 'ชำระไม่สำเร็จ',
      'refunded': 'คืนเงินแล้ว'
    };
    return statusMap[status] || status;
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

  // Get order status color class
  getOrderStatusClass(status: string): string {
    const classMap: { [key: string]: string } = {
      'pending': 'text-warning',
      'confirmed': 'text-info',
      'preparing': 'text-primary',
      'ready': 'text-success',
      'completed': 'text-success',
      'cancelled': 'text-danger'
    };
    return classMap[status] || 'text-secondary';
  }

  // Get payment status color class
  getPaymentStatusClass(status: string): string {
    const classMap: { [key: string]: string } = {
      'pending': 'text-warning',
      'paid': 'text-success',
      'failed': 'text-danger',
      'refunded': 'text-info'
    };
    return classMap[status] || 'text-secondary';
  }
}
