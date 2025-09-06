import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { PromotionService, Promotion, PromotionStats } from '../../../core/services/promotion.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastrService } from 'ngx-toastr';

@Component({
  selector: 'app-promotion-detail',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './promotion-detail.component.html',
  styleUrls: ['./promotion-detail.component.scss']
})
export class PromotionDetailComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  promotion: Promotion | null = null;
  promotionStats: PromotionStats | null = null;
  isLoading = false;
  isAdmin = false;
  promotionId: string | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private promotionService: PromotionService,
    private authService: AuthService,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    this.checkUserRole();
    this.promotionId = this.route.snapshot.paramMap.get('id');
    
    if (this.promotionId) {
      this.loadPromotionDetail();
    } else {
      this.router.navigate(['/promotions']);
    }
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

  private loadPromotionDetail(): void {
    if (!this.promotionId) return;

    this.isLoading = true;

    this.promotionService.getPromotionById(this.promotionId).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        if (response.success) {
          this.promotion = response.data;
          
          // Load stats if admin
          if (this.isAdmin) {
            this.loadPromotionStats();
          }
        } else {
          this.toastr.error('ไม่พบโปรโมชั่นที่ต้องการ');
          this.router.navigate(['/promotions']);
        }
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading promotion:', error);
        this.toastr.error('เกิดข้อผิดพลาดในการโหลดโปรโมชั่น');
        this.router.navigate(['/promotions']);
        this.isLoading = false;
      }
    });
  }

  private loadPromotionStats(): void {
    if (!this.promotionId || !this.isAdmin) return;

    this.promotionService.getPromotionStats(this.promotionId).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        if (response.success) {
          this.promotionStats = response.data;
        }
      },
      error: (error) => {
        console.error('Error loading promotion stats:', error);
      }
    });
  }

  onEditPromotion(): void {
    if (!this.isAdmin || !this.promotion) {
      this.toastr.error('คุณไม่มีสิทธิ์ในการแก้ไขโปรโมชั่น');
      return;
    }
    this.router.navigate(['/admin/promotions/edit', this.promotion.id]);
  }

  onDeletePromotion(): void {
    if (!this.isAdmin || !this.promotion) {
      this.toastr.error('คุณไม่มีสิทธิ์ในการลบโปรโมชั่น');
      return;
    }

    if (confirm(`คุณต้องการลบโปรโมชั่น "${this.promotion.name}" หรือไม่?`)) {
      this.promotionService.deletePromotion(this.promotion.id).pipe(
        takeUntil(this.destroy$)
      ).subscribe({
        next: (response) => {
          if (response.success) {
            this.toastr.success('ลบโปรโมชั่นเรียบร้อยแล้ว');
            this.router.navigate(['/promotions']);
          }
        },
        error: (error) => {
          console.error('Error deleting promotion:', error);
          this.toastr.error('เกิดข้อผิดพลาดในการลบโปรโมชั่น');
        }
      });
    }
  }

  onToggleStatus(): void {
    if (!this.isAdmin || !this.promotion) {
      this.toastr.error('คุณไม่มีสิทธิ์ในการเปลี่ยนสถานะโปรโมชั่น');
      return;
    }

    const newStatus = this.promotion.status === 'active' ? 'inactive' : 'active';
    
    this.promotionService.updatePromotion(this.promotion.id, { status: newStatus }).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        if (response.success) {
          this.promotion = response.data;
          this.toastr.success('เปลี่ยนสถานะโปรโมชั่นเรียบร้อยแล้ว');
        }
      },
      error: (error) => {
        console.error('Error updating promotion status:', error);
        this.toastr.error('เกิดข้อผิดพลาดในการเปลี่ยนสถานะโปรโมชั่น');
      }
    });
  }

  onBackToList(): void {
    this.router.navigate(['/promotions']);
  }

  // Utility methods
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
    return new Date(dateString).toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  formatDateTime(dateString: string): string {
    return new Date(dateString).toLocaleString('th-TH');
  }

  formatCurrency(amount: number): string {
    return `฿${amount.toLocaleString()}`;
  }

  getDaysUntilExpiry(): number {
    if (!this.promotion) return 0;
    const now = new Date();
    const endDate = new Date(this.promotion.end_date);
    return Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  }

  getDaysSinceStart(): number {
    if (!this.promotion) return 0;
    const now = new Date();
    const startDate = new Date(this.promotion.start_date);
    return Math.ceil((now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  }

  getPromotionDuration(): number {
    if (!this.promotion) return 0;
    const startDate = new Date(this.promotion.start_date);
    const endDate = new Date(this.promotion.end_date);
    return Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  }

  canUsePromotion(): boolean {
    if (!this.promotion) return false;
    return this.isPromotionActive(this.promotion) && !this.isPromotionExpiringSoon(this.promotion);
  }
}
