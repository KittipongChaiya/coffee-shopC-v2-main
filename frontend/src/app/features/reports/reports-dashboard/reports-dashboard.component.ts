import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';

import { 
  ReportsService, 
  DashboardSummary, 
  TopSellingProduct, 
  CategoryRevenue,
  StockAlert,
  ReportsFilters 
} from '../../../core/services/reports.service';

@Component({
  selector: 'app-reports-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './reports-dashboard.component.html',
  styleUrls: ['./reports-dashboard.component.scss']
})
export class ReportsDashboardComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  // Data properties
  dashboardData: DashboardSummary | null = null;
  topProducts: TopSellingProduct[] = [];
  categoryRevenue: CategoryRevenue[] = [];
  unreadAlerts: StockAlert[] = [];
  loading = false;

  // Date range filters
  dateRange = {
    start: this.getDateString(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)), // 30 days ago
    end: this.getDateString(new Date())
  };

  // Chart data
  salesTrendData: any[] = [];
  categoryChartData: any[] = [];

  constructor(private reportsService: ReportsService) {}

  ngOnInit(): void {
    this.loadDashboardData();
    this.setupSubscriptions();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupSubscriptions(): void {
    // Subscribe to dashboard data
    this.reportsService.dashboardData$
      .pipe(takeUntil(this.destroy$))
      .subscribe(data => {
        this.dashboardData = data;
        if (data) {
          this.topProducts = data.top_products || [];
          this.categoryRevenue = data.category_revenue || [];
        }
      });

    // Subscribe to loading state
    this.reportsService.loading$
      .pipe(takeUntil(this.destroy$))
      .subscribe(loading => {
        this.loading = loading;
      });
  }

  private loadDashboardData(): void {
    // Load dashboard summary
    const filters: ReportsFilters = {
      start_date: this.dateRange.start,
      end_date: this.dateRange.end
    };

    this.reportsService.getDashboardSummary(filters)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data) => {
          // Data is automatically updated via subscriptions
        },
        error: (error) => {
          console.error('Error loading dashboard data:', error);
        }
      });

    // Load unread alerts
    this.reportsService.getUnreadAlerts(5)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (alerts) => {
          this.unreadAlerts = alerts;
        },
        error: (error) => {
          console.error('Error loading unread alerts:', error);
        }
      });

    // Load sales trends
    this.reportsService.getSalesTrends('daily', 7)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (trends) => {
          this.salesTrendData = trends;
        },
        error: (error) => {
          console.error('Error loading sales trends:', error);
        }
      });
  }

  onDateRangeChange(): void {
    this.loadDashboardData();
  }

  refreshData(): void {
    this.loadDashboardData();
  }

  generateDailySummary(): void {
    this.reportsService.generateDailySummary()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.refreshData();
        },
        error: (error) => {
          console.error('Error generating daily summary:', error);
        }
      });
  }

  markAlertAsRead(alert: StockAlert): void {
    this.reportsService.markAlertAsRead(alert.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          // Remove alert from list
          this.unreadAlerts = this.unreadAlerts.filter(a => a.id !== alert.id);
        },
        error: (error) => {
          console.error('Error marking alert as read:', error);
        }
      });
  }

  resolveAlert(alert: StockAlert): void {
    this.reportsService.resolveAlert(alert.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          // Remove alert from list
          this.unreadAlerts = this.unreadAlerts.filter(a => a.id !== alert.id);
        },
        error: (error) => {
          console.error('Error resolving alert:', error);
        }
      });
  }

  // Utility methods
  private getDateString(date: Date): string {
    return date.toISOString().split('T')[0];
  }

  formatCurrency(amount: number): string {
    return this.reportsService.formatCurrency(amount);
  }

  formatNumber(num: number): string {
    return this.reportsService.formatNumber(num);
  }

  formatPercentage(num: number): string {
    return this.reportsService.formatPercentage(num);
  }

  getTrendDirection(change: number): 'up' | 'down' | 'neutral' {
    return this.reportsService.getTrendDirection(change);
  }

  getTrendColorClass(change: number): string {
    return this.reportsService.getTrendColorClass(change);
  }

  getAlertSeverityClass(severity: string): string {
    return this.reportsService.getAlertSeverityClass(severity);
  }

  getAlertSeverityText(severity: string): string {
    return this.reportsService.getAlertSeverityText(severity);
  }

  getAlertTypeText(type: string): string {
    return this.reportsService.getAlertTypeText(type);
  }

  // Chart helper methods
  getTopProductsChartData(): any[] {
    return this.topProducts.slice(0, 5).map(product => ({
      name: product.product_name,
      value: product.total_revenue
    }));
  }

  getCategoryChartData(): any[] {
    return this.categoryRevenue.map(category => ({
      name: category.category_name,
      value: category.total_revenue
    }));
  }

  // Comparison calculations
  getRevenueChange(): number {
    if (!this.dashboardData?.comparison?.revenue_change) return 0;
    return parseFloat(this.dashboardData.comparison.revenue_change);
  }

  getOrdersChange(): number {
    if (!this.dashboardData?.comparison?.orders_change) return 0;
    return parseFloat(this.dashboardData.comparison.orders_change);
  }

  getCustomersChange(): number {
    if (!this.dashboardData?.comparison?.customers_change) return 0;
    return parseFloat(this.dashboardData.comparison.customers_change);
  }

  // Performance indicators
  getTodayRevenue(): number {
    return this.dashboardData?.today?.total_revenue || 0;
  }

  getTodayOrders(): number {
    return this.dashboardData?.today?.total_orders || 0;
  }

  getTodayCustomers(): number {
    return this.dashboardData?.today?.total_customers || 0;
  }

  getTodayProfit(): number {
    return this.dashboardData?.today?.total_profit || 0;
  }

  getAvgOrderValue(): number {
    return this.dashboardData?.today?.avg_order_value || 0;
  }

  // Period calculations
  getPeriodRevenue(): number {
    return this.dashboardData?.period?.total_revenue || 0;
  }

  getPeriodOrders(): number {
    return this.dashboardData?.period?.total_orders || 0;
  }

  getPeriodCustomers(): number {
    return this.dashboardData?.period?.total_customers || 0;
  }

  getPeriodProfit(): number {
    return this.dashboardData?.period?.total_profit || 0;
  }

  // Chart colors
  getChartColors(): string[] {
    return [
      '#0d6efd', '#6f42c1', '#d63384', '#dc3545', '#fd7e14',
      '#ffc107', '#198754', '#20c997', '#0dcaf0', '#6c757d'
    ];
  }

  // Navigation methods
  viewDetailedReports(): void {
    // Navigate to detailed reports
  }

  viewInventoryReports(): void {
    // Navigate to inventory reports
  }

  viewSalesReports(): void {
    // Navigate to sales reports
  }

  viewCustomerReports(): void {
    // Navigate to customer reports
  }
}
