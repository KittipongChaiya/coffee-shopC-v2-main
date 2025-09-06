import { Component, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

import { CategoryService, Category, CategoryStats } from '../../../../core/services/category.service';
import { UploadService } from '../../../../core/services/upload.service';

@Component({
  selector: 'app-category-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './category-list.component.html',
  styleUrls: ['./category-list.component.scss']
})
export class CategoryListComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  categories: Category[] = [];
  filteredCategories: Category[] = [];
  stats: CategoryStats | null = null;
  loading = false;
  error: string | null = null;

  // Filters and search
  searchTerm = '';
  showInactive = false;
  filterByProducts: 'all' | 'with_products' | 'empty' = 'all';
  sortBy: 'name' | 'created_at' | 'sort_order' | 'product_count' = 'sort_order';
  sortDirection: 'asc' | 'desc' = 'asc';

  // Selection and bulk actions
  selectedCategories: Set<number> = new Set();
  showBulkActions = false;

  // Modal states
  showDeleteModal = false;
  showReorderModal = false;
  categoryToDelete: Category | null = null;

  constructor(
    private categoryService: CategoryService,
    private uploadService: UploadService
  ) {}

  ngOnInit(): void {
    this.loadCategories();
    this.loadStats();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // Load categories
  loadCategories(): void {
    this.loading = true;
    this.error = null;

    this.categoryService.getCategories(this.showInactive, true)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && Array.isArray(response.data)) {
            this.categories = response.data;
            this.applyFilters();
          }
          this.loading = false;
        },
        error: (error) => {
          this.error = 'เกิดข้อผิดพลาดในการโหลดข้อมูลหมวดหมู่';
          this.loading = false;
          console.error('Error loading categories:', error);
        }
      });
  }

  // Load statistics
  loadStats(): void {
    this.categoryService.getCategoryStats()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.stats = response.data;
          }
        },
        error: (error) => {
          console.error('Error loading stats:', error);
        }
      });
  }

  // Apply filters and search
  applyFilters(): void {
    let filtered = [...this.categories];

    // Search filter
    if (this.searchTerm.trim()) {
      filtered = this.categoryService.searchCategories(this.searchTerm);
    }

    // Active/inactive filter
    if (!this.showInactive) {
      filtered = filtered.filter(cat => cat.is_active);
    }

    // Products filter
    if (this.filterByProducts === 'with_products') {
      filtered = filtered.filter(cat => (cat.product_count || 0) > 0);
    } else if (this.filterByProducts === 'empty') {
      filtered = filtered.filter(cat => (cat.product_count || 0) === 0);
    }

    // Sort
    filtered.sort((a, b) => {
      let aValue: any, bValue: any;
      
      switch (this.sortBy) {
        case 'name':
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
          break;
        case 'created_at':
          aValue = new Date(a.created_at);
          bValue = new Date(b.created_at);
          break;
        case 'sort_order':
          aValue = a.sort_order;
          bValue = b.sort_order;
          break;
        case 'product_count':
          aValue = a.product_count || 0;
          bValue = b.product_count || 0;
          break;
        default:
          return 0;
      }

      if (aValue < bValue) return this.sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return this.sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    this.filteredCategories = filtered;
  }

  // Search handler
  onSearch(): void {
    this.applyFilters();
  }

  // Filter change handlers
  onFilterChange(): void {
    this.loadCategories();
  }

  onSortChange(): void {
    this.applyFilters();
  }

  // Selection handlers
  toggleSelection(categoryId: number): void {
    if (this.selectedCategories.has(categoryId)) {
      this.selectedCategories.delete(categoryId);
    } else {
      this.selectedCategories.add(categoryId);
    }
    this.showBulkActions = this.selectedCategories.size > 0;
  }

  selectAll(): void {
    if (this.selectedCategories.size === this.filteredCategories.length) {
      this.selectedCategories.clear();
    } else {
      this.filteredCategories.forEach(cat => this.selectedCategories.add(cat.id));
    }
    this.showBulkActions = this.selectedCategories.size > 0;
  }

  clearSelection(): void {
    this.selectedCategories.clear();
    this.showBulkActions = false;
  }

  // Category actions
  toggleActive(category: Category): void {
    const updatedData = { is_active: !category.is_active };
    
    this.categoryService.updateCategory(category.id, updatedData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.loadCategories();
            this.loadStats();
          }
        },
        error: (error) => {
          this.error = 'เกิดข้อผิดพลาดในการอัปเดตสถานะหมวดหมู่';
          console.error('Error toggling category status:', error);
        }
      });
  }

  // Delete category
  confirmDelete(category: Category): void {
    this.categoryToDelete = category;
    this.showDeleteModal = true;
  }

  deleteCategory(): void {
    if (!this.categoryToDelete) return;

    this.categoryService.deleteCategory(this.categoryToDelete.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.loadCategories();
            this.loadStats();
            this.closeDeleteModal();
          }
        },
        error: (error) => {
          this.error = 'เกิดข้อผิดพลาดในการลบหมวดหมู่';
          console.error('Error deleting category:', error);
        }
      });
  }

  closeDeleteModal(): void {
    this.showDeleteModal = false;
    this.categoryToDelete = null;
  }

  // Restore category
  restoreCategory(category: Category): void {
    this.categoryService.restoreCategory(category.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.loadCategories();
            this.loadStats();
          }
        },
        error: (error) => {
          this.error = 'เกิดข้อผิดพลาดในการกู้คืนหมวดหมู่';
          console.error('Error restoring category:', error);
        }
      });
  }

  // Bulk actions
  bulkToggleActive(): void {
    const selectedIds = Array.from(this.selectedCategories);
    const promises = selectedIds.map(id => {
      const category = this.categories.find(cat => cat.id === id);
      if (category) {
        return this.categoryService.updateCategory(id, { is_active: !category.is_active }).toPromise();
      }
      return Promise.resolve();
    });

    Promise.all(promises).then(() => {
      this.loadCategories();
      this.loadStats();
      this.clearSelection();
    }).catch(error => {
      this.error = 'เกิดข้อผิดพลาดในการอัปเดตหมวดหมู่';
      console.error('Error in bulk toggle:', error);
    });
  }

  bulkDelete(): void {
    const selectedIds = Array.from(this.selectedCategories);
    const promises = selectedIds.map(id => 
      this.categoryService.deleteCategory(id).toPromise()
    );

    Promise.all(promises).then(() => {
      this.loadCategories();
      this.loadStats();
      this.clearSelection();
    }).catch(error => {
      this.error = 'เกิดข้อผิดพลาดในการลบหมวดหมู่';
      console.error('Error in bulk delete:', error);
    });
  }

  // Reorder categories
  openReorderModal(): void {
    this.showReorderModal = true;
  }

  closeReorderModal(): void {
    this.showReorderModal = false;
  }

  onReorderSave(reorderedCategories: { id: number; sort_order: number }[]): void {
    this.categoryService.reorderCategories(reorderedCategories)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.loadCategories();
            this.closeReorderModal();
          }
        },
        error: (error) => {
          this.error = 'เกิดข้อผิดพลาดในการจัดเรียงหมวดหมู่';
          console.error('Error reordering categories:', error);
        }
      });
  }

  // Utility methods
  getImageUrl(imageUrl: string | undefined): string {
    if (!imageUrl) return '/assets/images/no-image.png';
    return this.uploadService.getFullImageUrl(imageUrl);
  }

  getThumbnailUrl(imageUrl: string | undefined): string {
    if (!imageUrl) return '/assets/images/no-image.png';
    return this.uploadService.getFullImageUrl(this.uploadService.getThumbnailUrl(imageUrl));
  }

  formatDate(dateString: string): string {
    return new Date(dateString).toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  // Clear error
  clearError(): void {
    this.error = null;
  }

  // Refresh data
  refresh(): void {
    this.loadCategories();
    this.loadStats();
  }

  // Track by function for ngFor
  trackByCategory(index: number, category: Category): number {
    return category.id;
  }
}
