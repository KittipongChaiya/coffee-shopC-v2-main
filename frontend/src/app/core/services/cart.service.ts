import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { tap, map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface CartItem {
  id: number;
  userId: number;
  productId: number;
  productName: string;
  currentPrice: number;
  imageUrl?: string;
  isAvailable: boolean;
  categoryName: string;
  quantity: number;
  specialInstructions?: string;
  estimatedTotal: number;
  selectedVariants: CartItemVariant[];
  createdAt: string;
  updatedAt: string;
}

export interface CartItemVariant {
  id: number;
  name: string;
  type: string;
  priceModifier: number;
}

export interface CartSummary {
  userId: number;
  itemCount: number;
  totalAmount: number;
  items: CartItem[];
}

export interface AddToCartRequest {
  productId: number;
  quantity?: number;
  specialInstructions?: string;
  variants?: number[];
}

export interface UpdateCartRequest {
  quantity?: number;
  specialInstructions?: string;
}

export interface CartValidation {
  valid: boolean;
  issues: CartIssue[];
  items: CartItem[];
}

export interface CartIssue {
  type: 'unavailable' | 'price_change';
  productId: number;
  productName: string;
  oldPrice?: number;
  newPrice?: number;
  message: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

@Injectable({
  providedIn: 'root'
})
export class CartService {
  private apiUrl = `${environment.apiUrl}/cart`;
  
  // State management
  private cartSubject = new BehaviorSubject<CartSummary>({
    userId: 0,
    itemCount: 0,
    totalAmount: 0,
    items: []
  });
  private cartCountSubject = new BehaviorSubject<number>(0);
  private loadingSubject = new BehaviorSubject<boolean>(false);

  // Public observables
  public cart$ = this.cartSubject.asObservable();
  public cartCount$ = this.cartCountSubject.asObservable();
  public loading$ = this.loadingSubject.asObservable();

  constructor(private http: HttpClient) {
    // Initialize cart on service creation
    this.loadCart();
  }

  // Get user's cart
  getCart(): Observable<ApiResponse<CartSummary>> {
    this.loadingSubject.next(true);
    
    return this.http.get<ApiResponse<CartSummary>>(this.apiUrl)
      .pipe(
        tap(response => {
          if (response.success) {
            this.cartSubject.next(response.data);
            this.cartCountSubject.next(response.data.itemCount);
          }
          this.loadingSubject.next(false);
        })
      );
  }

  // Get cart items count
  getCartCount(): Observable<ApiResponse<{ count: number }>> {
    return this.http.get<ApiResponse<{ count: number }>>(`${this.apiUrl}/count`)
      .pipe(
        tap(response => {
          if (response.success) {
            this.cartCountSubject.next(response.data.count);
          }
        })
      );
  }

  // Add item to cart
  addToCart(request: AddToCartRequest): Observable<ApiResponse<CartSummary>> {
    this.loadingSubject.next(true);
    
    return this.http.post<ApiResponse<CartSummary>>(`${this.apiUrl}/items`, request)
      .pipe(
        tap(response => {
          if (response.success) {
            this.cartSubject.next(response.data);
            this.cartCountSubject.next(response.data.itemCount);
          }
          this.loadingSubject.next(false);
        })
      );
  }

  // Update cart item
  updateCartItem(productId: number, request: UpdateCartRequest): Observable<ApiResponse<CartSummary>> {
    this.loadingSubject.next(true);
    
    return this.http.patch<ApiResponse<CartSummary>>(`${this.apiUrl}/items/${productId}`, request)
      .pipe(
        tap(response => {
          if (response.success) {
            this.cartSubject.next(response.data);
            this.cartCountSubject.next(response.data.itemCount);
          }
          this.loadingSubject.next(false);
        })
      );
  }

  // Remove item from cart
  removeFromCart(productId: number): Observable<ApiResponse<CartSummary>> {
    this.loadingSubject.next(true);
    
    return this.http.delete<ApiResponse<CartSummary>>(`${this.apiUrl}/items/${productId}`)
      .pipe(
        tap(response => {
          if (response.success) {
            this.cartSubject.next(response.data);
            this.cartCountSubject.next(response.data.itemCount);
          }
          this.loadingSubject.next(false);
        })
      );
  }

  // Clear entire cart
  clearCart(): Observable<ApiResponse<CartSummary>> {
    this.loadingSubject.next(true);
    
    return this.http.delete<ApiResponse<CartSummary>>(this.apiUrl)
      .pipe(
        tap(response => {
          if (response.success) {
            this.cartSubject.next(response.data);
            this.cartCountSubject.next(0);
          }
          this.loadingSubject.next(false);
        })
      );
  }

  // Validate cart before checkout
  validateCart(): Observable<ApiResponse<CartValidation>> {
    return this.http.get<ApiResponse<CartValidation>>(`${this.apiUrl}/validate`);
  }

  // Add variant to cart item
  addVariantToCartItem(productId: number, variantId: number): Observable<ApiResponse<CartSummary>> {
    this.loadingSubject.next(true);
    
    return this.http.post<ApiResponse<CartSummary>>(`${this.apiUrl}/items/${productId}/variants/${variantId}`, {})
      .pipe(
        tap(response => {
          if (response.success) {
            this.cartSubject.next(response.data);
            this.cartCountSubject.next(response.data.itemCount);
          }
          this.loadingSubject.next(false);
        })
      );
  }

  // Remove variant from cart item
  removeVariantFromCartItem(productId: number, variantId: number): Observable<ApiResponse<CartSummary>> {
    this.loadingSubject.next(true);
    
    return this.http.delete<ApiResponse<CartSummary>>(`${this.apiUrl}/items/${productId}/variants/${variantId}`)
      .pipe(
        tap(response => {
          if (response.success) {
            this.cartSubject.next(response.data);
            this.cartCountSubject.next(response.data.itemCount);
          }
          this.loadingSubject.next(false);
        })
      );
  }

  // Quick add to cart (with default quantity 1)
  quickAddToCart(productId: number, specialInstructions?: string): Observable<ApiResponse<CartSummary>> {
    return this.addToCart({
      productId,
      quantity: 1,
      specialInstructions
    });
  }

  // Update quantity only
  updateQuantity(productId: number, quantity: number): Observable<ApiResponse<CartSummary>> {
    return this.updateCartItem(productId, { quantity });
  }

  // Update special instructions only
  updateSpecialInstructions(productId: number, specialInstructions: string): Observable<ApiResponse<CartSummary>> {
    return this.updateCartItem(productId, { specialInstructions });
  }

  // Get current cart value
  getCurrentCart(): CartSummary {
    return this.cartSubject.value;
  }

  // Get current cart count
  getCurrentCartCount(): number {
    return this.cartCountSubject.value;
  }

  // Check if product is in cart
  isProductInCart(productId: number): boolean {
    const cart = this.cartSubject.value;
    return cart.items.some(item => item.productId === productId);
  }

  // Get product quantity in cart
  getProductQuantityInCart(productId: number): number {
    const cart = this.cartSubject.value;
    const item = cart.items.find(item => item.productId === productId);
    return item ? item.quantity : 0;
  }

  // Calculate total with variants
  calculateItemTotal(item: CartItem): number {
    const baseTotal = item.currentPrice * item.quantity;
    const variantTotal = item.selectedVariants.reduce((sum, variant) => {
      return sum + (variant.priceModifier * item.quantity);
    }, 0);
    return baseTotal + variantTotal;
  }

  // Calculate cart subtotal
  calculateSubtotal(): number {
    const cart = this.cartSubject.value;
    return cart.items.reduce((sum, item) => sum + this.calculateItemTotal(item), 0);
  }

  // Calculate tax amount (10%)
  calculateTax(): number {
    return this.calculateSubtotal() * 0.10;
  }

  // Calculate total amount
  calculateTotal(): number {
    return this.calculateSubtotal() + this.calculateTax();
  }

  // Load cart on service initialization
  private loadCart(): void {
    this.getCart().subscribe({
      error: (error) => {
        console.error('Error loading cart:', error);
        // Reset cart on error
        this.cartSubject.next({
          userId: 0,
          itemCount: 0,
          totalAmount: 0,
          items: []
        });
        this.cartCountSubject.next(0);
      }
    });
  }

  // Refresh cart data
  refreshCart(): void {
    this.loadCart();
  }

  // Format currency
  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(amount);
  }

  // Get cart item by product ID
  getCartItemByProductId(productId: number): CartItem | undefined {
    const cart = this.cartSubject.value;
    return cart.items.find(item => item.productId === productId);
  }

  // Check if cart is empty
  isCartEmpty(): boolean {
    return this.cartSubject.value.itemCount === 0;
  }

  // Get cart validation issues summary
  getValidationIssuesSummary(issues: CartIssue[]): string {
    if (issues.length === 0) return '';
    
    const unavailableCount = issues.filter(issue => issue.type === 'unavailable').length;
    const priceChangeCount = issues.filter(issue => issue.type === 'price_change').length;
    
    const messages = [];
    if (unavailableCount > 0) {
      messages.push(`${unavailableCount} รายการไม่พร้อมจำหน่าย`);
    }
    if (priceChangeCount > 0) {
      messages.push(`${priceChangeCount} รายการมีการเปลี่ยนแปลงราคา`);
    }
    
    return messages.join(', ');
  }
}
