import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Review {
  id: number;
  customer_id: number;
  order_id?: number;
  product_id: number;
  rating: number;
  review_text?: string;
  is_verified: boolean;
  is_published: boolean;
  helpful_count: number;
  customer_name?: string;
  product_name?: string;
  product_image?: string;
  created_at: string;
  updated_at: string;
}

export interface ProductRating {
  avg_rating: number;
  total_reviews: number;
}

export interface ReviewStatistics {
  total_reviews: number;
  avg_rating: number;
  rating_distribution: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
  verified_reviews: number;
}

export interface CreateReviewRequest {
  order_id?: number;
  product_id: number;
  rating: number;
  review_text?: string;
}

export interface UpdateReviewRequest {
  rating?: number;
  review_text?: string;
  is_published?: boolean;
}

export interface ReviewEligibility {
  canReview: boolean;
  reason?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ReviewService {
  private apiUrl = `${environment.apiUrl}/reviews`;

  constructor(private http: HttpClient) {}

  // สร้างรีวิวใหม่
  createReview(review: CreateReviewRequest): Observable<any> {
    return this.http.post<any>(this.apiUrl, review);
  }

  // ดึงรีวิวของสินค้า
  getProductReviews(productId: number, options: {
    page?: number;
    limit?: number;
    rating?: number;
    verified_only?: boolean;
  } = {}): Observable<any> {
    let params = new HttpParams();
    
    if (options.page) params = params.set('page', options.page.toString());
    if (options.limit) params = params.set('limit', options.limit.toString());
    if (options.rating) params = params.set('rating', options.rating.toString());
    if (options.verified_only) params = params.set('verified_only', options.verified_only.toString());

    return this.http.get<any>(`${this.apiUrl}/product/${productId}`, { params });
  }

  // ดึงรีวิวของลูกค้า
  getCustomerReviews(options: {
    page?: number;
    limit?: number;
  } = {}): Observable<any> {
    let params = new HttpParams();
    
    if (options.page) params = params.set('page', options.page.toString());
    if (options.limit) params = params.set('limit', options.limit.toString());

    return this.http.get<any>(`${this.apiUrl}/my-reviews`, { params });
  }

  // ดึงคะแนนเฉลี่ยของสินค้า
  getProductRating(productId: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/product/${productId}/rating`);
  }

  // ดึงสถิติรีวิว
  getReviewStatistics(productId?: number): Observable<any> {
    let params = new HttpParams();
    if (productId) params = params.set('productId', productId.toString());
    
    return this.http.get<any>(`${this.apiUrl}/statistics`, { params });
  }

  // ดึงรีวิวยอดนิยม
  getPopularReviews(productId: number, limit: number = 5): Observable<any> {
    const params = new HttpParams().set('limit', limit.toString());
    return this.http.get<any>(`${this.apiUrl}/product/${productId}/popular`, { params });
  }

  // ดึงรีวิวล่าสุด
  getRecentReviews(limit: number = 10): Observable<any> {
    const params = new HttpParams().set('limit', limit.toString());
    return this.http.get<any>(`${this.apiUrl}/recent`, { params });
  }

  // ทำเครื่องหมายรีวิวว่ามีประโยชน์
  markAsHelpful(reviewId: number): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${reviewId}/helpful`, {});
  }

  // อัปเดตรีวิว
  updateReview(reviewId: number, updateData: UpdateReviewRequest): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${reviewId}`, updateData);
  }

  // ลบรีวิว
  deleteReview(reviewId: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${reviewId}`);
  }

  // ดึงรีวิวตาม ID
  getReviewById(reviewId: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/${reviewId}`);
  }

  // ตรวจสอบสิทธิ์การรีวิว
  checkReviewEligibility(productId: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/product/${productId}/can-review`);
  }

  // ดึงรีวิวทั้งหมด (สำหรับ Admin)
  getAllReviews(options: {
    page?: number;
    limit?: number;
    product_id?: number;
    customer_id?: number;
    rating?: number;
    is_published?: boolean;
  } = {}): Observable<any> {
    let params = new HttpParams();
    
    if (options.page) params = params.set('page', options.page.toString());
    if (options.limit) params = params.set('limit', options.limit.toString());
    if (options.product_id) params = params.set('product_id', options.product_id.toString());
    if (options.customer_id) params = params.set('customer_id', options.customer_id.toString());
    if (options.rating) params = params.set('rating', options.rating.toString());
    if (options.is_published !== undefined) params = params.set('is_published', options.is_published.toString());

    return this.http.get<any>(`${this.apiUrl}/admin/all`, { params });
  }

  // อัปเดตสถานะการเผยแพร่รีวิว (สำหรับ Admin)
  updatePublishStatus(reviewId: number, isPublished: boolean): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${reviewId}/publish-status`, {
      is_published: isPublished
    });
  }

  // Helper methods สำหรับการจัดการข้อมูล
  calculateAverageRating(reviews: Review[]): number {
    if (reviews.length === 0) return 0;
    const total = reviews.reduce((sum, review) => sum + review.rating, 0);
    return Math.round((total / reviews.length) * 10) / 10;
  }

  getRatingDistribution(reviews: Review[]): { [key: number]: number } {
    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    reviews.forEach(review => {
      distribution[review.rating]++;
    });
    return distribution;
  }

  getVerifiedReviews(reviews: Review[]): Review[] {
    return reviews.filter(review => review.is_verified);
  }

  getPublishedReviews(reviews: Review[]): Review[] {
    return reviews.filter(review => review.is_published);
  }

  sortReviewsByHelpful(reviews: Review[]): Review[] {
    return [...reviews].sort((a, b) => b.helpful_count - a.helpful_count);
  }

  sortReviewsByDate(reviews: Review[], ascending: boolean = false): Review[] {
    return [...reviews].sort((a, b) => {
      const dateA = new Date(a.created_at).getTime();
      const dateB = new Date(b.created_at).getTime();
      return ascending ? dateA - dateB : dateB - dateA;
    });
  }

  sortReviewsByRating(reviews: Review[], ascending: boolean = false): Review[] {
    return [...reviews].sort((a, b) => {
      return ascending ? a.rating - b.rating : b.rating - a.rating;
    });
  }

  filterReviewsByRating(reviews: Review[], rating: number): Review[] {
    return reviews.filter(review => review.rating === rating);
  }

  filterReviewsByText(reviews: Review[], searchText: string): Review[] {
    if (!searchText.trim()) return reviews;
    
    const searchLower = searchText.toLowerCase();
    return reviews.filter(review => 
      review.review_text?.toLowerCase().includes(searchLower) ||
      review.customer_name?.toLowerCase().includes(searchLower) ||
      review.product_name?.toLowerCase().includes(searchLower)
    );
  }

  // สร้าง star rating array สำหรับแสดงผล
  getStarArray(rating: number): boolean[] {
    return Array(5).fill(false).map((_, index) => index < rating);
  }

  // แปลงคะแนนเป็นเปอร์เซ็นต์
  ratingToPercentage(rating: number): number {
    return (rating / 5) * 100;
  }

  // ตรวจสอบว่ารีวิวเป็นของผู้ใช้ปัจจุบันหรือไม่
  isOwnReview(review: Review, currentUserId: number): boolean {
    return review.customer_id === currentUserId;
  }

  // คำนวณเวลาที่ผ่านมาตั้งแต่สร้างรีวิว
  getTimeAgo(createdAt: string): string {
    const now = new Date();
    const created = new Date(createdAt);
    const diffMs = now.getTime() - created.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) {
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      if (diffHours === 0) {
        const diffMinutes = Math.floor(diffMs / (1000 * 60));
        return `${diffMinutes} นาทีที่แล้ว`;
      }
      return `${diffHours} ชั่วโมงที่แล้ว`;
    } else if (diffDays === 1) {
      return 'เมื่อวาน';
    } else if (diffDays < 7) {
      return `${diffDays} วันที่แล้ว`;
    } else if (diffDays < 30) {
      const diffWeeks = Math.floor(diffDays / 7);
      return `${diffWeeks} สัปดาห์ที่แล้ว`;
    } else if (diffDays < 365) {
      const diffMonths = Math.floor(diffDays / 30);
      return `${diffMonths} เดือนที่แล้ว`;
    } else {
      const diffYears = Math.floor(diffDays / 365);
      return `${diffYears} ปีที่แล้ว`;
    }
  }
}
