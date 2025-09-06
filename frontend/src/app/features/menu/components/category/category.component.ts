import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute, NavigationEnd } from '@angular/router';
import { Subject, takeUntil, filter } from 'rxjs';

import { CategoryListComponent } from '../category-list/category-list.component';
import { CategoryFormComponent } from '../category-form/category-form.component';
import { CategoryService, Category } from '../../../../core/services/category.service';

@Component({
  selector: 'app-category',
  standalone: true,
  imports: [
    CommonModule,
    CategoryListComponent,
    CategoryFormComponent
  ],
  templateUrl: './category.component.html',
  styleUrls: ['./category.component.scss']
})
export class CategoryComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  // Current view state
  currentView: 'list' | 'form' = 'list';
  formMode: 'create' | 'edit' = 'create';
  selectedCategoryId: number | null = null;

  // Navigation state
  breadcrumbs: Array<{ label: string; route?: string }> = [];
  pageTitle = 'จัดการหมวดหมู่';
  
  // Loading and error states
  loading = false;
  error: string | null = null;

  // Statistics for dashboard
  categoryStats = {
    total: 0,
    active: 0,
    inactive: 0,
    withProducts: 0
  };

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private categoryService: CategoryService
  ) {}

  ngOnInit(): void {
    this.initializeComponent();
    this.subscribeToRouteChanges();
    this.loadCategoryStatistics();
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
      this.selectedCategoryId = null;
    } else if (id && !isNaN(parseInt(id, 10))) {
      this.currentView = 'form';
      this.formMode = 'edit';
      this.selectedCategoryId = parseInt(id, 10);
    } else {
      this.currentView = 'list';
      this.formMode = 'create';
      this.selectedCategoryId = null;
    }

    this.updatePageTitle();
  }

  // Determine current view based on route
  private determineCurrentView(): void {
    const url = this.router.url;
    
    if (url.includes('/new')) {
      this.currentView = 'form';
      this.formMode = 'create';
      this.selectedCategoryId = null;
    } else if (url.includes('/edit/')) {
      this.currentView = 'form';
      this.formMode = 'edit';
      // Extract ID from URL
      const matches = url.match(/\/edit\/(\d+)/);
      this.selectedCategoryId = matches ? parseInt(matches[1], 10) : null;
    } else {
      this.currentView = 'list';
      this.formMode = 'create';
      this.selectedCategoryId = null;
    }

    this.updatePageTitle();
  }

  // Update page title based on current view
  private updatePageTitle(): void {
    switch (this.currentView) {
      case 'list':
        this.pageTitle = 'จัดการหมวดหมู่';
        break;
      case 'form':
        this.pageTitle = this.formMode === 'create' ? 'เพิ่มหมวดหมู่ใหม่' : 'แก้ไขหมวดหมู่';
        break;
      default:
        this.pageTitle = 'จัดการหมวดหมู่';
    }
  }

  // Update breadcrumbs based on current view
  private updateBreadcrumbs(): void {
    this.breadcrumbs = [
      { label: 'หน้าหลัก', route: '/dashboard' },
      { label: 'จัดการเมนู', route: '/menu' },
      { label: 'หมวดหมู่', route: '/menu/categories' }
    ];

    if (this.currentView === 'form') {
      if (this.formMode === 'create') {
        this.breadcrumbs.push({ label: 'เพิ่มหมวดหมู่ใหม่' });
      } else {
        this.breadcrumbs.push({ label: 'แก้ไขหมวดหมู่' });
      }
    }
  }

  // Load category statistics
  private loadCategoryStatistics(): void {
    this.categoryService.getCategoryStatistics()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.categoryStats = {
              total: response.data.total || 0,
              active: response.data.active || 0,
              inactive: response.data.inactive || 0,
              withProducts: response.data.with_products || 0
            };
          }
        },
        error: (error) => {
          console.error('Error loading category statistics:', error);
        }
      });
  }

  // Navigation methods
  navigateToList(): void {
    this.router.navigate(['/menu/categories']);
  }

  navigateToCreate(): void {
    this.router.navigate(['/menu/categories/new']);
  }

  navigateToEdit(categoryId: number): void {
    this.router.navigate(['/menu/categories/edit', categoryId]);
  }

  navigateToBreadcrumb(route: string): void {
    if (route) {
      this.router.navigate([route]);
    }
  }

  // Event handlers from child components
  onCategoryFormSubmit(category: Category): void {
    // Refresh statistics after form submission
    this.loadCategoryStatistics();
    
    // Navigate back to list
    this.navigateToList();
    
    // Show success message (could be implemented with a toast service)
    console.log('Category saved successfully:', category);
  }

  onCategoryFormCancel(): void {
    this.navigateToList();
  }

  onCategoryListAction(action: { type: string; data?: any }): void {
    switch (action.type) {
      case 'create':
        this.navigateToCreate();
        break;
      case 'edit':
        if (action.data?.id) {
          this.navigateToEdit(action.data.id);
        }
        break;
      case 'refresh':
        this.loadCategoryStatistics();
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
        return 'fas fa-tags';
    }
  }

  // Check if current route is active
  isRouteActive(route: string): boolean {
    return this.router.url === route;
  }

  // Get current route info
  getCurrentRouteInfo(): { view: string; mode?: string; id?: number } {
    return {
      view: this.currentView,
      mode: this.formMode,
      id: this.selectedCategoryId || undefined
    };
  }

  // Handle errors
  handleError(error: string): void {
    this.error = error;
    console.error('Category component error:', error);
  }

  clearError(): void {
    this.error = null;
  }

  // Refresh current view
  refreshCurrentView(): void {
    switch (this.currentView) {
      case 'list':
        this.loadCategoryStatistics();
        break;
      case 'form':
        // Form will handle its own refresh
        break;
    }
  }

  // Check if user can perform actions (could be extended with role-based permissions)
  canCreateCategory(): boolean {
    // This could be extended to check user permissions
    return true;
  }

  canEditCategory(): boolean {
    // This could be extended to check user permissions
    return true;
  }

  canDeleteCategory(): boolean {
    // This could be extended to check user permissions
    return true;
  }
}
