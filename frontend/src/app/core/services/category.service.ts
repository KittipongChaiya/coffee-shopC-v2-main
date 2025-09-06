import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface Category {
  id: number;
  name: string;
  description?: string;
  image_url?: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  product_count?: number;
  available_product_count?: number;
}

export interface CategoryResponse {
  success: boolean;
  message: string;
  data: Category | Category[];
  count?: number;
}

export interface CategoryStats {
  total_categories: number;
  active_categories: number;
  total_products: number;
  available_products: number;
  categories_with_products: number;
  empty_categories: number;
}

@Injectable({
  providedIn: 'root'
})
export class CategoryService {
  private apiUrl = `${environment.apiUrl}/categories`;
  private categoriesSubject = new BehaviorSubject<Category[]>([]);
  public categories$ = this.categoriesSubject.asObservable();

  constructor(private http: HttpClient) {}

  // Get all categories
  getCategories(includeInactive = false, withProductCount = false): Observable<CategoryResponse> {
    let params = new HttpParams();
    if (includeInactive) {
      params = params.set('include_inactive', 'true');
    }
    if (withProductCount) {
      params = params.set('with_product_count', 'true');
    }

    return this.http.get<CategoryResponse>(this.apiUrl, { params }).pipe(
      tap(response => {
        if (response.success && Array.isArray(response.data)) {
          this.categoriesSubject.next(response.data);
        }
      })
    );
  }

  // Get category by ID
  getCategoryById(id: number): Observable<CategoryResponse> {
    return this.http.get<CategoryResponse>(`${this.apiUrl}/${id}`);
  }

  // Create new category
  createCategory(categoryData: Partial<Category>): Observable<CategoryResponse> {
    return this.http.post<CategoryResponse>(this.apiUrl, categoryData).pipe(
      tap(response => {
        if (response.success) {
          this.refreshCategories();
        }
      })
    );
  }

  // Update category
  updateCategory(id: number, categoryData: Partial<Category>): Observable<CategoryResponse> {
    return this.http.put<CategoryResponse>(`${this.apiUrl}/${id}`, categoryData).pipe(
      tap(response => {
        if (response.success) {
          this.refreshCategories();
        }
      })
    );
  }

  // Delete category
  deleteCategory(id: number, hardDelete = false): Observable<CategoryResponse> {
    let params = new HttpParams();
    if (hardDelete) {
      params = params.set('hard_delete', 'true');
    }

    return this.http.delete<CategoryResponse>(`${this.apiUrl}/${id}`, { params }).pipe(
      tap(response => {
        if (response.success) {
          this.refreshCategories();
        }
      })
    );
  }

  // Restore category
  restoreCategory(id: number): Observable<CategoryResponse> {
    return this.http.post<CategoryResponse>(`${this.apiUrl}/${id}/restore`, {}).pipe(
      tap(response => {
        if (response.success) {
          this.refreshCategories();
        }
      })
    );
  }

  // Reorder categories
  reorderCategories(categories: { id: number; sort_order: number }[]): Observable<CategoryResponse> {
    return this.http.post<CategoryResponse>(`${this.apiUrl}/reorder`, { categories }).pipe(
      tap(response => {
        if (response.success) {
          this.refreshCategories();
        }
      })
    );
  }

  // Get category statistics
  getCategoryStats(): Observable<{ success: boolean; message: string; data: CategoryStats }> {
    return this.http.get<{ success: boolean; message: string; data: CategoryStats }>(`${this.apiUrl}/stats/overview`);
  }

  // Refresh categories list
  private refreshCategories(): void {
    this.getCategories(false, true).subscribe();
  }

  // Get current categories from subject
  getCurrentCategories(): Category[] {
    return this.categoriesSubject.value;
  }

  // Clear categories cache
  clearCache(): void {
    this.categoriesSubject.next([]);
  }

  // Validate category data
  validateCategory(category: Partial<Category>): string[] {
    const errors: string[] = [];

    if (!category.name || category.name.trim().length < 2) {
      errors.push('ชื่อหมวดหมู่ต้องมีอย่างน้อย 2 ตัวอักษร');
    }

    if (category.name && category.name.length > 100) {
      errors.push('ชื่อหมวดหมู่ต้องไม่เกิน 100 ตัวอักษร');
    }

    if (category.description && category.description.length > 1000) {
      errors.push('คำอธิบายต้องไม่เกิน 1000 ตัวอักษร');
    }

    if (category.image_url && category.image_url.length > 255) {
      errors.push('URL รูปภาพต้องไม่เกิน 255 ตัวอักษร');
    }

    if (category.sort_order !== undefined && (category.sort_order < 0 || !Number.isInteger(category.sort_order))) {
      errors.push('ลำดับการแสดงต้องเป็นจำนวนเต็มที่ไม่ติดลบ');
    }

    return errors;
  }

  // Search categories
  searchCategories(searchTerm: string): Category[] {
    const categories = this.getCurrentCategories();
    if (!searchTerm.trim()) {
      return categories;
    }

    const term = searchTerm.toLowerCase().trim();
    return categories.filter(category =>
      category.name.toLowerCase().includes(term) ||
      (category.description && category.description.toLowerCase().includes(term))
    );
  }

  // Filter categories
  filterCategories(filters: {
    isActive?: boolean;
    hasProducts?: boolean;
    isEmpty?: boolean;
  }): Category[] {
    let categories = this.getCurrentCategories();

    if (filters.isActive !== undefined) {
      categories = categories.filter(cat => cat.is_active === filters.isActive);
    }

    if (filters.hasProducts !== undefined) {
      if (filters.hasProducts) {
        categories = categories.filter(cat => (cat.product_count || 0) > 0);
      } else {
        categories = categories.filter(cat => (cat.product_count || 0) === 0);
      }
    }

    if (filters.isEmpty !== undefined) {
      if (filters.isEmpty) {
        categories = categories.filter(cat => (cat.available_product_count || 0) === 0);
      } else {
        categories = categories.filter(cat => (cat.available_product_count || 0) > 0);
      }
    }

    return categories;
  }
}
