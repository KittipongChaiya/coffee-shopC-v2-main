import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subject, takeUntil, combineLatest } from 'rxjs';

import { InventoryService, InventoryItem, InventoryStatistics, InventoryFilters } from '../../../core/services/inventory.service';
import { ReportsService, StockAlert } from '../../../core/services/reports.service';

@Component({
  selector: 'app-inventory-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './inventory-dashboard.component.html',
  styleUrls: ['./inventory-dashboard.component.scss']
})
export class InventoryDashboardComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  // Data properties
  inventory: InventoryItem[] = [];
  statistics: InventoryStatistics | null = null;
  lowStockItems: InventoryItem[] = [];
  criticalAlerts: StockAlert[] = [];
  loading = false;

  // Filter properties
  filters: InventoryFilters = {
    page: 1,
    limit: 20,
    sort_by: 'updated_at',
    sort_order: 'DESC'
  };

  // Search and filter
  searchTerm = '';
  selectedCategory = '';
  selectedStockStatus = '';

  // Pagination
  currentPage = 1;
  totalPages = 1;
  pageSize = 20;

  constructor(
    private inventoryService: InventoryService,
    private reportsService: ReportsService
  ) {}

  ngOnInit(): void {
    this.loadDashboardData();
    this.setupSubscriptions();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupSubscriptions(): void {
    // Subscribe to inventory data
    this.inventoryService.inventory$
      .pipe(takeUntil(this.destroy$))
      .subscribe(inventory => {
        this.inventory = inventory;
      });

    // Subscribe to statistics
    this.inventoryService.statistics$
      .pipe(takeUntil(this.destroy$))
      .subscribe(statistics => {
        this.statistics = statistics;
      });

    // Subscribe to loading state
    this.inventoryService.loading$
      .pipe(takeUntil(this.destroy$))
      .subscribe(loading => {
        this.loading = loading;
      });
  }

  private loadDashboardData(): void {
    // Load inventory with current filters
    this.loadInventory();

    // Load low stock items
    this.inventoryService.getLowStockItems()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (items) => {
          this.lowStockItems = items;
        },
        error: (error) => {
          console.error('Error loading low stock items:', error);
        }
      });

    // Load critical alerts
    this.reportsService.getCriticalAlerts(5)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (alerts) => {
          this.criticalAlerts = alerts;
        },
        error: (error) => {
          console.error('Error loading critical alerts:', error);
        }
      });
  }

  loadInventory(): void {
    this.inventoryService.getInventory(this.filters)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          // Data is automatically updated via subscriptions
          if (response.pagination) {
            this.currentPage = response.pagination.page;
            this.totalPages = Math.ceil(response.pagination.total / this.pageSize);
          }
        },
        error: (error) => {
          console.error('Error loading inventory:', error);
        }
      });
  }

  onSearch(): void {
    this.filters.search = this.searchTerm;
    this.filters.page = 1;
    this.loadInventory();
  }

  onFilterChange(): void {
    this.filters.category_id = this.selectedCategory ? parseInt(this.selectedCategory) : undefined;
    this.filters.stock_status = this.selectedStockStatus || undefined;
    this.filters.page = 1;
    this.loadInventory();
  }

  onSortChange(sortBy: string): void {
    if (this.filters.sort_by === sortBy) {
      this.filters.sort_order = this.filters.sort_order === 'ASC' ? 'DESC' : 'ASC';
    } else {
      this.filters.sort_by = sortBy;
      this.filters.sort_order = 'DESC';
    }
    this.loadInventory();
  }

  onPageChange(page: number): void {
    this.filters.page = page;
    this.currentPage = page;
    this.loadInventory();
  }

  refreshData(): void {
    this.loadDashboardData();
  }

  // Utility methods
  getStockStatusClass(status: string): string {
    return this.inventoryService.getStockStatusClass(status);
  }

  getStockStatusText(status: string): string {
    return this.inventoryService.getStockStatusText(status);
  }

  formatCurrency(amount: number): string {
    return this.inventoryService.formatCurrency(amount);
  }

  formatNumber(num: number): string {
    return this.inventoryService.formatNumber(num);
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

  // Navigation methods
  viewInventoryDetails(item: InventoryItem): void {
    // Navigate to inventory details
  }

  editInventory(item: InventoryItem): void {
    // Navigate to inventory edit
  }

  updateStock(item: InventoryItem): void {
    // Open stock update modal
  }

  resolveAlert(alert: StockAlert): void {
    this.reportsService.resolveAlert(alert.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          // Remove alert from list
          this.criticalAlerts = this.criticalAlerts.filter(a => a.id !== alert.id);
        },
        error: (error) => {
          console.error('Error resolving alert:', error);
        }
      });
  }

  // Statistics calculations
  getStockStatusPercentage(status: 'in_stock' | 'low_stock' | 'out_of_stock'): number {
    if (!this.statistics) return 0;
    
    const total = this.statistics.total_products;
    if (total === 0) return 0;

    switch (status) {
      case 'in_stock':
        return (this.statistics.in_stock / total) * 100;
      case 'low_stock':
        return (this.statistics.low_stock / total) * 100;
      case 'out_of_stock':
        return (this.statistics.out_of_stock / total) * 100;
      default:
        return 0;
    }
  }

  getProgressBarClass(status: string): string {
    switch (status) {
      case 'in_stock':
        return 'bg-success';
      case 'low_stock':
        return 'bg-warning';
      case 'out_of_stock':
        return 'bg-danger';
      default:
        return 'bg-secondary';
    }
  }
}
