import { Component, Input, Output, EventEmitter, OnInit, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { trigger, transition, style, animate, query, stagger } from '@angular/animations';

import { Product } from '../../../../core/services/product.service';
import { Category } from '../../../../core/services/category.service';

@Component({
  selector: 'app-customer-menu-list',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './customer-menu-list.component.html',
  styleUrls: ['./customer-menu-list.component.scss'],
  animations: [
    trigger('listAnimation', [
      transition('* <=> *', [
        query(':enter',
          [
            style({ opacity: 0, transform: 'translateY(30px)' }),
            stagger('50ms', animate('300ms ease-out', style({ opacity: 1, transform: 'translateY(0px)' })))
          ],
          { optional: true }
        ),
        query(':leave',
          animate('200ms ease-in', style({ opacity: 0, transform: 'translateY(-30px)' })),
          { optional: true }
        )
      ])
    ]),
    trigger('cardHover', [
      transition(':enter', [
        style({ transform: 'scale(0.95)', opacity: 0 }),
        animate('200ms ease-out', style({ transform: 'scale(1)', opacity: 1 }))
      ])
    ])
  ]
})
export class CustomerMenuListComponent implements OnInit, OnChanges {
  @Input() products: Product[] = [];
  @Input() categories: Category[] = [];
  @Input() viewMode: 'grid' | 'list' = 'grid';
  @Input() showPagination: boolean = true;
  @Input() itemsPerPage: number = 12;

  @Output() productSelect = new EventEmitter<Product>();
  @Output() addToCart = new EventEmitter<Product>();
  @Output() viewProduct = new EventEmitter<Product>();

  // Pagination
  currentPage = 1;
  totalPages = 1;
  paginatedProducts: Product[] = [];

  // Loading states for individual products
  loadingStates: { [key: number]: boolean } = {};

  // Animation state
  animationState = 0;

  constructor() {}

  ngOnInit(): void {
    this.calculatePagination();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['products'] || changes['itemsPerPage']) {
      this.currentPage = 1;
      this.calculatePagination();
      this.triggerAnimation();
    }
  }

  // Calculate pagination
  private calculatePagination(): void {
    if (!this.showPagination) {
      this.paginatedProducts = this.products;
      return;
    }

    this.totalPages = Math.ceil(this.products.length / this.itemsPerPage);
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    const endIndex = startIndex + this.itemsPerPage;
    this.paginatedProducts = this.products.slice(startIndex, endIndex);
  }

  // Trigger animation
  private triggerAnimation(): void {
    this.animationState = this.animationState === 0 ? 1 : 0;
  }

  // Pagination methods
  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages && page !== this.currentPage) {
      this.currentPage = page;
      this.calculatePagination();
      this.triggerAnimation();
      this.scrollToTop();
    }
  }

  goToPreviousPage(): void {
    this.goToPage(this.currentPage - 1);
  }

  goToNextPage(): void {
    this.goToPage(this.currentPage + 1);
  }

  // Scroll to top of products list
  private scrollToTop(): void {
    const element = document.querySelector('.products-grid, .products-list');
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // Product actions
  onProductClick(product: Product): void {
    this.productSelect.emit(product);
  }

  onAddToCartClick(product: Product, event: Event): void {
    event.stopPropagation();
    
    // Set loading state
    this.loadingStates[product.id] = true;
    
    // Simulate API call delay
    setTimeout(() => {
      this.loadingStates[product.id] = false;
      this.addToCart.emit(product);
    }, 500);
  }

  onViewProductClick(product: Product, event: Event): void {
    event.stopPropagation();
    this.viewProduct.emit(product);
  }

  // Utility methods
  getCategoryName(categoryId: number): string {
    const category = this.categories.find(c => c.id === categoryId);
    return category ? category.name : 'ไม่ระบุหมวดหมู่';
  }

  formatPrice(price: number): string {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(price);
  }

  getProductImage(product: Product): string {
    return product.image_url || '/assets/images/default-product.jpg';
  }

  isProductLoading(productId: number): boolean {
    return !!this.loadingStates[productId];
  }

  // Product availability helpers
  isProductAvailable(product: Product): boolean {
    return product.is_available;
  }

  getAvailabilityText(product: Product): string {
    return product.is_available ? 'พร้อมขาย' : 'หมด';
  }

  getAvailabilityClass(product: Product): string {
    return product.is_available ? 'available' : 'unavailable';
  }

  // Product features
  hasProductTags(product: Product): boolean {
    return !!(product.tags && product.tags.length > 0);
  }

  getProductTags(product: Product): string[] {
    return product.tags || [];
  }

  hasProductAllergens(product: Product): boolean {
    return !!(product.allergens && product.allergens.length > 0);
  }

  getProductAllergens(product: Product): string[] {
    return product.allergens || [];
  }

  // Product nutrition info
  hasNutritionInfo(product: Product): boolean {
    return !!(product.calories || product.preparation_time);
  }

  getPreparationTimeText(product: Product): string {
    if (!product.preparation_time) return '';
    return `${product.preparation_time} นาที`;
  }

  getCaloriesText(product: Product): string {
    if (!product.calories) return '';
    return `${product.calories} แคล`;
  }

  // Pagination helpers
  get paginationPages(): number[] {
    const pages: number[] = [];
    const maxVisible = 5;
    let start = Math.max(1, this.currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(this.totalPages, start + maxVisible - 1);
    
    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }
    
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    
    return pages;
  }

  get showFirstPage(): boolean {
    return this.paginationPages[0] > 1;
  }

  get showLastPage(): boolean {
    return this.paginationPages[this.paginationPages.length - 1] < this.totalPages;
  }

  get showPreviousEllipsis(): boolean {
    return this.paginationPages[0] > 2;
  }

  get showNextEllipsis(): boolean {
    return this.paginationPages[this.paginationPages.length - 1] < this.totalPages - 1;
  }

  // Grid layout helpers
  get gridColumns(): number {
    if (window.innerWidth >= 1200) return 4;
    if (window.innerWidth >= 768) return 3;
    if (window.innerWidth >= 480) return 2;
    return 1;
  }

  // Product card helpers
  getProductCardClass(product: Product): string {
    const classes = ['product-card'];
    
    if (!product.is_available) {
      classes.push('unavailable');
    }
    
    if (product.is_featured) {
      classes.push('featured');
    }
    
    if (this.isProductLoading(product.id)) {
      classes.push('loading');
    }
    
    return classes.join(' ');
  }

  // Responsive helpers
  get isMobile(): boolean {
    return window.innerWidth < 768;
  }

  get isTablet(): boolean {
    return window.innerWidth >= 768 && window.innerWidth < 1024;
  }

  get isDesktop(): boolean {
    return window.innerWidth >= 1024;
  }

  // Search highlighting (for future implementation)
  highlightSearchTerm(text: string, searchTerm?: string): string {
    if (!searchTerm || !text) return text;
    
    const regex = new RegExp(`(${searchTerm})`, 'gi');
    return text.replace(regex, '<mark>$1</mark>');
  }

  // Product comparison helpers (for future implementation)
  compareProducts(product1: Product, product2: Product): number {
    // Compare by featured status first
    if (product1.is_featured && !product2.is_featured) return -1;
    if (!product1.is_featured && product2.is_featured) return 1;
    
    // Then by availability
    if (product1.is_available && !product2.is_available) return -1;
    if (!product1.is_available && product2.is_available) return 1;
    
    // Finally by name
    return product1.name.localeCompare(product2.name, 'th');
  }

  // Accessibility helpers
  getProductAriaLabel(product: Product): string {
    const parts = [
      product.name,
      this.formatPrice(product.price),
      this.getCategoryName(product.category_id),
      this.getAvailabilityText(product)
    ];
    
    if (product.is_featured) {
      parts.push('สินค้าแนะนำ');
    }
    
    return parts.join(', ');
  }

  getAddToCartAriaLabel(product: Product): string {
    return `เพิ่ม ${product.name} ลงตะกร้า ราคา ${this.formatPrice(product.price)}`;
  }

  // Event tracking (for analytics)
  trackProductView(product: Product): void {
    // Future: Analytics tracking
    console.log('Product viewed:', product.name);
  }

  trackAddToCart(product: Product): void {
    // Future: Analytics tracking
    console.log('Product added to cart:', product.name);
  }

  trackProductClick(product: Product): void {
    // Future: Analytics tracking
    console.log('Product clicked:', product.name);
  }

  // Performance optimization
  trackByProductId(index: number, product: Product): number {
    return product.id;
  }

  // Lazy loading helpers
  onImageLoad(event: Event, product: Product): void {
    const img = event.target as HTMLImageElement;
    img.classList.add('loaded');
  }

  onImageError(event: Event, product: Product): void {
    const img = event.target as HTMLImageElement;
    img.src = '/assets/images/default-product.jpg';
    img.classList.add('error');
  }

  // Product quick actions
  quickAddToCart(product: Product): void {
    if (!product.is_available) return;
    
    this.trackAddToCart(product);
    this.onAddToCartClick(product, new Event('click'));
  }

  quickViewProduct(product: Product): void {
    this.trackProductView(product);
    this.onViewProductClick(product, new Event('click'));
  }

  // Keyboard navigation
  onProductKeydown(event: KeyboardEvent, product: Product): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.onProductClick(product);
    }
  }

  onAddToCartKeydown(event: KeyboardEvent, product: Product): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.onAddToCartClick(product, event);
    }
  }

  // Product filtering helpers (for local filtering)
  filterProductsByAvailability(products: Product[], availableOnly: boolean = true): Product[] {
    return availableOnly ? products.filter(p => p.is_available) : products;
  }

  filterProductsByFeatured(products: Product[], featuredOnly: boolean = false): Product[] {
    return featuredOnly ? products.filter(p => p.is_featured) : products;
  }

  filterProductsByCategory(products: Product[], categoryId?: number): Product[] {
    return categoryId ? products.filter(p => p.category_id === categoryId) : products;
  }

  // Sort helpers
  sortProductsByName(products: Product[], ascending: boolean = true): Product[] {
    return [...products].sort((a, b) => {
      const comparison = a.name.localeCompare(b.name, 'th');
      return ascending ? comparison : -comparison;
    });
  }

  sortProductsByPrice(products: Product[], ascending: boolean = true): Product[] {
    return [...products].sort((a, b) => {
      const comparison = a.price - b.price;
      return ascending ? comparison : -comparison;
    });
  }

  // Product status helpers
  getProductStatusIcon(product: Product): string {
    if (!product.is_available) return 'fas fa-times-circle';
    if (product.is_featured) return 'fas fa-star';
    return 'fas fa-check-circle';
  }

  getProductStatusColor(product: Product): string {
    if (!product.is_available) return 'var(--danger-color)';
    if (product.is_featured) return 'var(--warning-color)';
    return 'var(--success-color)';
  }

  // Price formatting helpers
  getDiscountedPrice(product: Product, discountPercent?: number): number {
    if (!discountPercent) return product.price;
    return product.price * (1 - discountPercent / 100);
  }

  formatDiscountedPrice(product: Product, discountPercent?: number): string {
    const discountedPrice = this.getDiscountedPrice(product, discountPercent);
    return this.formatPrice(discountedPrice);
  }

  hasDiscount(discountPercent?: number): boolean {
    return !!(discountPercent && discountPercent > 0);
  }
}
