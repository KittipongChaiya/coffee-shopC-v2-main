import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute, NavigationEnd } from '@angular/router';
import { Subject, takeUntil, filter } from 'rxjs';

import { ProductListComponent } from '../product-list/product-list.component';
import { ProductFormComponent } from '../product-form/product-form.component';
import { ProductService, Product } from '../../../../core/services/product.service';
import { CategoryService, Category } from '../../../../core/services/category.service';

@Component({
  selector: 'app-product',
  standalone: true,
  imports: [
    CommonModule,
    ProductListComponent,
    ProductFormComponent
  ],
  templateUrl: './product.component.html',
  styleUrls: ['./product.component.scss']
})
export class ProductComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  // Current view state
  currentView: 'list' | 'form' = 'list';
  formMode: 'create' | 'edit' = 'create';
  selectedProductId: number | null = null;

  // Navigation state
  breadcrumbs: Array<{ label: string; route?: string }> = [];
  pageTitle = 'จัดการสินค้า';
  
  // Loading and error states
  loading = false;
  error: string | null = null;

  // Categories for context
  categories: Category[] = [];
  selectedCategoryId: number | null = null;

  // Statistics for dashboard
  productStats = {
    total: 0,
    available: 0,
    unavailable: 0,
    featured: 0,
    byCategory: {} as { [key: string]: number }
  };

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private productService: ProductService,
    private categoryService: CategoryService
  ) {}

  ngOnInit(): void {
    this.initializeComponent();
    this.subscribeToRouteChanges();
    this.loadCategories();
    this.loadProductStatistics();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // Initialize component based on route
  private initializeComponent(): void {
    this.determineCurrentView();
    this.updateBreadcrumbs();
  }

  // Subscribe to route changes
  private subscribeToRouteChanges(): void {
    // Listen to route parameter changes
    this.route.params
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        this.handleRouteParams(params);
      });

    // Listen to query parameters for category filtering
    this.route.queryParams
      .pipe(takeUntil(this.destroy$))
      .subscribe(queryParams => {
        this.handleQueryParams(queryParams);
      });

    // Listen to navigation events
    this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd),
        takeUntil(this.destroy$)
      )
      .subscribe(() => {
        this.determineCurrentView();
        this.updateBreadcrumbs();
      });
  }

  // Handle route parameters
  private handleRouteParams(params: any): void {
    const id = params['id'];
    
    if (id === 'new') {
      this.currentView = 'form';
      this.formMode = 'create';
      this.selectedProductId = null;
    } else if (id && !isNaN(parseInt(id, 10))) {
      this.currentView = 'form';
      this.formMode = 'edit';
      this.selectedProductId = parseInt(id, 10);
    } else {
      this.currentView = 'list';
      this.formMode = 'create';
      this.selectedProductId = null;
    }

    this.updatePageTitle();
  }

  // Handle query parameters
  private handleQueryParams(queryParams: any): void {
    if (queryParams['category']) {
      this.selectedCategoryId = parseInt(queryParams['category'], 10);
    } else {
      this.selectedCategoryId = null;
    }
    this.updateBreadcrumbs();
  }

  // Determine current view based on route
  private determineCurrentView(): void {
    const url = this.router.url;
    
    if (url.includes('/new')) {
      this.currentView = 'form';
      this.formMode = 'create';
      this.selectedProductId = null;
    } else if (url.includes('/edit/')) {
      this.currentView = 'form';
      this.formMode = 'edit';
      // Extract ID from URL
      const matches = url.match(/\/edit\/(\d+)/);
      this.selectedProductId = matches ? parseInt(matches[1], 10) : null;
    } else {
      this.currentView = 'list';
      this.formMode = 'create';
      this.selectedProductId = null;
    }

    this.updatePageTitle();
  }

  // Update page title based on current view
  private updatePageTitle(): void {
    switch (this.currentView) {
      case 'list':
        if (this.selectedCategoryId) {
          const category = this.getCategoryById(this.selectedCategoryId);
          this.pageTitle = category ? `สินค้าในหมวด ${category.name}` : 'จัดการสินค้า';
        } else {
          this.pageTitle = 'จัดการสินค้า';
        }
        break;
      case 'form':
        this.pageTitle = this.formMode === 'create' ? 'เพิ่มสินค้าใหม่' : 'แก้ไขสินค้า';
        break;
      default:
        this.pageTitle = 'จัดการสินค้า';
    }
  }

  // Update breadcrumbs based on current view
  private updateBreadcrumbs(): void {
    this.breadcrumbs = [
      { label: 'หน้าหลัก', route: '/dashboard' },
      { label: 'จัดการเมนู', route: '/menu' },
      { label: 'สินค้า', route: '/menu/products' }
    ];

    // Add category breadcrumb if filtering by category
    if (this.selectedCategoryId && this.currentView === 'list') {
      const category = this.getCategoryById(this.selectedCategoryId);
      if (category) {
        this.breadcrumbs.push({ 
          label: category.name,
          route: `/menu/products?category=${this.selectedCategoryId}`
        });
      }
    }

    // Add form breadcrumb
    if (this.currentView === 'form') {
      if (this.formMode === 'create') {
        this.breadcrumbs.push({ label: 'เพิ่มสินค้าใหม่' });
      } else {
        this.breadcrumbs.push({ label: 'แก้ไขสินค้า' });
      }
    }
  }

  // Load categories
  private loadCategories(): void {
    this.categoryService.getCategories({ is_active: true })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && Array.isArray(response.data)) {
            this.categories = response.data;
            this.updatePageTitle();
            this.updateBreadcrumbs();
          }
        },
        error: (error) => {
          console.error('Error loading categories:', error);
        }
      });
  }

  // Load product statistics
  private loadProductStatistics(): void {
    this.productService.getProductStatistics()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.productStats = {
              total: response.data.total || 0,
              available: response.data.available || 0,
              unavailable: response.data.unavailable || 0,
              featured: response.data.featured || 0,
              byCategory: response.data.by_category || {}
            };
          }
        },
        error: (error) => {
          console.error('Error loading product statistics:', error);
        }
      });
  }

  // Navigation methods
  navigateToList(): void {
    if (this.selectedCategoryId) {
      this.router.navigate(['/menu/products'], { 
        queryParams: { category: this.selectedCategoryId } 
      });
    } else {
      this.router.navigate(['/menu/products']);
    }
  }

  navigateToCreate(): void {
    const queryParams = this.selectedCategoryId ? 
      { category: this.selectedCategoryId } : {};
    this.router.navigate(['/menu/products/new'], { queryParams });
  }

  navigateToEdit(productId: number): void {
    this.router.navigate(['/menu/products/edit', productId]);
  }

  navigateToView(productId: number): void {
    this.router.navigate(['/menu/products/view', productId]);
  }

  navigateToBreadcrumb(route: string): void {
    if (route) {
      this.router.navigate([route]);
    }
  }

  navigateToCategory(categoryId: number): void {
    this.router.navigate(['/menu/products'], { 
      queryParams: { category: categoryId } 
    });
  }

  clearCategoryFilter(): void {
    this.router.navigate(['/menu/products']);
  }

  // Event handlers from child components
  onProductFormSubmit(product: Product): void {
    // Refresh statistics after form submission
    this.loadProductStatistics();
    
    // Navigate back to list
    this.navigateToList();
    
    // Show success message (could be implemented with a toast service)
    console.log('Product saved successfully:', product);
  }

  onProductFormCancel(): void {
    this.navigateToList();
  }

  onProductListAction(action: { type: string; data?: any }): void {
    switch (action.type) {
      case 'create':
        this.navigateToCreate();
        break;
      case 'edit':
        if (action.data?.id) {
          this.navigateToEdit(action.data.id);
        }
        break;
      case 'view':
        if (action.data?.id) {
          this.navigateToView(action.data.id);
        }
        break;
      case 'refresh':
        this.loadProductStatistics();
        break;
      case 'filter_category':
        if (action.data?.categoryId) {
          this.navigateToCategory(action.data.categoryId);
        }
        break;
      case 'clear_filter':
        this.clearCategoryFilter();
        break;
      default:
        console.log('Unknown action:', action);
    }
  }

  // Utility methods
  canNavigateBack(): boolean {
    return this.currentView === 'form';
  }

  getViewTitle(): string {
    return this.pageTitle;
  }

  getViewIcon(): string {
    switch (this.currentView) {
      case 'list':
        return 'fas fa-list';
      case 'form':
        return this.formMode === 'create' ? 'fas fa-plus' : 'fas fa-edit';
      default:
        return 'fas fa-box';
    }
  }

  getCategoryById(categoryId: number): Category | undefined {
    return this.categories.find(c => c.id === categoryId);
  }

  getCategoryName(categoryId: number): string {
    const category = this.getCategoryById(categoryId);
    return category ? category.name : 'ไม่ระบุหมวดหมู่';
  }

  // Check if current route is active
  isRouteActive(route: string): boolean {
    return this.router.url === route;
  }

  // Get current route info
  getCurrentRouteInfo(): { 
    view: string; 
    mode?: string; 
    id?: number; 
    categoryId?: number;
  } {
    return {
      view: this.currentView,
      mode: this.formMode,
      id: this.selectedProductId || undefined,
      categoryId: this.selectedCategoryId || undefined
    };
  }

  // Handle errors
  handleError(error: string): void {
    this.error = error;
    console.error('Product component error:', error);
  }

  clearError(): void {
    this.error = null;
  }

  // Refresh current view
  refreshCurrentView(): void {
    switch (this.currentView) {
      case 'list':
        this.loadProductStatistics();
        break;
      case 'form':
        // Form will handle its own refresh
        break;
    }
  }

  // Category management helpers
  get availableCategories(): Category[] {
    return this.categories.filter(c => c.is_active);
  }

  get currentCategoryFilter(): Category | null {
    return this.selectedCategoryId ? 
      this.getCategoryById(this.selectedCategoryId) || null : null;
  }

  get hasCategoryFilter(): boolean {
    return this.selectedCategoryId !== null;
  }

  // Statistics helpers
  getCategoryProductCount(categoryId: number): number {
    return this.productStats.byCategory[categoryId] || 0;
  }

  get totalProductsInCurrentCategory(): number {
    return this.selectedCategoryId ? 
      this.getCategoryProductCount(this.selectedCategoryId) : 
      this.productStats.total;
  }

  // Check if user can perform actions (could be extended with role-based permissions)
  canCreateProduct(): boolean {
    // This could be extended to check user permissions
    return true;
  }

  canEditProduct(): boolean {
    // This could be extended to check user permissions
    return true;
  }

  canDeleteProduct(): boolean {
    // This could be extended to check user permissions
    return true;
  }

  canManageCategories(): boolean {
    // This could be extended to check user permissions
    return true;
  }

  // Quick actions
  quickCreateInCategory(categoryId: number): void {
    this.router.navigate(['/menu/products/new'], { 
      queryParams: { category: categoryId } 
    });
  }

  viewCategoryProducts(categoryId: number): void {
    this.navigateToCategory(categoryId);
  }

  manageCategoryProducts(categoryId: number): void {
    this.router.navigate(['/menu/categories/edit', categoryId]);
  }

  // Context helpers
  get contextInfo(): string {
    if (this.currentView === 'list') {
      if (this.selectedCategoryId) {
        const category = this.getCategoryById(this.selectedCategoryId);
        return `แสดงสินค้าในหมวด "${category?.name}" (${this.totalProductsInCurrentCategory} รายการ)`;
      }
      return `แสดงสินค้าทั้งหมด (${this.productStats.total} รายการ)`;
    }
    return '';
  }

  get showCategoryContext(): boolean {
    return this.currentView === 'list' && this.categories.length > 0;
  }

  // URL helpers
  getProductListUrl(categoryId?: number): string {
    const base = '/menu/products';
    return categoryId ? `${base}?category=${categoryId}` : base;
  }

  getProductCreateUrl(categoryId?: number): string {
    const base = '/menu/products/new';
    return categoryId ? `${base}?category=${categoryId}` : base;
  }

  getProductEditUrl(productId: number): string {
    return `/menu/products/edit/${productId}`;
  }

  getCategoryManageUrl(categoryId: number): string {
    return `/menu/categories/edit/${categoryId}`;
  }
}
