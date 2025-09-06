import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface CustomerProfile {
  id: string;
  user_id: string;
  date_of_birth?: string;
  points: number;
  total_points_earned: number;
  membership_level: 'bronze' | 'silver' | 'gold' | 'platinum';
  membership_since: string;
  last_visit?: string;
  total_orders: number;
  total_spent: number;
  preferred_contact_method: 'email' | 'sms' | 'both' | 'none';
  marketing_consent: boolean;
  birthday_reward_claimed_year?: number;
  created_at: string;
  updated_at: string;
  user?: {
    username: string;
    email: string;
    first_name: string;
    last_name: string;
    phone: string;
  };
}

export interface PointTransaction {
  id: string;
  customer_id: string;
  order_id?: string;
  promotion_id?: string;
  points: number;
  transaction_type: 'earn' | 'redeem' | 'expire' | 'bonus' | 'refund';
  description: string;
  reference_number?: string;
  expires_at?: string;
  is_expired: boolean;
  created_at: string;
  order_number?: string;
  promotion_name?: string;
}

export interface CustomerStatistics {
  points: number;
  total_points_earned: number;
  membership_level: string;
  total_orders: number;
  total_spent: number;
  last_visit?: string;
  points_earned_last_30_days: number;
  orders_last_30_days: number;
  spent_last_30_days: number;
}

export interface PointBalance {
  points: number;
  total_points_earned: number;
  active_earned_points: number;
  total_redeemed_points: number;
  total_expired_points: number;
}

export interface BirthdayReward {
  eligible: boolean;
  is_birthday_today: boolean;
  already_claimed: boolean;
  birth_month: number;
  birth_day: number;
  reason?: string;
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
export class CustomerService {
  private readonly apiUrl = `${environment.apiUrl}/customers`;
  private profileSubject = new BehaviorSubject<CustomerProfile | null>(null);
  private pointsSubject = new BehaviorSubject<number>(0);

  public profile$ = this.profileSubject.asObservable();
  public points$ = this.pointsSubject.asObservable();

  constructor(private http: HttpClient) {}

  // Profile Management
  getProfile(): Observable<ApiResponse<CustomerProfile>> {
    return this.http.get<ApiResponse<CustomerProfile>>(`${this.apiUrl}/profile`).pipe(
      tap(response => {
        if (response.success && response.data) {
          this.profileSubject.next(response.data);
          this.pointsSubject.next(response.data.points);
        }
      })
    );
  }

  createProfile(profileData: Partial<CustomerProfile>): Observable<ApiResponse<CustomerProfile>> {
    return this.http.post<ApiResponse<CustomerProfile>>(`${this.apiUrl}/profile`, profileData).pipe(
      tap(response => {
        if (response.success && response.data) {
          this.profileSubject.next(response.data);
          this.pointsSubject.next(response.data.points);
        }
      })
    );
  }

  updateProfile(profileData: Partial<CustomerProfile>): Observable<ApiResponse<CustomerProfile>> {
    return this.http.put<ApiResponse<CustomerProfile>>(`${this.apiUrl}/profile`, profileData).pipe(
      tap(response => {
        if (response.success && response.data) {
          this.profileSubject.next(response.data);
          this.pointsSubject.next(response.data.points);
        }
      })
    );
  }

  getStatistics(): Observable<ApiResponse<CustomerStatistics>> {
    return this.http.get<ApiResponse<CustomerStatistics>>(`${this.apiUrl}/statistics`);
  }

  // Points Management
  getPointBalance(): Observable<ApiResponse<PointBalance>> {
    return this.http.get<ApiResponse<PointBalance>>(`${this.apiUrl}/points/balance`).pipe(
      tap(response => {
        if (response.success && response.data) {
          this.pointsSubject.next(response.data.points);
        }
      })
    );
  }

  getPointTransactions(options: {
    page?: number;
    limit?: number;
    transaction_type?: string;
    start_date?: string;
    end_date?: string;
  } = {}): Observable<PaginatedResponse<PointTransaction>> {
    let params = new HttpParams();
    
    if (options.page) params = params.set('page', options.page.toString());
    if (options.limit) params = params.set('limit', options.limit.toString());
    if (options.transaction_type) params = params.set('transaction_type', options.transaction_type);
    if (options.start_date) params = params.set('start_date', options.start_date);
    if (options.end_date) params = params.set('end_date', options.end_date);

    return this.http.get<PaginatedResponse<PointTransaction>>(`${this.apiUrl}/points/transactions`, { params });
  }

  getExpiringPoints(days: number = 30): Observable<ApiResponse<PointTransaction[]>> {
    const params = new HttpParams().set('days', days.toString());
    return this.http.get<ApiResponse<PointTransaction[]>>(`${this.apiUrl}/points/expiring`, { params });
  }

  getTransactionSummary(period: string = '30 days'): Observable<ApiResponse<any>> {
    const params = new HttpParams().set('period', period);
    return this.http.get<ApiResponse<any>>(`${this.apiUrl}/points/summary`, { params });
  }

  // Birthday Rewards
  checkBirthdayReward(): Observable<ApiResponse<BirthdayReward>> {
    return this.http.get<ApiResponse<BirthdayReward>>(`${this.apiUrl}/birthday/check`);
  }

  claimBirthdayReward(): Observable<ApiResponse<{ points_awarded: number }>> {
    return this.http.post<ApiResponse<{ points_awarded: number }>>(`${this.apiUrl}/birthday/claim`, {}).pipe(
      tap(response => {
        if (response.success) {
          // Refresh profile to get updated points
          this.getProfile().subscribe();
        }
      })
    );
  }

  // Admin Functions
  getAllCustomers(options: {
    page?: number;
    limit?: number;
    membership_level?: string;
    sort_by?: string;
    sort_order?: string;
  } = {}): Observable<PaginatedResponse<CustomerProfile>> {
    let params = new HttpParams();
    
    if (options.page) params = params.set('page', options.page.toString());
    if (options.limit) params = params.set('limit', options.limit.toString());
    if (options.membership_level) params = params.set('membership_level', options.membership_level);
    if (options.sort_by) params = params.set('sort_by', options.sort_by);
    if (options.sort_order) params = params.set('sort_order', options.sort_order);

    return this.http.get<PaginatedResponse<CustomerProfile>>(`${this.apiUrl}/admin/all`, { params });
  }

  getTopCustomers(limit: number = 10): Observable<ApiResponse<CustomerProfile[]>> {
    const params = new HttpParams().set('limit', limit.toString());
    return this.http.get<ApiResponse<CustomerProfile[]>>(`${this.apiUrl}/admin/top`, { params });
  }

  getCustomerById(id: string): Observable<ApiResponse<CustomerProfile>> {
    return this.http.get<ApiResponse<CustomerProfile>>(`${this.apiUrl}/admin/${id}`);
  }

  awardBonusPoints(customerId: string, points: number, description?: string): Observable<ApiResponse<PointTransaction>> {
    return this.http.post<ApiResponse<PointTransaction>>(`${this.apiUrl}/admin/bonus-points`, {
      customer_id: customerId,
      points,
      description
    });
  }

  // Utility Methods
  getMembershipLevelColor(level: string): string {
    switch (level) {
      case 'bronze': return '#CD7F32';
      case 'silver': return '#C0C0C0';
      case 'gold': return '#FFD700';
      case 'platinum': return '#E5E4E2';
      default: return '#CD7F32';
    }
  }

  getMembershipLevelIcon(level: string): string {
    switch (level) {
      case 'bronze': return '🥉';
      case 'silver': return '🥈';
      case 'gold': return '🥇';
      case 'platinum': return '💎';
      default: return '🥉';
    }
  }

  formatPoints(points: number): string {
    return points.toLocaleString();
  }

  calculatePointsToNextLevel(currentSpent: number, currentLevel: string): { nextLevel: string; pointsNeeded: number } {
    const levels = {
      bronze: { min: 0, max: 5000, next: 'silver' },
      silver: { min: 5000, max: 20000, next: 'gold' },
      gold: { min: 20000, max: 50000, next: 'platinum' },
      platinum: { min: 50000, max: Infinity, next: null }
    };

    const current = levels[currentLevel as keyof typeof levels];
    if (!current || !current.next) {
      return { nextLevel: 'Max Level', pointsNeeded: 0 };
    }

    const nextLevelMin = levels[current.next as keyof typeof levels].min;
    return {
      nextLevel: current.next,
      pointsNeeded: Math.max(0, nextLevelMin - currentSpent)
    };
  }

  // Clear cached data
  clearCache(): void {
    this.profileSubject.next(null);
    this.pointsSubject.next(0);
  }
}
