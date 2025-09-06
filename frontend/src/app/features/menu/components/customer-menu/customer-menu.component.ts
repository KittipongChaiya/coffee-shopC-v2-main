import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil, debounceTime, distinctUntilChanged } from 'rxjs';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { CustomerMenuListComponent } from '../customer-menu-list/customer-menu-list.component';
import { ProductService, Product } from '../../../../core/services/product.service';
import { CategoryService, Category } from '../../../../core/services/category.service';

@Component({
  selector: 'app-customer-menu',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CustomerMenuListComponent
  ],
  templateUrl: './customer-menu.component.html',
  styleUrls: ['./customer-menu.component.scss']
})
export class CustomerMenuComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  // Data
  categories: Category[] = [];
  products: Product[] = [];
  filteredProducts: Product[] = [];
  
  // UI State
  loading = false;
  error: string | null = null;
  
  // Filters
  selectedCategoryId: number | null = null;
  searchControl = new FormControl('');
  priceRange: { min: number; max: number } = { min: 0, max: 1000 };
  showOnlyAvailable = true;
  showOnlyFeatured = false;
  
  // View Options
  viewMode: 'grid' | 'list' = 'grid';
  sortBy: 'name' | 'price' | 'featured' | 'newest' = 'featured';
  sortOrder: 'asc' | 'desc' = 'asc';
  
  // UI State
  fabExpanded = false;
  mobileFiltersOpen = false;
  
  // Popular search terms
  popularSearchTerms = ['กาแฟ', 'ชา', 'เค้ก', 'คุกกี้', 'ลาเต้', 'คาปูชิโน่'];
  
  // Statistics
  menuStats = {
    totalProducts: 0,
    availableProducts: 0,
    featuredProducts: 0,
    categoriesWithProducts: 0
  };

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private productService: ProductService,
    private categoryService: CategoryService
  ) {}

  // Lifecycle methods moved to enhanced section below

  // Initialize component
  private initializeComponent(): void {
    // Listen to query parameters
    this.route.queryParams
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        this.handleQueryParams(params);
      });
  }

  // Handle query parameters
  private handleQueryParams(params: any): void {
    // Category filter
    if (params['category']) {
      this.selectedCategoryId = parseInt(params['category'], 10);
    }
    
    // Search term
    if (params['search']) {
      this.searchControl.setValue(params['search'], { emitEvent: false });
    }
    
    // View mode
    if (params['view'] && ['grid', 'list'].includes(params['view'])) {
      this.viewMode = params['view'];
    }
    
    // Sort options
    if (params['sort']) {
      this.sortBy = params['sort'];
    }
    
    if (params['order']) {
      this.sortOrder = params['order'];
    }
    
    // Featured filter
    if (params['featured'] === 'true') {
      this.showOnlyFeatured = true;
    }
    
    this.applyFilters();
  }

  // Setup search subscription
  private setupSearchSubscription(): void {
    this.searchControl.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        takeUntil(this.destroy$)
      )
      .subscribe(searchTerm => {
        this.updateUrlParams({ search: searchTerm || undefined });
        this.applyFilters();
      });
  }

  // Load categories
  private loadCategories(): void {
    this.categoryService.getCategories({ is_active: true })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && Array.isArray(response.data)) {
            this.categories = response.data.sort((a, b) => a.sort_order - b.sort_order);
          }
        },
        error: (error) => {
          console.error('Error loading categories:', error);
          this.handleError('ไม่สามารถโหลดหมวดหมู่ได้');
        }
      });
  }

  // Load products
  private loadProducts(): void {
    this.loading = true;
    this.error = null;
    
    const params = {
      is_available: true, // Only show available products to customers
      include_category: true
    };
    
    this.productService.getProducts(params)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.loading = false;
          if (response.success && Array.isArray(response.data)) {
            this.products = response.data;
            this.calculateStatistics();
            this.applyFilters();
          }
        },
        error: (error) => {
          this.loading = false;
          console.error('Error loading products:', error);
          this.handleError('ไม่สามารถโหลดเมนูได้');
        }
      });
  }

  // Calculate menu statistics
  private calculateStatistics(): void {
    this.menuStats = {
      totalProducts: this.products.length,
      availableProducts: this.products.filter(p => p.is_available).length,
      featuredProducts: this.products.filter(p => p.is_featured && p.is_available).length,
      categoriesWithProducts: new Set(this.products.map(p => p.category_id)).size
    };
  }

  // Apply filters to products
  private applyFilters(): void {
    let filtered = [...this.products];
    
    // Category filter
    if (this.selectedCategoryId) {
      filtered = filtered.filter(p => p.category_id === this.selectedCategoryId);
      this.trackCategorySelection(this.selectedCategoryId);
    }
    
    // Search filter
    const searchTerm = this.searchControl.value?.toLowerCase() || '';
    if (searchTerm) {
      filtered = filtered.filter(p => 
        p.name.toLowerCase().includes(searchTerm) ||
        p.description?.toLowerCase().includes(searchTerm) ||
        p.tags?.some(tag => tag.toLowerCase().includes(searchTerm))
      );
      this.trackSearchQuery(searchTerm);
    }
    
    // Availability filter
    if (this.showOnlyAvailable) {
      filtered = filtered.filter(p => p.is_available);
    }
    
    // Featured filter
    if (this.showOnlyFeatured) {
      filtered = filtered.filter(p => p.is_featured);
    }
    
    // Price range filter
    filtered = filtered.filter(p => 
      p.price >= this.priceRange.min && p.price <= this.priceRange.max
    );
    
    // Apply sorting
    this.applySorting(filtered);
    
    this.filteredProducts = filtered;
    
    // Announce results to screen reader
    this.announceToScreenReader(`พบสินค้า ${filtered.length} รายการ`);
  }

  // Apply sorting
  private applySorting(products: Product[]): void {
    products.sort((a, b) => {
      let comparison = 0;
      
      switch (this.sortBy) {
        case 'name':
          comparison = a.name.localeCompare(b.name, 'th');
          break;
        case 'price':
          comparison = a.price - b.price;
          break;
        case 'featured':
          // Featured items first, then by name
          if (a.is_featured && !b.is_featured) return -1;
          if (!a.is_featured && b.is_featured) return 1;
          comparison = a.name.localeCompare(b.name, 'th');
          break;
        case 'newest':
          comparison = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
          break;
        default:
          comparison = 0;
      }
      
      return this.sortOrder === 'desc' ? -comparison : comparison;
    });
  }

  // Load view preferences from localStorage
  private loadViewPreferences(): void {
    const savedViewMode = localStorage.getItem('customer-menu-view-mode');
    if (savedViewMode && ['grid', 'list'].includes(savedViewMode)) {
      this.viewMode = savedViewMode as 'grid' | 'list';
    }
    
    const savedSortBy = localStorage.getItem('customer-menu-sort-by');
    if (savedSortBy && ['name', 'price', 'featured', 'newest'].includes(savedSortBy)) {
      this.sortBy = savedSortBy as any;
    }
  }

  // Save view preferences to localStorage
  private saveViewPreferences(): void {
    localStorage.setItem('customer-menu-view-mode', this.viewMode);
    localStorage.setItem('customer-menu-sort-by', this.sortBy);
  }

  // Update URL parameters
  private updateUrlParams(params: { [key: string]: any }): void {
    const queryParams = { ...this.route.snapshot.queryParams };
    
    Object.keys(params).forEach(key => {
      if (params[key] !== undefined && params[key] !== null && params[key] !== '') {
        queryParams[key] = params[key];
      } else {
        delete queryParams[key];
      }
    });
    
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'replace'
    });
  }

  // Filter methods
  selectCategory(categoryId: number | null): void {
    this.selectedCategoryId = categoryId;
    this.updateUrlParams({ category: categoryId });
    this.applyFilters();
  }

  clearSearch(): void {
    this.searchControl.setValue('');
  }

  toggleFeaturedFilter(): void {
    this.showOnlyFeatured = !this.showOnlyFeatured;
    this.updateUrlParams({ featured: this.showOnlyFeatured ? 'true' : undefined });
    this.applyFilters();
  }

  updatePriceRange(min: number, max: number): void {
    this.priceRange = { min, max };
    this.applyFilters();
  }

  // View methods
  setViewMode(mode: 'grid' | 'list'): void {
    this.viewMode = mode;
    this.updateUrlParams({ view: mode });
    this.saveViewPreferences();
  }

  setSortBy(sortBy: 'name' | 'price' | 'featured' | 'newest'): void {
    if (this.sortBy === sortBy) {
      // Toggle sort order if same sort field
      this.sortOrder = this.sortOrder === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortBy = sortBy;
      this.sortOrder = 'asc';
    }
    
    this.updateUrlParams({ sort: this.sortBy, order: this.sortOrder });
    this.saveViewPreferences();
    this.applyFilters();
  }

  // Product actions (for future cart integration)
  onProductSelect(product: Product): void {
    // This could navigate to product detail page or open modal
    console.log('Product selected:', product);
    // Future: this.router.navigate(['/menu/product', product.id]);
  }

  onAddToCart(product: Product): void {
    // Future cart integration
    console.log('Add to cart:', product);
    // Future: this.cartService.addItem(product);
  }

  // Utility methods
  getCategoryById(categoryId: number): Category | undefined {
    return this.categories.find(c => c.id === categoryId);
  }

  getCategoryManageUrl(categoryId: number): string {
    return `/menu/categories/edit/${categoryId}`;
  }
  
  // Enhanced user experience methods
  onProductHover(product: Product): void {
    // Preload product details for better UX
    // This could trigger a service call to cache product details
  }
  
  onCategoryHover(category: Category): void {
    // Preload category products for better UX
    // This could trigger a service call to cache category products
  }
  
  // Analytics and tracking methods
  trackUserInteraction(action: string, data?: any): void {
    // Future: Send analytics data
    console.log('User interaction:', action, data);
  }
  
  trackSearchQuery(query: string): void {
    this.trackUserInteraction('search', { query, resultsCount: this.filteredProducts.length });
  }
  
  trackCategorySelection(categoryId: number): void {
    const category = this.getCategoryById(categoryId);
    this.trackUserInteraction('category_select', { 
      categoryId, 
      categoryName: category?.name,
      productsCount: this.getProductCountByCategory(categoryId)
    });
  }
  
  trackFilterUsage(filterType: string, value: any): void {
    this.trackUserInteraction('filter_use', { filterType, value });
  }
  
  // Performance optimization methods
  preloadImages(): void {
    // Preload featured product images
    this.featuredProducts.forEach(product => {
      if (product.image_url) {
        const img = new Image();
        img.src = product.image_url;
      }
    });
  }
  
  // Accessibility enhancements
  announceToScreenReader(message: string): void {
    // Create a live region announcement for screen readers
    const announcement = document.createElement('div');
    announcement.setAttribute('aria-live', 'polite');
    announcement.setAttribute('aria-atomic', 'true');
    announcement.className = 'sr-only';
    announcement.textContent = message;
    document.body.appendChild(announcement);
    
    setTimeout(() => {
      document.body.removeChild(announcement);
    }, 1000);
  }
  
  // Enhanced filter methods
  applyQuickFilter(filterType: 'featured' | 'price' | 'newest'): void {
    switch (filterType) {
      case 'featured':
        this.toggleFeaturedFilter();
        break;
      case 'price':
        this.setSortBy('price');
        break;
      case 'newest':
        this.setSortBy('newest');
        break;
    }
    
    this.trackFilterUsage('quick_filter', filterType);
    this.announceToScreenReader(`ใช้ตัวกรอง${filterType}แล้ว`);
  }
  
  // Enhanced search with suggestions
  getSearchSuggestions(query: string): string[] {
    if (!query || query.length < 2) return [];
    
    const suggestions = new Set<string>();
    
    // Add matching product names
    this.products.forEach(product => {
      if (product.name.toLowerCase().includes(query.toLowerCase())) {
        suggestions.add(product.name);
      }
      
      // Add matching tags
      product.tags?.forEach(tag => {
        if (tag.toLowerCase().includes(query.toLowerCase())) {
          suggestions.add(tag);
        }
      });
    });
    
    // Add matching category names
    this.categories.forEach(category => {
      if (category.name.toLowerCase().includes(query.toLowerCase())) {
        suggestions.add(category.name);
      }
    });
    
    return Array.from(suggestions).slice(0, 5);
  }
  
  // Social sharing methods (for future implementation)
  shareProduct(product: Product): void {
    if (navigator.share) {
      navigator.share({
        title: product.name,
        text: `ลองดู ${product.name} ที่ร้านกาแฟของเรา!`,
        url: window.location.href
      });
    }
  }
  
  shareMenu(): void {
    if (navigator.share) {
      navigator.share({
        title: 'เมนูร้านกาแฟ',
        text: 'ดูเมนูเครื่องดื่มและขนมอร่อยๆ ที่ร้านกาแฟของเรา!',
        url: window.location.href
      });
    }
  }
  
  // Wishlist functionality (for future implementation)
  toggleWishlist(product: Product): void {
    // Future: Add to/remove from wishlist
    this.trackUserInteraction('wishlist_toggle', { productId: product.id, productName: product.name });
  }
  
  // Compare products functionality (for future implementation)
  addToCompare(product: Product): void {
    // Future: Add to product comparison
    this.trackUserInteraction('compare_add', { productId: product.id, productName: product.name });
  }
  
  // Notification methods
  showNotification(message: string, type: 'success' | 'error' | 'info' = 'info'): void {
    // Future: Show toast notification
    console.log(`${type.toUpperCase()}: ${message}`);
  }
  
  // Enhanced error handling
  handleApiError(error: any, context: string): void {
    console.error(`Error in ${context}:`, error);
    
    let userMessage = 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง';
    
    if (error.status === 0) {
      userMessage = 'ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต';
    } else if (error.status >= 500) {
      userMessage = 'เซิร์ฟเวอร์ขัดข้อง กรุณาลองใหม่ในภายหลัง';
    }
    
    this.handleError(userMessage);
    this.showNotification(userMessage, 'error');
  }
  
  // Local storage helpers
  saveUserPreferences(): void {
    const preferences = {
      viewMode: this.viewMode,
      sortBy: this.sortBy,
      sortOrder: this.sortOrder,
      priceRange: this.priceRange
    };
    
    localStorage.setItem('customer-menu-preferences', JSON.stringify(preferences));
  }
  
  loadUserPreferences(): void {
    const saved = localStorage.getItem('customer-menu-preferences');
    if (saved) {
      try {
        const preferences = JSON.parse(saved);
        this.viewMode = preferences.viewMode || 'grid';
        this.sortBy = preferences.sortBy || 'featured';
        this.sortOrder = preferences.sortOrder || 'asc';
        if (preferences.priceRange) {
          this.priceRange = preferences.priceRange;
        }
      } catch (error) {
        console.error('Error loading user preferences:', error);
      }
    }
  }
  
  // Enhanced lifecycle methods
  ngOnInit(): void {
    this.loadUserPreferences();
    this.initializeComponent();
    this.setupSearchSubscription();
    this.loadCategories();
    this.loadProducts();
    this.loadViewPreferences();
    this.preloadImages();
  }
  
  ngOnDestroy(): void {
    this.saveUserPreferences();
    this.destroy$.next();
    this.destroy$.complete();
  }

  getCategoryName(categoryId: number): string {
    const category = this.getCategoryById(categoryId);
    return category ? category.name : 'ไม่ระบุหมวดหมู่';
  }

  getProductCountByCategory(categoryId: number): number {
    return this.products.filter(p => p.category_id === categoryId && p.is_available).length;
  }

  // Error handling
  private handleError(message: string): void {
    this.error = message;
  }

  clearError(): void {
    this.error = null;
  }

  // Refresh data
  refreshMenu(): void {
    this.loadCategories();
    this.loadProducts();
  }

  // Get current filter summary
  get filterSummary(): string {
    const filters: string[] = [];
    
    if (this.selectedCategoryId) {
      const category = this.getCategoryById(this.selectedCategoryId);
      if (category) {
        filters.push(`หมวด: ${category.name}`);
      }
    }
    
    if (this.searchControl.value) {
      filters.push(`ค้นหา: "${this.searchControl.value}"`);
    }
    
    if (this.showOnlyFeatured) {
      filters.push('เฉพาะแนะนำ');
    }
    
    if (this.priceRange.min > 0 || this.priceRange.max < 1000) {
      filters.push(`ราคา: ฿${this.priceRange.min}-${this.priceRange.max}`);
    }
    
    return filters.length > 0 ? filters.join(', ') : 'แสดงทั้งหมด';
  }

  get hasActiveFilters(): boolean {
    return !!(
      this.selectedCategoryId ||
      this.searchControl.value ||
      this.showOnlyFeatured ||
      this.priceRange.min > 0 ||
      this.priceRange.max < 1000
    );
  }

  // Clear all filters
  clearAllFilters(): void {
    this.selectedCategoryId = null;
    this.searchControl.setValue('');
    this.showOnlyFeatured = false;
    this.priceRange = { min: 0, max: 1000 };
    
    this.updateUrlParams({
      category: undefined,
      search: undefined,
      featured: undefined
    });
    
    this.applyFilters();
  }

  // Get available price range from products
  get availablePriceRange(): { min: number; max: number } {
    if (this.products.length === 0) {
      return { min: 0, max: 1000 };
    }
    
    const prices = this.products.map(p => p.price);
    return {
      min: Math.floor(Math.min(...prices)),
      max: Math.ceil(Math.max(...prices))
    };
  }

  // Check if category has products
  categoryHasProducts(categoryId: number): boolean {
    return this.getProductCountByCategory(categoryId) > 0;
  }

  // Get featured products for hero section
  get featuredProducts(): Product[] {
    return this.products
      .filter(p => p.is_featured && p.is_available)
      .sort((a, b) => a.sort_order - b.sort_order)
      .slice(0, 6);
  }

  // Get categories with products
  get categoriesWithProducts(): Category[] {
    return this.categories.filter(c => this.categoryHasProducts(c.id));
  }

  // Navigation helpers
  navigateToCategory(categoryId: number): void {
    this.selectCategory(categoryId);
  }

  navigateToSearch(searchTerm: string): void {
    this.searchControl.setValue(searchTerm);
    this.applyFilters();
  }

  navigateToFeatured(): void {
    this.showOnlyFeatured = true;
    this.updateUrlParams({ featured: 'true' });
    this.applyFilters();
  }
  
  // Mobile UI helpers
  toggleFabMenu(): void {
    this.fabExpanded = !this.fabExpanded;
  }
  
  toggleMobileFilters(): void {
    this.mobileFiltersOpen = !this.mobileFiltersOpen;
  }
  
  focusSearchInput(): void {
    const searchInput = document.querySelector('.search-input') as HTMLInputElement;
    if (searchInput) {
      searchInput.focus();
      searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    this.fabExpanded = false;
  }
  
  scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    this.fabExpanded = false;
  }
  
  getActiveFiltersCount(): number {
    let count = 0;
    if (this.selectedCategoryId) count++;
    if (this.searchControl.value) count++;
    if (this.showOnlyFeatured) count++;
    if (this.priceRange.min > this.availablePriceRange.min || 
        this.priceRange.max < this.availablePriceRange.max) count++;
    return count;
  }

  // Mobile responsive helpers
  get isMobile(): boolean {
    return window.innerWidth < 768;
  }

  get isTablet(): boolean {
    return window.innerWidth >= 768 && window.innerWidth < 1024;
  }

  get isDesktop(): boolean {
    return window.innerWidth >= 1024;
  }

  // SEO and meta helpers
  get pageTitle(): string {
    if (this.selectedCategoryId) {
      const category = this.getCategoryById(this.selectedCategoryId);
      return category ? `เมนู${category.name} - ร้านกาแฟ` : 'เมนูกาแฟ';
    }
    return 'เมนูกาแฟ - ร้านกาแฟ';
  }

  get pageDescription(): string {
    return `ดูเมนูกาแฟและเครื่องดื่มทั้งหมด ${this.menuStats.availableProducts} รายการ จาก ${this.menuStats.categoriesWithProducts} หมวดหมู่`;
  }
}
