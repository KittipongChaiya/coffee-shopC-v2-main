import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface Promotion {
  id: string;
  name: string;
  description?: string;
  code?: string;
  discount_type: 'percentage' | 'fixed_amount' | 'points_discount' | 'free_item';
  discount_value: number;
  min_order_amount: number;
  max_discount_amount?: number;
  points_required: number;
  usage_limit?: number;
  usage_limit_per_customer: number;
  current_usage: number;
  applicable_categories: string[];
  applicable_products: string[];
  minimum_membership_level: 'bronze' | 'silver' | 'gold' | 'platinum';
  start_date: string;
  end_date: string;
  status: 'active' | 'inactive' | 'expired' | 'scheduled';
  is_birthday_special: boolean;
  is_first_order_special: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  created_by_username?: string;
}

export interface PromotionValidation {
  promotion: Promotion;
  discount_amount: number;
  applicable: boolean;
  reason?: string;
}

export interface PromotionStats {
  promotion: Promotion;
  statistics: {
    total_usage: number;
    unique_customers: number;
    total_discount_given: number;
    avg_discount_per_use: number;
    first_used?: string;
    last_used?: string;
    usage_rate: string;
  };
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  errors?: any[];
}

@Injectable({
  providedIn: 'root'
})
export class PromotionService {
  private readonly apiUrl = `${environment.apiUrl}/promotions`;
  private activePromotionsSubject = new BehaviorSubject<Promotion[]>([]);
  private appliedPromotionSubject = new BehaviorSubject<Promotion | null>(null);

  public activePromotions$ = this.activePromotionsSubject.asObservable();
  public appliedPromotion$ = this.appliedPromotionSubject.asObservable();

  constructor(private http: HttpClient) {}

  // Public Promotion Methods
  getAllPromotions(options: {
    page?: number;
    limit?: number;
    status?: string;
    discount_type?: string;
    is_active_only?: boolean;
  } = {}): Observable<PaginatedResponse<Promotion>> {
    let params = new HttpParams();
    
    if (options.page) params = params.set('page', options.page.toString());
    if (options.limit) params = params.set('limit', options.limit.toString());
    if (options.status) params = params.set('status', options.status);
    if (options.discount_type) params = params.set('discount_type', options.discount_type);
    if (options.is_active_only) params = params.set('is_active_only', 'true');

    return this.http.get<PaginatedResponse<Promotion>>(this.apiUrl, { params });
  }

  getPromotionById(id: string): Observable<ApiResponse<Promotion>> {
    return this.http.get<ApiResponse<Promotion>>(`${this.apiUrl}/${id}`);
  }

  getPromotionByCode(code: string): Observable<ApiResponse<Promotion>> {
    return this.http.get<ApiResponse<Promotion>>(`${this.apiUrl}/code/${code}`);
  }

  // Customer Promotion Methods
  getActivePromotions(): Observable<ApiResponse<Promotion[]>> {
    return this.http.get<ApiResponse<Promotion[]>>(`${this.apiUrl}/customer/active`).pipe(
      tap(response => {
        if (response.success && response.data) {
          this.activePromotionsSubject.next(response.data);
        }
      })
    );
  }

  validatePromotionCode(code: string, orderAmount?: number, items?: any[]): Observable<ApiResponse<PromotionValidation>> {
    const body: any = { code };
    if (orderAmount) body.order_amount = orderAmount;
    if (items) body.items = items;

    return this.http.post<ApiResponse<PromotionValidation>>(`${this.apiUrl}/validate`, body);
  }

  // Admin Promotion Methods
  createPromotion(promotionData: Partial<Promotion>): Observable<ApiResponse<Promotion>> {
    return this.http.post<ApiResponse<Promotion>>(this.apiUrl, promotionData);
  }

  updatePromotion(id: string, promotionData: Partial<Promotion>): Observable<ApiResponse<Promotion>> {
    return this.http.put<ApiResponse<Promotion>>(`${this.apiUrl}/${id}`, promotionData);
  }

  deletePromotion(id: string): Observable<ApiResponse<Promotion>> {
    return this.http.delete<ApiResponse<Promotion>>(`${this.apiUrl}/${id}`);
  }

  getPromotionStats(id: string): Observable<ApiResponse<PromotionStats>> {
    return this.http.get<ApiResponse<PromotionStats>>(`${this.apiUrl}/${id}/stats`);
  }

  bulkUpdateStatus(promotionIds: string[], status: string): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.apiUrl}/bulk/status`, {
      promotion_ids: promotionIds,
      status
    });
  }

  // Utility Methods
  calculateDiscount(promotion: Promotion, orderAmount: number, applicableAmount?: number): number {
    const amount = applicableAmount || orderAmount;
    let discount = 0;

    switch (promotion.discount_type) {
      case 'percentage':
        discount = amount * (promotion.discount_value / 100);
        break;
      case 'fixed_amount':
        discount = promotion.discount_value;
        break;
      case 'points_discount':
        discount = promotion.discount_value;
        break;
      case 'free_item':
        discount = 0; // Handled separately
        break;
    }

    // Apply maximum discount limit
    if (promotion.max_discount_amount && discount > promotion.max_discount_amount) {
      discount = promotion.max_discount_amount;
    }

    // Ensure discount doesn't exceed order amount
    if (discount > orderAmount) {
      discount = orderAmount;
    }

    return Math.round(discount * 100) / 100;
  }

  getDiscountTypeLabel(type: string): string {
    switch (type) {
      case 'percentage': return 'เปอร์เซ็นต์';
      case 'fixed_amount': return 'จำนวนคงที่';
      case 'points_discount': return 'ส่วนลดแต้ม';
      case 'free_item': return 'ของแถม';
      default: return type;
    }
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'active': return 'ใช้งานได้';
      case 'inactive': return 'ไม่ใช้งาน';
      case 'expired': return 'หมดอายุ';
      case 'scheduled': return 'กำหนดการ';
      default: return status;
    }
  }

  getStatusColor(status: string): string {
    switch (status) {
      case 'active': return 'success';
      case 'inactive': return 'warning';
      case 'expired': return 'danger';
      case 'scheduled': return 'info';
      default: return 'secondary';
    }
  }

  getMembershipLevelLabel(level: string): string {
    switch (level) {
      case 'bronze': return 'บรอนซ์';
      case 'silver': return 'เงิน';
      case 'gold': return 'ทอง';
      case 'platinum': return 'แพลทินัม';
      default: return level;
    }
  }

  formatDiscountValue(promotion: Promotion): string {
    switch (promotion.discount_type) {
      case 'percentage':
        return `${promotion.discount_value}%`;
      case 'fixed_amount':
        return `฿${promotion.discount_value.toLocaleString()}`;
      case 'points_discount':
        return `${promotion.discount_value} แต้ม`;
      case 'free_item':
        return 'ของแถม';
      default:
        return promotion.discount_value.toString();
    }
  }

  isPromotionActive(promotion: Promotion): boolean {
    const now = new Date();
    const startDate = new Date(promotion.start_date);
    const endDate = new Date(promotion.end_date);
    
    return promotion.status === 'active' && 
           now >= startDate && 
           now <= endDate &&
           (!promotion.usage_limit || promotion.current_usage < promotion.usage_limit);
  }

  isPromotionExpiringSoon(promotion: Promotion, days: number = 7): boolean {
    const now = new Date();
    const endDate = new Date(promotion.end_date);
    const daysUntilExpiry = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    
    return daysUntilExpiry <= days && daysUntilExpiry > 0;
  }

  getUsagePercentage(promotion: Promotion): number {
    if (!promotion.usage_limit) return 0;
    return Math.round((promotion.current_usage / promotion.usage_limit) * 100);
  }

  validatePromotionData(promotion: Partial<Promotion>): string[] {
    const errors: string[] = [];

    if (!promotion.name || promotion.name.trim().length === 0) {
      errors.push('ชื่อโปรโมชั่นจำเป็นต้องระบุ');
    }

    if (!promotion.discount_type) {
      errors.push('ประเภทส่วนลดจำเป็นต้องระบุ');
    }

    if (promotion.discount_value === undefined || promotion.discount_value < 0) {
      errors.push('มูลค่าส่วนลดต้องเป็นค่าบวก');
    }

    if (promotion.discount_type === 'percentage' && promotion.discount_value && promotion.discount_value > 100) {
      errors.push('ส่วนลดเปอร์เซ็นต์ไม่สามารถเกิน 100%');
    }

    if (!promotion.start_date) {
      errors.push('วันที่เริ่มต้นจำเป็นต้องระบุ');
    }

    if (!promotion.end_date) {
      errors.push('วันที่สิ้นสุดจำเป็นต้องระบุ');
    }

    if (promotion.start_date && promotion.end_date && 
        new Date(promotion.start_date) >= new Date(promotion.end_date)) {
      errors.push('วันที่สิ้นสุดต้องหลังจากวันที่เริ่มต้น');
    }

    if (promotion.usage_limit && promotion.usage_limit <= 0) {
      errors.push('จำนวนครั้งที่ใช้ได้ต้องเป็นจำนวนบวก');
    }

    if (promotion.usage_limit_per_customer && promotion.usage_limit_per_customer <= 0) {
      errors.push('จำนวนครั้งที่ใช้ได้ต่อลูกค้าต้องเป็นจำนวนบวก');
    }

    return errors;
  }

  // State Management
  setAppliedPromotion(promotion: Promotion | null): void {
    this.appliedPromotionSubject.next(promotion);
  }

  getAppliedPromotion(): Promotion | null {
    return this.appliedPromotionSubject.value;
  }

  clearAppliedPromotion(): void {
    this.appliedPromotionSubject.next(null);
  }

  // Clear cached data
  clearCache(): void {
    this.activePromotionsSubject.next([]);
    this.appliedPromotionSubject.next(null);
  }
}
