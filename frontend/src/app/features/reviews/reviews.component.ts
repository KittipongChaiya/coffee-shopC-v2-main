import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSliderModule } from '@angular/material/slider';
import { Subject, takeUntil } from 'rxjs';
import { ReviewService, Review, ReviewStatistics } from '../../core/services/review.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-reviews',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatSelectModule,
    MatTabsModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatPaginatorModule,
    MatDialogModule,
    MatTooltipModule,
    MatSliderModule
  ],
  templateUrl: './reviews.component.html',
  styleUrls: ['./reviews.component.scss']
})
export class ReviewsComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  reviews: Review[] = [];
  statistics: ReviewStatistics | null = null;
  loading = false;
  canCreateReview = true;
  
  // Filters
  sortBy = 'created_at';
  ratingFilter = '';
  statusFilter = '';
  searchQuery = '';
  
  // Pagination
  currentPage = 1;
  pageSize = 12;
  totalReviews = 0;

  constructor(
    private reviewService: ReviewService,
    private notificationService: NotificationService,
    private dialog: MatDialog,
    private fb: FormBuilder
  ) {}

  ngOnInit(): void {
    this.loadReviews();
    this.loadStatistics();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadReviews(): void {
    this.loading = true;
    
    const options = {
      page: this.currentPage,
      limit: this.pageSize,
      sort_by: this.sortBy,
      rating: this.ratingFilter ? parseInt(this.ratingFilter) : undefined,
      status: this.statusFilter || undefined,
      search: this.searchQuery || undefined
    };

    this.reviewService.getReviews(options).subscribe({
      next: (response) => {
        this.loading = false;
        if (response.success) {
          this.reviews = response.data.reviews;
          this.totalReviews = response.data.pagination?.total || this.reviews.length;
        }
      },
      error: (error) => {
        this.loading = false;
        console.error('Error loading reviews:', error);
        this.notificationService.showError('เกิดข้อผิดพลาดในการโหลดรีวิว');
      }
    });
  }

  loadStatistics(): void {
    this.reviewService.getReviewStatistics().subscribe({
      next: (response) => {
        if (response.success) {
          this.statistics = response.data;
        }
      },
      error: (error) => {
        console.error('Error loading review statistics:', error);
      }
    });
  }

  onSortChange(): void {
    this.currentPage = 1;
    this.loadReviews();
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.loadReviews();
  }

  onSearchChange(): void {
    // Debounce search
    setTimeout(() => {
      this.currentPage = 1;
      this.loadReviews();
    }, 500);
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex + 1;
    this.pageSize = event.pageSize;
    this.loadReviews();
  }

  markAsHelpful(reviewId: number): void {
    this.reviewService.markReviewAsHelpful(reviewId).subscribe({
      next: (response) => {
        if (response.success) {
          // Update the review in the list
          const review = this.reviews.find(r => r.id === reviewId);
          if (review) {
            review.helpful_count = (review.helpful_count || 0) + 1;
            review.user_marked_helpful = true;
          }
          this.notificationService.showSuccess('ทำเครื่องหมายเป็นประโยชน์เรียบร้อย');
        }
      },
      error: (error) => {
        console.error('Error marking review as helpful:', error);
        this.notificationService.showError('เกิดข้อผิดพลาดในการทำเครื่องหมาย');
      }
    });
  }

  viewReviewDetails(review: Review): void {
    // Open review details dialog
    // Implementation would go here
  }

  editReview(review: Review): void {
    // Open edit review dialog
    // Implementation would go here
  }

  deleteReview(reviewId: number): void {
    if (confirm('คุณต้องการลบรีวิวนี้หรือไม่?')) {
      this.reviewService.deleteReview(reviewId).subscribe({
        next: (response) => {
          if (response.success) {
            this.reviews = this.reviews.filter(r => r.id !== reviewId);
            this.totalReviews--;
            this.notificationService.showSuccess('ลบรีวิวเรียบร้อย');
            this.loadStatistics();
          }
        },
        error: (error) => {
          console.error('Error deleting review:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการลบรีวิว');
        }
      });
    }
  }

  openCreateReviewDialog(): void {
    // Open create review dialog
    // Implementation would go here
  }

  // Helper methods
  getStars(rating: number): number[] {
    return Array.from({ length: 5 }, (_, i) => i + 1);
  }

  formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  getStatusLabel(status: string): string {
    const labels: { [key: string]: string } = {
      'published': 'เผยแพร่แล้ว',
      'pending': 'รอการอนุมัติ',
      'rejected': 'ถูกปฏิเสธ'
    };
    return labels[status] || status;
  }

  canEditReview(review: Review): boolean {
    // Logic to determine if user can edit this review
    return review.status === 'pending' || review.status === 'rejected';
  }

  canDeleteReview(review: Review): boolean {
    // Logic to determine if user can delete this review
    return true; // Adjust based on business rules
  }
}
