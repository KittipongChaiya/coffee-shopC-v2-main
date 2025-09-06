import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface InventoryItem {
  id: number;
  product_id: number;
  product_name: string;
  product_price: number;
  category_name: string;
  stock_quantity: number;
  min_stock_level: number;
  max_stock_level: number;
  cost_per_unit: number;
  supplier_name?: string;
  supplier_contact?: string;
  last_restock_date?: string;
  expiry_date?: string;
  batch_number?: string;
  location: string;
  notes?: string;
  is_active: boolean;
  stock_status: 'in_stock' | 'low_stock' | 'out_of_stock';
  created_at: string;
  updated_at: string;
}

export interface StockMovement {
  id: number;
  inventory_id: number;
  product_id: number;
  product_name: string;
  movement_type: 'IN' | 'OUT' | 'ADJUSTMENT' | 'EXPIRED' | 'DAMAGED';
  quantity: number;
  previous_quantity: number;
  new_quantity: number;
  unit_cost: number;
  total_cost: number;
  reference_type?: 'ORDER' | 'PURCHASE' | 'MANUAL' | 'SYSTEM';
  reference_id?: number;
  reason?: string;
  performed_by?: number;
  performed_by_username?: string;
  created_at: string;
}

export interface InventoryStatistics {
  total_products: number;
  out_of_stock: number;
  low_stock: number;
  in_stock: number;
  total_inventory_value: number;
  avg_stock_quantity: number;
}

export interface StockAvailability {
  available: boolean;
  current_stock?: number;
  required?: number;
  reason?: string;
}

export interface CreateInventoryData {
  product_id: number;
  stock_quantity?: number;
  min_stock_level?: number;
  max_stock_level?: number;
  cost_per_unit?: number;
  supplier_name?: string;
  supplier_contact?: string;
  expiry_date?: string;
  batch_number?: string;
  location?: string;
  notes?: string;
}

export interface UpdateStockData {
  quantity_change: number;
  movement_type: 'IN' | 'OUT' | 'ADJUSTMENT' | 'EXPIRED' | 'DAMAGED';
  unit_cost?: number;
  reference_type?: 'ORDER' | 'PURCHASE' | 'MANUAL' | 'SYSTEM';
  reference_id?: number;
  reason?: string;
}

export interface InventoryFilters {
  category_id?: number;
  stock_status?: 'in_stock' | 'low_stock' | 'out_of_stock';
  search?: string;
  sort_by?: string;
  sort_order?: 'ASC' | 'DESC';
  page?: number;
  limit?: number;
}

export interface MovementFilters {
  inventory_id?: number;
  product_id?: number;
  movement_type?: string;
  reference_type?: string;
  date_from?: string;
  date_to?: string;
  sort_by?: string;
  sort_order?: 'ASC' | 'DESC';
  page?: number;
  limit?: number;
}

@Injectable({
  providedIn: 'root'
})
export class InventoryService {
  private readonly apiUrl = `${environment.apiUrl}/inventory`;
  
  // State management
  private inventorySubject = new BehaviorSubject<InventoryItem[]>([]);
  private statisticsSubject = new BehaviorSubject<InventoryStatistics | null>(null);
  private loadingSubject = new BehaviorSubject<boolean>(false);

  // Public observables
  public inventory$ = this.inventorySubject.asObservable();
  public statistics$ = this.statisticsSubject.asObservable();
  public loading$ = this.loadingSubject.asObservable();

  constructor(private http: HttpClient) {}

  // ===== INVENTORY MANAGEMENT =====

  /**
   * Get all inventory items with filters
   */
  getInventory(filters: InventoryFilters = {}): Observable<{
    inventory: InventoryItem[];
    statistics: InventoryStatistics;
    pagination: any;
  }> {
    this.loadingSubject.next(true);
    
    let params = new HttpParams();
    Object.keys(filters).forEach(key => {
      const value = (filters as any)[key];
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, value.toString());
      }
    });

    return this.http.get<any>(`${this.apiUrl}`, { params }).pipe(
      tap(response => {
        if (response.success) {
          this.inventorySubject.next(response.data.inventory);
          this.statisticsSubject.next(response.data.statistics);
        }
        this.loadingSubject.next(false);
      }),
      map(response => response.data)
    );
  }

  /**
   * Get inventory item by ID
   */
  getInventoryById(id: number): Observable<{
    inventory: InventoryItem;
    recent_movements: StockMovement[];
  }> {
    return this.http.get<any>(`${this.apiUrl}/${id}`).pipe(
      map(response => response.data)
    );
  }

  /**
   * Get inventory by product ID
   */
  getInventoryByProduct(productId: number): Observable<InventoryItem> {
    return this.http.get<any>(`${this.apiUrl}/product/${productId}`).pipe(
      map(response => response.data)
    );
  }

  /**
   * Create new inventory record
   */
  createInventory(data: CreateInventoryData): Observable<InventoryItem> {
    return this.http.post<any>(`${this.apiUrl}`, data).pipe(
      tap(() => {
        // Refresh inventory list
        this.refreshInventory();
      }),
      map(response => response.data)
    );
  }

  /**
   * Update inventory record
   */
  updateInventory(id: number, data: Partial<InventoryItem>): Observable<InventoryItem> {
    return this.http.put<any>(`${this.apiUrl}/${id}`, data).pipe(
      tap(() => {
        // Refresh inventory list
        this.refreshInventory();
      }),
      map(response => response.data)
    );
  }

  /**
   * Update stock quantity
   */
  updateStock(productId: number, data: UpdateStockData): Observable<InventoryItem> {
    return this.http.patch<any>(`${this.apiUrl}/product/${productId}/stock`, data).pipe(
      tap(() => {
        // Refresh inventory list
        this.refreshInventory();
      }),
      map(response => response.data)
    );
  }

  /**
   * Check stock availability
   */
  checkAvailability(productId: number, quantity: number): Observable<StockAvailability> {
    const params = new HttpParams().set('quantity', quantity.toString());
    return this.http.get<any>(`${this.apiUrl}/product/${productId}/availability`, { params }).pipe(
      map(response => response.data)
    );
  }

  /**
   * Get low stock items
   */
  getLowStockItems(): Observable<InventoryItem[]> {
    return this.http.get<any>(`${this.apiUrl}/low-stock`).pipe(
      map(response => response.data)
    );
  }

  /**
   * Get inventory statistics
   */
  getStatistics(): Observable<InventoryStatistics> {
    return this.http.get<any>(`${this.apiUrl}/statistics`).pipe(
      tap(response => {
        if (response.success) {
          this.statisticsSubject.next(response.data);
        }
      }),
      map(response => response.data)
    );
  }

  /**
   * Delete inventory (soft delete)
   */
  deleteInventory(id: number): Observable<void> {
    return this.http.delete<any>(`${this.apiUrl}/${id}`).pipe(
      tap(() => {
        // Refresh inventory list
        this.refreshInventory();
      }),
      map(() => void 0)
    );
  }

  /**
   * Restore deleted inventory
   */
  restoreInventory(id: number): Observable<InventoryItem> {
    return this.http.patch<any>(`${this.apiUrl}/${id}/restore`, {}).pipe(
      tap(() => {
        // Refresh inventory list
        this.refreshInventory();
      }),
      map(response => response.data)
    );
  }

  // ===== STOCK MOVEMENTS =====

  /**
   * Get stock movements with filters
   */
  getStockMovements(filters: MovementFilters = {}): Observable<{
    movements: StockMovement[];
    summary: any;
    pagination: any;
  }> {
    let params = new HttpParams();
    Object.keys(filters).forEach(key => {
      const value = (filters as any)[key];
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, value.toString());
      }
    });

    return this.http.get<any>(`${this.apiUrl}/movements`, { params }).pipe(
      map(response => response.data)
    );
  }

  /**
   * Get recent stock movements
   */
  getRecentMovements(limit: number = 10): Observable<StockMovement[]> {
    const params = new HttpParams().set('limit', limit.toString());
    return this.http.get<any>(`${this.apiUrl}/movements/recent`, { params }).pipe(
      map(response => response.data)
    );
  }

  // ===== UTILITY METHODS =====

  /**
   * Refresh inventory data
   */
  refreshInventory(): void {
    this.getInventory().subscribe();
  }

  /**
   * Clear inventory state
   */
  clearInventoryState(): void {
    this.inventorySubject.next([]);
    this.statisticsSubject.next(null);
    this.loadingSubject.next(false);
  }

  /**
   * Get stock status color class
   */
  getStockStatusClass(status: string): string {
    switch (status) {
      case 'in_stock':
        return 'text-success';
      case 'low_stock':
        return 'text-warning';
      case 'out_of_stock':
        return 'text-danger';
      default:
        return 'text-muted';
    }
  }

  /**
   * Get stock status display text
   */
  getStockStatusText(status: string): string {
    switch (status) {
      case 'in_stock':
        return 'มีสต็อก';
      case 'low_stock':
        return 'สต็อกน้อย';
      case 'out_of_stock':
        return 'หมดสต็อก';
      default:
        return 'ไม่ทราบสถานะ';
    }
  }

  /**
   * Get movement type display text
   */
  getMovementTypeText(type: string): string {
    switch (type) {
      case 'IN':
        return 'เข้าสต็อก';
      case 'OUT':
        return 'ออกสต็อก';
      case 'ADJUSTMENT':
        return 'ปรับปรุง';
      case 'EXPIRED':
        return 'หมดอายุ';
      case 'DAMAGED':
        return 'เสียหาย';
      default:
        return type;
    }
  }

  /**
   * Get movement type color class
   */
  getMovementTypeClass(type: string): string {
    switch (type) {
      case 'IN':
        return 'text-success';
      case 'OUT':
        return 'text-primary';
      case 'ADJUSTMENT':
        return 'text-info';
      case 'EXPIRED':
      case 'DAMAGED':
        return 'text-danger';
      default:
        return 'text-muted';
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
}
