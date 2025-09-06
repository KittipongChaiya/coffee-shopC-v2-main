import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface DailySalesReport {
  id: number;
  report_date: string;
  total_orders: number;
  total_revenue: number;
  total_cost: number;
  total_profit: number;
  avg_order_value: number;
  best_selling_product_id?: number;
  best_selling_product_name?: string;
  best_selling_product_quantity: number;
  total_customers: number;
  new_customers: number;
  returning_customers: number;
  created_at: string;
  updated_at: string;
}

export interface ProductSalesReport {
  product_id: number;
  product_name: string;
  category_name: string;
  total_quantity_sold: number;
  total_revenue: number;
  total_cost: number;
  total_profit: number;
  avg_selling_price: number;
  sales_days: number;
}

export interface TopSellingProduct {
  product_id: number;
  product_name: string;
  current_price: number;
  category_name: string;
  total_quantity_sold: number;
  total_revenue: number;
  total_profit: number;
  avg_selling_price: number;
}

export interface SalesTrend {
  period: string;
  total_orders: number;
  total_revenue: number;
  total_profit: number;
  avg_order_value: number;
  total_customers: number;
}

export interface CustomerAnalytics {
  total_customers: number;
  new_customers: number;
  returning_customers: number;
  retention_rate: number;
  avg_order_value: number;
}

export interface CategoryRevenue {
  category_id: number;
  category_name: string;
  total_quantity_sold: number;
  total_revenue: number;
  total_profit: number;
  products_count: number;
}

export interface StockAlert {
  id: number;
  inventory_id: number;
  product_id: number;
  product_name: string;
  alert_type: 'LOW_STOCK' | 'OUT_OF_STOCK' | 'EXPIRED' | 'EXPIRING_SOON';
  message: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  is_read: boolean;
  is_resolved: boolean;
  resolved_by?: number;
  resolved_by_username?: string;
  resolved_at?: string;
  created_at: string;
}

export interface AlertStatistics {
  total_alerts: number;
  unread_alerts: number;
  unresolved_alerts: number;
  critical_alerts: number;
  high_alerts: number;
  low_stock_alerts: number;
  out_of_stock_alerts: number;
}

export interface DashboardSummary {
  today: DailySalesReport | null;
  yesterday: DailySalesReport | null;
  period: any;
  top_products: TopSellingProduct[];
  category_revenue: CategoryRevenue[];
  comparison: {
    revenue_change: string;
    orders_change: string;
    customers_change: string;
  } | null;
}

export interface ReportsFilters {
  start_date?: string;
  end_date?: string;
  product_id?: number;
  category_id?: number;
  sort_by?: string;
  sort_order?: 'ASC' | 'DESC';
  limit?: number;
}

export interface AlertFilters {
  alert_type?: string;
  severity?: string;
  is_read?: boolean;
  is_resolved?: boolean;
  product_id?: number;
  sort_by?: string;
  sort_order?: 'ASC' | 'DESC';
  page?: number;
  limit?: number;
}

@Injectable({
  providedIn: 'root'
})
export class ReportsService {
  private readonly apiUrl = `${environment.apiUrl}/reports`;
  
  // State management
  private dashboardDataSubject = new BehaviorSubject<DashboardSummary | null>(null);
  private alertsSubject = new BehaviorSubject<StockAlert[]>([]);
  private alertStatisticsSubject = new BehaviorSubject<AlertStatistics | null>(null);
  private loadingSubject = new BehaviorSubject<boolean>(false);

  // Public observables
  public dashboardData$ = this.dashboardDataSubject.asObservable();
  public alerts$ = this.alertsSubject.asObservable();
  public alertStatistics$ = this.alertStatisticsSubject.asObservable();
  public loading$ = this.loadingSubject.asObservable();

  constructor(private http: HttpClient) {}

  // ===== SALES REPORTS =====

  /**
   * Get dashboard summary
   */
  getDashboardSummary(filters: ReportsFilters = {}): Observable<DashboardSummary> {
    this.loadingSubject.next(true);
    
    let params = new HttpParams();
    Object.keys(filters).forEach(key => {
      const value = (filters as any)[key];
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, value.toString());
      }
    });

    return this.http.get<any>(`${this.apiUrl}/dashboard`, { params }).pipe(
      tap(response => {
        if (response.success) {
          this.dashboardDataSubject.next(response.data);
        }
        this.loadingSubject.next(false);
      }),
      map(response => response.data)
    );
  }

  /**
   * Generate daily sales summary
   */
  generateDailySummary(date?: string): Observable<DailySalesReport> {
    const data = date ? { date } : {};
    return this.http.post<any>(`${this.apiUrl}/daily-summary`, data).pipe(
      map(response => response.data)
    );
  }

  /**
   * Get daily sales summary
   */
  getDailySummary(date: string): Observable<DailySalesReport> {
    return this.http.get<any>(`${this.apiUrl}/daily/${date}`).pipe(
      map(response => response.data)
    );
  }

  /**
   * Get sales by date range
   */
  getSalesByDateRange(startDate: string, endDate: string): Observable<DailySalesReport[]> {
    const params = new HttpParams()
      .set('start_date', startDate)
      .set('end_date', endDate);

    return this.http.get<any>(`${this.apiUrl}/sales`, { params }).pipe(
      map(response => response.data)
    );
  }

  /**
   * Get monthly sales summary
   */
  getMonthlySummary(year: number, month: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/monthly/${year}/${month}`).pipe(
      map(response => response.data)
    );
  }

  /**
   * Get yearly sales summary
   */
  getYearlySummary(year: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/yearly/${year}`).pipe(
      map(response => response.data)
    );
  }

  /**
   * Get product sales summary
   */
  getProductSalesSummary(filters: ReportsFilters = {}): Observable<ProductSalesReport[]> {
    let params = new HttpParams();
    Object.keys(filters).forEach(key => {
      const value = (filters as any)[key];
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, value.toString());
      }
    });

    return this.http.get<any>(`${this.apiUrl}/products`, { params }).pipe(
      map(response => response.data)
    );
  }

  /**
   * Get top selling products
   */
  getTopSellingProducts(limit: number = 10, startDate?: string, endDate?: string): Observable<TopSellingProduct[]> {
    let params = new HttpParams().set('limit', limit.toString());
    
    if (startDate) params = params.set('start_date', startDate);
    if (endDate) params = params.set('end_date', endDate);

    return this.http.get<any>(`${this.apiUrl}/products/top-selling`, { params }).pipe(
      map(response => response.data)
    );
  }

  /**
   * Get sales trends
   */
  getSalesTrends(period: 'daily' | 'weekly' | 'monthly' = 'daily', limit: number = 30): Observable<SalesTrend[]> {
    const params = new HttpParams()
      .set('period', period)
      .set('limit', limit.toString());

    return this.http.get<any>(`${this.apiUrl}/trends`, { params }).pipe(
      map(response => response.data)
    );
  }

  /**
   * Get customer analytics
   */
  getCustomerAnalytics(startDate?: string, endDate?: string): Observable<CustomerAnalytics> {
    let params = new HttpParams();
    
    if (startDate) params = params.set('start_date', startDate);
    if (endDate) params = params.set('end_date', endDate);

    return this.http.get<any>(`${this.apiUrl}/customers/analytics`, { params }).pipe(
      map(response => response.data)
    );
  }

  /**
   * Get revenue by category
   */
  getRevenueByCategory(startDate?: string, endDate?: string): Observable<CategoryRevenue[]> {
    let params = new HttpParams();
    
    if (startDate) params = params.set('start_date', startDate);
    if (endDate) params = params.set('end_date', endDate);

    return this.http.get<any>(`${this.apiUrl}/revenue/by-category`, { params }).pipe(
      map(response => response.data)
    );
  }

  // ===== STOCK ALERTS =====

  /**
   * Get stock alerts
   */
  getStockAlerts(filters: AlertFilters = {}): Observable<{
    alerts: StockAlert[];
    statistics: AlertStatistics;
    pagination: any;
  }> {
    let params = new HttpParams();
    Object.keys(filters).forEach(key => {
      const value = (filters as any)[key];
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, value.toString());
      }
    });

    return this.http.get<any>(`${this.apiUrl}/alerts`, { params }).pipe(
      tap(response => {
        if (response.success) {
          this.alertsSubject.next(response.data.alerts);
          this.alertStatisticsSubject.next(response.data.statistics);
        }
      }),
      map(response => response.data)
    );
  }

  /**
   * Get unread alerts
   */
  getUnreadAlerts(limit?: number): Observable<StockAlert[]> {
    let params = new HttpParams();
    if (limit) params = params.set('limit', limit.toString());

    return this.http.get<any>(`${this.apiUrl}/alerts/unread`, { params }).pipe(
      map(response => response.data)
    );
  }

  /**
   * Get critical alerts
   */
  getCriticalAlerts(limit?: number): Observable<StockAlert[]> {
    let params = new HttpParams();
    if (limit) params = params.set('limit', limit.toString());

    return this.http.get<any>(`${this.apiUrl}/alerts/critical`, { params }).pipe(
      map(response => response.data)
    );
  }

  /**
   * Get alert statistics
   */
  getAlertStatistics(): Observable<{
    statistics: AlertStatistics;
    summary_by_type: any[];
  }> {
    return this.http.get<any>(`${this.apiUrl}/alerts/statistics`).pipe(
      tap(response => {
        if (response.success) {
          this.alertStatisticsSubject.next(response.data.statistics);
        }
      }),
      map(response => response.data)
    );
  }

  /**
   * Mark alert as read
   */
  markAlertAsRead(alertId: number): Observable<StockAlert> {
    return this.http.patch<any>(`${this.apiUrl}/alerts/${alertId}/read`, {}).pipe(
      tap(() => {
        // Refresh alerts
        this.refreshAlerts();
      }),
      map(response => response.data)
    );
  }

  /**
   * Resolve alert
   */
  resolveAlert(alertId: number, reason?: string): Observable<StockAlert> {
    const data = reason ? { reason } : {};
    return this.http.patch<any>(`${this.apiUrl}/alerts/${alertId}/resolve`, data).pipe(
      tap(() => {
        // Refresh alerts
        this.refreshAlerts();
      }),
      map(response => response.data)
    );
  }

  /**
   * Mark multiple alerts as read
   */
  markMultipleAlertsAsRead(alertIds: number[]): Observable<{ updated_ids: number[] }> {
    return this.http.patch<any>(`${this.apiUrl}/alerts/bulk/read`, { alert_ids: alertIds }).pipe(
      tap(() => {
        // Refresh alerts
        this.refreshAlerts();
      }),
      map(response => response.data)
    );
  }

  /**
   * Resolve multiple alerts
   */
  resolveMultipleAlerts(alertIds: number[], reason?: string): Observable<{ resolved_ids: number[] }> {
    const data = { alert_ids: alertIds, reason };
    return this.http.patch<any>(`${this.apiUrl}/alerts/bulk/resolve`, data).pipe(
      tap(() => {
        // Refresh alerts
        this.refreshAlerts();
      }),
      map(response => response.data)
    );
  }

  /**
   * Check and create low stock alerts
   */
  checkLowStockAlerts(): Observable<{ alert_count: number }> {
    return this.http.post<any>(`${this.apiUrl}/alerts/check-low-stock`, {}).pipe(
      tap(() => {
        // Refresh alerts
        this.refreshAlerts();
      }),
      map(response => response.data)
    );
  }

  // ===== UTILITY METHODS =====

  /**
   * Refresh dashboard data
   */
  refreshDashboard(): void {
    this.getDashboardSummary().subscribe();
  }

  /**
   * Refresh alerts
   */
  refreshAlerts(): void {
    this.getStockAlerts().subscribe();
  }

  /**
   * Clear reports state
   */
  clearReportsState(): void {
    this.dashboardDataSubject.next(null);
    this.alertsSubject.next([]);
    this.alertStatisticsSubject.next(null);
    this.loadingSubject.next(false);
  }

  /**
   * Get alert severity color class
   */
  getAlertSeverityClass(severity: string): string {
    switch (severity) {
      case 'CRITICAL':
        return 'text-danger';
      case 'HIGH':
        return 'text-warning';
      case 'MEDIUM':
        return 'text-info';
      case 'LOW':
        return 'text-secondary';
      default:
        return 'text-muted';
    }
  }

  /**
   * Get alert severity display text
   */
  getAlertSeverityText(severity: string): string {
    switch (severity) {
      case 'CRITICAL':
        return 'วิกฤต';
      case 'HIGH':
        return 'สูง';
      case 'MEDIUM':
        return 'ปานกลาง';
      case 'LOW':
        return 'ต่ำ';
      default:
        return severity;
    }
  }

  /**
   * Get alert type display text
   */
  getAlertTypeText(type: string): string {
    switch (type) {
      case 'LOW_STOCK':
        return 'สต็อกน้อย';
      case 'OUT_OF_STOCK':
        return 'หมดสต็อก';
      case 'EXPIRED':
        return 'หมดอายุ';
      case 'EXPIRING_SOON':
        return 'ใกล้หมดอายุ';
      default:
        return type;
    }
  }

  /**
   * Format currency
   */
  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB'
    }).format(amount);
  }

  /**
   * Format number
   */
  formatNumber(num: number): string {
    return new Intl.NumberFormat('th-TH').format(num);
  }

  /**
   * Format percentage
   */
  formatPercentage(num: number): string {
    return new Intl.NumberFormat('th-TH', {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1
    }).format(num / 100);
  }

  /**
   * Calculate percentage change
   */
  calculatePercentageChange(current: number, previous: number): number {
    if (previous === 0) return current > 0 ? 100 : 0;
    return ((current - previous) / previous) * 100;
  }

  /**
   * Get trend direction
   */
  getTrendDirection(change: number): 'up' | 'down' | 'neutral' {
    if (change > 0) return 'up';
    if (change < 0) return 'down';
    return 'neutral';
  }

  /**
   * Get trend color class
   */
  getTrendColorClass(change: number): string {
    if (change > 0) return 'text-success';
    if (change < 0) return 'text-danger';
    return 'text-muted';
  }
}
