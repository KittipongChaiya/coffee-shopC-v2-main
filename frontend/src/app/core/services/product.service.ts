import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface Product {
  id: number;
  category_id: number;
  name: string;
  description?: string;
  price: number;
  image_url?: string;
  sort_order: number;
  is_available: boolean;
  is_featured: boolean;
  preparation_time: number;
  calories?: number;
  allergens?: string[];
  tags?: string[];
  created_at: string;
  updated_at: string;
  category_name?: string;
  variants?: ProductVariant[];
  ingredients?: ProductIngredient[];
}

export interface ProductVariant {
  id: number;
  product_id: number;
  name: string;
  type: string;
  price_modifier: number;
  is_default: boolean;
  is_available: boolean;
  created_at: string;
}

export interface ProductIngredient {
  id: number;
  product_id: number;
  name: string;
  is_removable: boolean;
  extra_cost: number;
  is_available: boolean;
  created_at: string;
}

export interface ProductResponse {
  success: boolean;
  message: string;
  data: Product | Product[];
  count?: number;
  filters?: any;
}

export interface ProductStats {
  total_products: number;
  available_products: number;
  unavailable_products: number;
  featured_products: number;
  average_price: string;
  price_range: {
    min: number;
    max: number;
  };
  category_breakdown: { [key: string]: any };
}

export interface ProductFilters {
  category_id?: number;
  is_available?: boolean;
  is_featured?: boolean;
  search?: string;
  tags?: string[];
  include_inactive_categories?: boolean;
  max_price?: number;
  min_price?: number;
}

@Injectable({
  providedIn: 'root'
})
export class ProductService {
  private apiUrl = `${environment.apiUrl}/products`;
  private productsSubject = new BehaviorSubject<Product[]>([]);
  public products$ = this.productsSubject.asObservable();

  constructor(private http: HttpClient) {}

  // Get all products with filters
  getProducts(filters: ProductFilters = {}): Observable<ProductResponse> {
    let params = new HttpParams();
    
    Object.keys(filters).forEach(key => {
      const value = filters[key as keyof ProductFilters];
      if (value !== undefined && value !== null) {
        if (Array.isArray(value)) {
          params = params.set(key, value.join(','));
        } else {
          params = params.set(key, value.toString());
        }
      }
    });

    return this.http.get<ProductResponse>(this.apiUrl, { params }).pipe(
      tap(response => {
        if (response.success && Array.isArray(response.data)) {
          this.productsSubject.next(response.data);
        }
      })
    );
  }

  // Get product by ID
  getProductById(id: number, includeVariants = false, includeIngredients = false): Observable<ProductResponse> {
    let params = new HttpParams();
    if (includeVariants) {
      params = params.set('include_variants', 'true');
    }
    if (includeIngredients) {
      params = params.set('include_ingredients', 'true');
    }

    return this.http.get<ProductResponse>(`${this.apiUrl}/${id}`, { params });
  }

  // Get products by category
  getProductsByCategory(categoryId: number, availableOnly = true): Observable<ProductResponse> {
    let params = new HttpParams();
    if (!availableOnly) {
      params = params.set('available_only', 'false');
    }

    return this.http.get<ProductResponse>(`${this.apiUrl}/category/${categoryId}`, { params });
  }

  // Get featured products
  getFeaturedProducts(): Observable<ProductResponse> {
    return this.http.get<ProductResponse>(`${this.apiUrl}/featured`);
  }

  // Search products
  searchProducts(searchTerm: string, filters: Partial<ProductFilters> = {}): Observable<ProductResponse> {
    let params = new HttpParams().set('q', searchTerm);
    
    Object.keys(filters).forEach(key => {
      const value = filters[key as keyof ProductFilters];
      if (value !== undefined && value !== null) {
        params = params.set(key, value.toString());
      }
    });

    return this.http.get<ProductResponse>(`${this.apiUrl}/search`, { params });
  }

  // Create new product
  createProduct(productData: Partial<Product>): Observable<ProductResponse> {
    return this.http.post<ProductResponse>(this.apiUrl, productData).pipe(
      tap(response => {
        if (response.success) {
          this.refreshProducts();
        }
      })
    );
  }

  // Update product
  updateProduct(id: number, productData: Partial<Product>): Observable<ProductResponse> {
    return this.http.put<ProductResponse>(`${this.apiUrl}/${id}`, productData).pipe(
      tap(response => {
        if (response.success) {
          this.refreshProducts();
        }
      })
    );
  }

  // Delete product
  deleteProduct(id: number, hardDelete = false): Observable<ProductResponse> {
    let params = new HttpParams();
    if (hardDelete) {
      params = params.set('hard_delete', 'true');
    }

    return this.http.delete<ProductResponse>(`${this.apiUrl}/${id}`, { params }).pipe(
      tap(response => {
        if (response.success) {
          this.refreshProducts();
        }
      })
    );
  }

  // Reorder products in category
  reorderProducts(categoryId: number, products: { id: number; sort_order: number }[]): Observable<ProductResponse> {
    return this.http.post<ProductResponse>(`${this.apiUrl}/category/${categoryId}/reorder`, { products }).pipe(
      tap(response => {
        if (response.success) {
          this.refreshProducts();
        }
      })
    );
  }

  // Toggle product availability
  toggleAvailability(id: number): Observable<ProductResponse> {
    return this.http.post<ProductResponse>(`${this.apiUrl}/${id}/toggle-availability`, {}).pipe(
      tap(response => {
        if (response.success) {
          this.refreshProducts();
        }
      })
    );
  }

  // Toggle featured status
  toggleFeatured(id: number): Observable<ProductResponse> {
    return this.http.post<ProductResponse>(`${this.apiUrl}/${id}/toggle-featured`, {}).pipe(
      tap(response => {
        if (response.success) {
          this.refreshProducts();
        }
      })
    );
  }

  // Get product statistics
  getProductStats(): Observable<{ success: boolean; message: string; data: ProductStats }> {
    return this.http.get<{ success: boolean; message: string; data: ProductStats }>(`${this.apiUrl}/stats/overview`);
  }

  // Refresh products list
  private refreshProducts(): void {
    this.getProducts().subscribe();
  }

  // Get current products from subject
  getCurrentProducts(): Product[] {
    return this.productsSubject.value;
  }

  // Clear products cache
  clearCache(): void {
    this.productsSubject.next([]);
  }

  // Validate product data
  validateProduct(product: Partial<Product>): string[] {
    const errors: string[] = [];

    if (!product.name || product.name.trim().length < 2) {
      errors.push('ชื่อสินค้าต้องมีอย่างน้อย 2 ตัวอักษร');
    }

    if (product.name && product.name.length > 100) {
      errors.push('ชื่อสินค้าต้องไม่เกิน 100 ตัวอักษร');
    }

    if (!product.category_id || product.category_id <= 0) {
      errors.push('กรุณาเลือกหมวดหมู่สินค้า');
    }

    if (product.price === undefined || product.price === null || product.price < 0) {
      errors.push('ราคาสินค้าต้องเป็นจำนวนที่ไม่ติดลบ');
    }

    if (product.description && product.description.length > 1000) {
      errors.push('คำอธิบายต้องไม่เกิน 1000 ตัวอักษร');
    }

    if (product.image_url && product.image_url.length > 255) {
      errors.push('URL รูปภาพต้องไม่เกิน 255 ตัวอักษร');
    }

    if (product.preparation_time !== undefined && (product.preparation_time < 0 || !Number.isInteger(product.preparation_time))) {
      errors.push('เวลาในการเตรียมต้องเป็นจำนวนเต็มที่ไม่ติดลบ');
    }

    if (product.calories !== undefined && (product.calories < 0 || !Number.isInteger(product.calories))) {
      errors.push('แคลอรี่ต้องเป็นจำนวนเต็มที่ไม่ติดลบ');
    }

    return errors;
  }

  // Filter products by category
  filterByCategory(categoryId: number): Product[] {
    return this.getCurrentProducts().filter(product => product.category_id === categoryId);
  }

  // Filter available products
  getAvailableProducts(): Product[] {
    return this.getCurrentProducts().filter(product => product.is_available);
  }

  // Get featured products from cache
  getFeaturedFromCache(): Product[] {
    return this.getCurrentProducts().filter(product => product.is_featured && product.is_available);
  }

  // Search products in cache
  searchInCache(searchTerm: string): Product[] {
    const products = this.getCurrentProducts();
    if (!searchTerm.trim()) {
      return products;
    }

    const term = searchTerm.toLowerCase().trim();
    return products.filter(product =>
      product.name.toLowerCase().includes(term) ||
      (product.description && product.description.toLowerCase().includes(term)) ||
      (product.tags && product.tags.some(tag => tag.toLowerCase().includes(term))) ||
      (product.category_name && product.category_name.toLowerCase().includes(term))
    );
  }

  // Get products by price range
  getProductsByPriceRange(minPrice: number, maxPrice: number): Product[] {
    return this.getCurrentProducts().filter(product => 
      product.price >= minPrice && product.price <= maxPrice
    );
  }

  // Get products by tags
  getProductsByTags(tags: string[]): Product[] {
    return this.getCurrentProducts().filter(product =>
      product.tags && product.tags.some(tag => 
        tags.some(searchTag => tag.toLowerCase().includes(searchTag.toLowerCase()))
      )
    );
  }

  // Calculate total value of products
  calculateTotalValue(): number {
    return this.getCurrentProducts()
      .filter(product => product.is_available)
      .reduce((total, product) => total + product.price, 0);
  }

  // Get unique tags from all products
  getAllTags(): string[] {
    const allTags = this.getCurrentProducts()
      .filter(product => product.tags)
      .flatMap(product => product.tags || []);
    
    return [...new Set(allTags)].sort();
  }

  // Get price statistics
  getPriceStats(): { min: number; max: number; average: number } {
    const availableProducts = this.getAvailableProducts();
    if (availableProducts.length === 0) {
      return { min: 0, max: 0, average: 0 };
    }

    const prices = availableProducts.map(p => p.price);
    return {
      min: Math.min(...prices),
      max: Math.max(...prices),
      average: prices.reduce((sum, price) => sum + price, 0) / prices.length
    };
  }
}
