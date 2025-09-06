import { Component, OnInit, OnDestroy, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { Subject, takeUntil, debounceTime, distinctUntilChanged } from 'rxjs';

import { ProductService, Product } from '../../../../core/services/product.service';
import { CategoryService, Category } from '../../../../core/services/category.service';
import { UploadService } from '../../../../core/services/upload.service';

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './product-list.component.html',
  styleUrls: ['./product-list.component.scss']
})
export class ProductListComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  @Output() actionEvent = new EventEmitter<{ type: string; data?: any }>();

  // Data
  products: Product[] = [];
  categories: Category[] = [];
  filteredProducts: Product[] = [];
  selectedProducts: number[] = [];

  // Loading and error states
  loading = false;
  error: string | null = null;
  refreshing = false;

  // Pagination
  currentPage = 1;
  itemsPerPage = 12;
  totalItems = 0;
  totalPages = 0;

  // Search and filter form
  filterForm: FormGroup;
  
  // View options
  viewMode: 'grid' | 'list' = 'grid';
  sortBy: 'name' | 'price' | 'created_at' | 'sort_order' = 'sort_order';
  sortOrder: 'asc' | 'desc' = 'asc';

  // Statistics
  productStats = {
    total: 0,
    available: 0,
    unavailable: 0,
    featured: 0,
    byCategory: {} as { [key: string]: number }
  };

  // Modal states
  showDeleteModal = false;
  showBulkActionModal = false;
  showReorderModal = false;
  productToDelete: Product | null = null;
  bulkAction: string = '';

  // Bulk actions
  bulkActions = [
    { value: 'toggle_availability', label: 'เปลี่ยนสถานะความพร้อม' },
    { value: 'toggle_featured', label: 'เปลี่ยนสถานะสินค้าแนะนำ' },
    { value: 'update_category', label: 'เปลี่ยนหมวดหมู่' },
    { value: 'delete', label: 'ลบสินค้า' }
  ];

  constructor(
    private fb: FormBuilder,
    private productService: ProductService,
    private categoryService: CategoryService,
    private uploadService: UploadService
  ) {
    this.filterForm = this.createFilterForm();
  }

  ngOnInit(): void {
    this.initializeComponent();
    this.subscribeToFormChanges();
    this.loadData();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // Initialize component
  private initializeComponent(): void {
    this.loadViewPreferences();
  }

  // Create filter form
  private createFilterForm(): FormGroup {
    return this.fb.group({
      search: [''],
      category_id: [''],
      is_available: [''],
      is_featured: [''],
      price_min: [''],
      price_max: [''],
      tags: ['']
    });
  }

  // Subscribe to form changes
  private subscribeToFormChanges(): void {
    this.filterForm.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        takeUntil(this.destroy$)
      )
      .subscribe(() => {
        this.currentPage = 1;
        this.applyFilters();
      });
  }

  // Load data
  private loadData(): void {
    this.loadCategories();
    this.loadProducts();
    this.loadProductStatistics();
  }

  // Load categories for filter
  private loadCategories(): void {
    this.categoryService.getCategories({ is_active: true })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && Array.isArray(response.data)) {
            this.categories = response.data;
          }
        },
        error: (error) => {
          console.error('Error loading categories:', error);
        }
      });
  }

  // Load products
  private loadProducts(): void {
    this.loading = true;
    this.error = null;

    const filters = this.getFilterParams();
    
    this.productService.getProducts(filters)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && Array.isArray(response.data)) {
            this.products = response.data;
            this.applyFilters();
          } else {
            this.error = 'ไม่สามารถโหลดข้อมูลสินค้าได้';
          }
          this.loading = false;
          this.refreshing = false;
        },
        error: (error) => {
          this.error = 'เกิดข้อผิดพลาดในการโหลดข้อมูลสินค้า';
          this.loading = false;
          this.refreshing = false;
          console.error('Error loading products:', error);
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

  // Get filter parameters
  private getFilterParams(): any {
    const formValue = this.filterForm.value;
    const params: any = {
      page: this.currentPage,
      limit: this.itemsPerPage,
      sort_by: this.sortBy,
      sort_order: this.sortOrder
    };

    // Add non-empty filters
    Object.keys(formValue).forEach(key => {
      if (formValue[key] !== '' && formValue[key] !== null) {
        params[key] = formValue[key];
      }
    });

    return params;
  }

  // Apply filters and sorting
  private applyFilters(): void {
    let filtered = [...this.products];
    const formValue = this.filterForm.value;

    // Apply search filter
    if (formValue.search) {
      const searchTerm = formValue.search.toLowerCase();
      filtered = filtered.filter(product =>
        product.name.toLowerCase().includes(searchTerm) ||
        (product.description && product.description.toLowerCase().includes(searchTerm)) ||
        (product.tags && product.tags.some(tag => tag.toLowerCase().includes(searchTerm)))
      );
    }

    // Apply category filter
    if (formValue.category_id) {
      filtered = filtered.filter(product => product.category_id === parseInt(formValue.category_id));
    }

    // Apply availability filter
    if (formValue.is_available !== '') {
      filtered = filtered.filter(product => product.is_available === (formValue.is_available === 'true'));
    }

    // Apply featured filter
    if (formValue.is_featured !== '') {
      filtered = filtered.filter(product => product.is_featured === (formValue.is_featured === 'true'));
    }

    // Apply price range filter
    if (formValue.price_min) {
      filtered = filtered.filter(product => product.price >= parseFloat(formValue.price_min));
    }
    if (formValue.price_max) {
      filtered = filtered.filter(product => product.price <= parseFloat(formValue.price_max));
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let aValue: any, bValue: any;
      
      switch (this.sortBy) {
        case 'name':
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
          break;
        case 'price':
          aValue = a.price;
          bValue = b.price;
          break;
        case 'created_at':
          aValue = new Date(a.created_at);
          bValue = new Date(b.created_at);
          break;
        case 'sort_order':
        default:
          aValue = a.sort_order;
          bValue = b.sort_order;
          break;
      }

      if (aValue < bValue) return this.sortOrder === 'asc' ? -1 : 1;
      if (aValue > bValue) return this.sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    this.filteredProducts = filtered;
    this.totalItems = filtered.length;
    this.totalPages = Math.ceil(this.totalItems / this.itemsPerPage);
    
    // Reset to first page if current page is out of range
    if (this.currentPage > this.totalPages && this.totalPages > 0) {
      this.currentPage = 1;
    }
  }

  // Pagination methods
  get paginatedProducts(): Product[] {
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    const endIndex = startIndex + this.itemsPerPage;
    return this.filteredProducts.slice(startIndex, endIndex);
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  get pageNumbers(): number[] {
    const pages: number[] = [];
    const maxVisible = 5;
    let start = Math.max(1, this.currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(this.totalPages, start + maxVisible - 1);
    
    if (end - start < maxVisible - 1) {
      start = Math.max(1, end - maxVisible + 1);
    }
    
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    
    return pages;
  }

  // Product actions
  createProduct(): void {
    this.actionEvent.emit({ type: 'create' });
  }

  editProduct(product: Product): void {
    this.actionEvent.emit({ type: 'edit', data: product });
  }

  viewProduct(product: Product): void {
    this.actionEvent.emit({ type: 'view', data: product });
  }

  confirmDeleteProduct(product: Product): void {
    this.productToDelete = product;
    this.showDeleteModal = true;
  }

  deleteProduct(): void {
    if (!this.productToDelete) return;

    this.productService.deleteProduct(this.productToDelete.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.loadData();
            this.closeDeleteModal();
          }
        },
        error: (error) => {
          this.error = 'เกิดข้อผิดพลาดในการลบสินค้า';
          console.error('Error deleting product:', error);
        }
      });
  }

  // Toggle product availability
  toggleAvailability(product: Product): void {
    this.productService.toggleProductAvailability(product.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            product.is_available = !product.is_available;
            this.loadProductStatistics();
          }
        },
        error: (error) => {
          this.error = 'เกิดข้อผิดพลาดในการเปลี่ยนสถานะสินค้า';
          console.error('Error toggling product availability:', error);
        }
      });
  }

  // Toggle product featured status
  toggleFeatured(product: Product): void {
    this.productService.toggleProductFeatured(product.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            product.is_featured = !product.is_featured;
            this.loadProductStatistics();
          }
        },
        error: (error) => {
          this.error = 'เกิดข้อผิดพลาดในการเปลี่ยนสถานะสินค้าแนะนำ';
          console.error('Error toggling product featured:', error);
        }
      });
  }

  // Selection methods
  toggleProductSelection(productId: number): void {
    const index = this.selectedProducts.indexOf(productId);
    if (index > -1) {
      this.selectedProducts.splice(index, 1);
    } else {
      this.selectedProducts.push(productId);
    }
  }

  toggleAllSelection(): void {
    if (this.selectedProducts.length === this.paginatedProducts.length) {
      this.selectedProducts = [];
    } else {
      this.selectedProducts = this.paginatedProducts.map(p => p.id);
    }
  }

  isProductSelected(productId: number): boolean {
    return this.selectedProducts.includes(productId);
  }

  get hasSelectedProducts(): boolean {
    return this.selectedProducts.length > 0;
  }

  get allProductsSelected(): boolean {
    return this.paginatedProducts.length > 0 && 
           this.selectedProducts.length === this.paginatedProducts.length;
  }

  // Bulk actions
  openBulkActionModal(action: string): void {
    this.bulkAction = action;
    this.showBulkActionModal = true;
  }

  executeBulkAction(): void {
    if (!this.hasSelectedProducts) return;

    switch (this.bulkAction) {
      case 'toggle_availability':
        this.bulkToggleAvailability();
        break;
      case 'toggle_featured':
        this.bulkToggleFeatured();
        break;
      case 'delete':
        this.bulkDeleteProducts();
        break;
    }
  }

  private bulkToggleAvailability(): void {
    this.productService.bulkUpdateProducts(this.selectedProducts, { toggle_availability: true })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.loadData();
            this.closeBulkActionModal();
            this.selectedProducts = [];
          }
        },
        error: (error) => {
          this.error = 'เกิดข้อผิดพลาดในการอัปเดตสินค้า';
          console.error('Error bulk updating products:', error);
        }
      });
  }

  private bulkToggleFeatured(): void {
    this.productService.bulkUpdateProducts(this.selectedProducts, { toggle_featured: true })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.loadData();
            this.closeBulkActionModal();
            this.selectedProducts = [];
          }
        },
        error: (error) => {
          this.error = 'เกิดข้อผิดพลาดในการอัปเดตสินค้า';
          console.error('Error bulk updating products:', error);
        }
      });
  }

  private bulkDeleteProducts(): void {
    this.productService.bulkDeleteProducts(this.selectedProducts)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.loadData();
            this.closeBulkActionModal();
            this.selectedProducts = [];
          }
        },
        error: (error) => {
          this.error = 'เกิดข้อผิดพลาดในการลบสินค้า';
          console.error('Error bulk deleting products:', error);
        }
      });
  }

  // View and sorting methods
  changeViewMode(mode: 'grid' | 'list'): void {
    this.viewMode = mode;
    this.saveViewPreferences();
  }

  changeSorting(sortBy: string): void {
    if (this.sortBy === sortBy) {
      this.sortOrder = this.sortOrder === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortBy = sortBy as any;
      this.sortOrder = 'asc';
    }
    this.applyFilters();
    this.saveViewPreferences();
  }

  // Utility methods
  refresh(): void {
    this.refreshing = true;
    this.selectedProducts = [];
    this.loadData();
    this.actionEvent.emit({ type: 'refresh' });
  }

  clearFilters(): void {
    this.filterForm.reset();
    this.currentPage = 1;
  }

  getCategoryName(categoryId: number): string {
    const category = this.categories.find(c => c.id === categoryId);
    return category ? category.name : 'ไม่ระบุหมวดหมู่';
  }

  getProductImageUrl(product: Product): string {
    if (product.image_url) {
      return this.uploadService.getFullImageUrl(product.image_url);
    }
    return '/assets/images/no-product-image.png';
  }

  formatPrice(price: number): string {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB'
    }).format(price);
  }

  formatTags(tags: string[]): string {
    return tags ? tags.join(', ') : '';
  }

  // Modal methods
  closeDeleteModal(): void {
    this.showDeleteModal = false;
    this.productToDelete = null;
  }

  closeBulkActionModal(): void {
    this.showBulkActionModal = false;
    this.bulkAction = '';
  }

  closeReorderModal(): void {
    this.showReorderModal = false;
  }

  // Local storage for preferences
  private loadViewPreferences(): void {
    const saved = localStorage.getItem('productListPreferences');
    if (saved) {
      try {
        const prefs = JSON.parse(saved);
        this.viewMode = prefs.viewMode || 'grid';
        this.itemsPerPage = prefs.itemsPerPage || 12;
        this.sortBy = prefs.sortBy || 'sort_order';
        this.sortOrder = prefs.sortOrder || 'asc';
      } catch (error) {
        console.error('Error loading preferences:', error);
      }
    }
  }

  private saveViewPreferences(): void {
    const prefs = {
      viewMode: this.viewMode,
      itemsPerPage: this.itemsPerPage,
      sortBy: this.sortBy,
      sortOrder: this.sortOrder
    };
    localStorage.setItem('productListPreferences', JSON.stringify(prefs));
  }
}
