import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { PromotionService, Promotion } from '../../../core/services/promotion.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastrService } from 'ngx-toastr';

@Component({
  selector: 'app-promotion-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './promotion-list.component.html',
  styleUrls: ['./promotion-list.component.scss']
})
export class PromotionListComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  promotions: Promotion[] = [];
  filteredPromotions: Promotion[] = [];
  isLoading = false;
  isAdmin = false;
  
  // Filters
  filters = {
    status: '',
    discount_type: '',
    search: '',
    membership_level: '',
    is_active_only: false
  };

  // Pagination
  currentPage = 1;
  itemsPerPage = 12;
  totalItems = 0;
  totalPages = 0;

  // View mode
  viewMode: 'grid' | 'list' = 'grid';

  // Bulk actions
  selectedPromotions: string[] = [];
  showBulkActions = false;

  constructor(
    private promotionService: PromotionService,
    private authService: AuthService,
    private router: Router,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    this.checkUserRole();
    this.loadPromotions();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private checkUserRole(): void {
    this.authService.currentUser$.pipe(
      takeUntil(this.destroy$)
    ).subscribe(user => {
      this.isAdmin = user?.role === 'admin' || user?.role === 'manager';
    });
  }

  loadPromotions(): void {
    this.isLoading = true;

    const options = {
      page: this.currentPage,
      limit: this.itemsPerPage,
      status: this.filters.status || undefined,
      discount_type: this.filters.discount_type || undefined,
      is_active_only: this.filters.is_active_only
    };

    this.promotionService.getAllPromotions(options).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        if (response.success) {
          this.promotions = response.data;
          this.totalItems = response.pagination.total;
          this.totalPages = response.pagination.pages;
          this.applyClientSideFilters();
        }
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading promotions:', error);
        this.toastr.error('เกิดข้อผิดพลาดในการโหลดโปรโมชั่น');
        this.isLoading = false;
      }
    });
  }

  private applyClientSideFilters(): void {
    let filtered = [...this.promotions];

    // Search filter
    if (this.filters.search) {
      const searchTerm = this.filters.search.toLowerCase();
      filtered = filtered.filter(promotion => 
        promotion.name.toLowerCase().includes(searchTerm) ||
        promotion.description?.toLowerCase().includes(searchTerm) ||
        promotion.code?.toLowerCase().includes(searchTerm)
      );
    }

    // Membership level filter
    if (this.filters.membership_level) {
      filtered = filtered.filter(promotion => 
        promotion.minimum_membership_level === this.filters.membership_level
      );
    }

    this.filteredPromotions = filtered;
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.loadPromotions();
  }

  onSearchChange(): void {
    this.applyClientSideFilters();
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.loadPromotions();
  }

  onViewModeChange(mode: 'grid' | 'list'): void {
    this.viewMode = mode;
  }

  // Promotion actions
  onCreatePromotion(): void {
    if (!this.isAdmin) {
      this.toastr.error('คุณไม่มีสิทธิ์ในการสร้างโปรโมชั่น');
      return;
    }
    this.router.navigate(['/admin/promotions/create']);
  }

  onEditPromotion(promotion: Promotion): void {
    if (!this.isAdmin) {
      this.toastr.error('คุณไม่มีสิทธิ์ในการแก้ไขโปรโมชั่น');
      return;
    }
    this.router.navigate(['/admin/promotions/edit', promotion.id]);
  }

  onViewPromotion(promotion: Promotion): void {
    this.router.navigate(['/promotions', promotion.id]);
  }

  onDeletePromotion(promotion: Promotion): void {
    if (!this.isAdmin) {
      this.toastr.error('คุณไม่มีสิทธิ์ในการลบโปรโมชั่น');
      return;
    }

    if (confirm(`คุณต้องการลบโปรโมชั่น "${promotion.name}" หรือไม่?`)) {
      this.promotionService.deletePromotion(promotion.id).pipe(
        takeUntil(this.destroy$)
      ).subscribe({
        next: (response) => {
          if (response.success) {
            this.toastr.success('ลบโปรโมชั่นเรียบร้อยแล้ว');
            this.loadPromotions();
          }
        },
        error: (error) => {
          console.error('Error deleting promotion:', error);
          this.toastr.error('เกิดข้อผิดพลาดในการลบโปรโมชั่น');
        }
      });
    }
  }

  onTogglePromotionStatus(promotion: Promotion): void {
    if (!this.isAdmin) {
      this.toastr.error('คุณไม่มีสิทธิ์ในการเปลี่ยนสถานะโปรโมชั่น');
      return;
    }

    const newStatus = promotion.status === 'active' ? 'inactive' : 'active';
    
    this.promotionService.updatePromotion(promotion.id, { status: newStatus }).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        if (response.success) {
          this.toastr.success('เปลี่ยนสถานะโปรโมชั่นเรียบร้อยแล้ว');
          this.loadPromotions();
        }
      },
      error: (error) => {
        console.error('Error updating promotion status:', error);
        this.toastr.error('เกิดข้อผิดพลาดในการเปลี่ยนสถานะโปรโมชั่น');
      }
    });
  }

  // Bulk actions
  onSelectPromotion(promotionId: string, event: any): void {
    if (event.target.checked) {
      this.selectedPromotions.push(promotionId);
    } else {
      this.selectedPromotions = this.selectedPromotions.filter(id => id !== promotionId);
    }
    this.showBulkActions = this.selectedPromotions.length > 0;
  }

  onSelectAllPromotions(event: any): void {
    if (event.target.checked) {
      this.selectedPromotions = this.filteredPromotions.map(p => p.id);
    } else {
      this.selectedPromotions = [];
    }
    this.showBulkActions = this.selectedPromotions.length > 0;
  }

  onBulkStatusUpdate(status: string): void {
    if (!this.isAdmin || this.selectedPromotions.length === 0) return;

    this.promotionService.bulkUpdateStatus(this.selectedPromotions, status).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        if (response.success) {
          this.toastr.success(`อัปเดตสถานะ ${this.selectedPromotions.length} โปรโมชั่นเรียบร้อยแล้ว`);
          this.selectedPromotions = [];
          this.showBulkActions = false;
          this.loadPromotions();
        }
      },
      error: (error) => {
        console.error('Error bulk updating promotions:', error);
        this.toastr.error('เกิดข้อผิดพลาดในการอัปเดตโปรโมชั่น');
      }
    });
  }

  // Utility methods
  isPromotionSelected(promotionId: string): boolean {
    return this.selectedPromotions.includes(promotionId);
  }

  areAllPromotionsSelected(): boolean {
    return this.filteredPromotions.length > 0 && 
           this.selectedPromotions.length === this.filteredPromotions.length;
  }

  getStatusLabel(status: string): string {
    return this.promotionService.getStatusLabel(status);
  }

  getStatusColor(status: string): string {
    return this.promotionService.getStatusColor(status);
  }

  getDiscountTypeLabel(type: string): string {
    return this.promotionService.getDiscountTypeLabel(type);
  }

  getMembershipLevelLabel(level: string): string {
    return this.promotionService.getMembershipLevelLabel(level);
  }

  formatDiscountValue(promotion: Promotion): string {
    return this.promotionService.formatDiscountValue(promotion);
  }

  isPromotionActive(promotion: Promotion): boolean {
    return this.promotionService.isPromotionActive(promotion);
  }

  isPromotionExpiringSoon(promotion: Promotion): boolean {
    return this.promotionService.isPromotionExpiringSoon(promotion);
  }

  getUsagePercentage(promotion: Promotion): number {
    return this.promotionService.getUsagePercentage(promotion);
  }

  formatDate(dateString: string): string {
    return new Date(dateString).toLocaleDateString('th-TH');
  }

  formatDateTime(dateString: string): string {
    return new Date(dateString).toLocaleString('th-TH');
  }

  // Pagination helpers
  getPaginationPages(): number[] {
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

  canGoToPreviousPage(): boolean {
    return this.currentPage > 1;
  }

  canGoToNextPage(): boolean {
    return this.currentPage < this.totalPages;
  }
}
