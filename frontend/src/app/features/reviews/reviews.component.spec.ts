import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialogModule } from '@angular/material/dialog';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { of, throwError } from 'rxjs';

import { ReviewsComponent } from './reviews.component';
import { ReviewService } from '../../core/services/review.service';
import { NotificationService } from '../../core/services/notification.service';

describe('ReviewsComponent', () => {
  let component: ReviewsComponent;
  let fixture: ComponentFixture<ReviewsComponent>;
  let mockReviewService: jasmine.SpyObj<ReviewService>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;

  const mockReview = {
    id: 1,
    customer_name: 'John Doe',
    rating: 5,
    comment: 'เยี่ยมมาก! กาแฟอร่อยและบริการดี',
    status: 'approved',
    order_id: 123,
    product_name: 'Cappuccino',
    helpful_count: 5,
    user_marked_helpful: false,
    admin_response: 'ขอบคุณสำหรับรีวิวครับ',
    response_date: '2024-01-16T10:00:00Z',
    created_at: '2024-01-15T10:00:00Z',
    images: ['image1.jpg', 'image2.jpg']
  };

  const mockStatistics = {
    total_reviews: 150,
    average_rating: 4.2,
    positive_reviews: 120,
    recent_reviews: 15
  };

  const mockRatingDistribution = {
    5: 80,
    4: 40,
    3: 20,
    2: 7,
    1: 3
  };

  beforeEach(async () => {
    const reviewServiceSpy = jasmine.createSpyObj('ReviewService', [
      'getReviews',
      'getReviewStatistics',
      'getRatingDistribution',
      'approveReview',
      'rejectReview',
      'markAsHelpful',
      'deleteReview',
      'respondToReview'
    ]);

    const notificationServiceSpy = jasmine.createSpyObj('NotificationService', [
      'showSuccess',
      'showError',
      'showInfo'
    ]);

    await TestBed.configureTestingModule({
      imports: [
        ReviewsComponent,
        NoopAnimationsModule,
        MatDialogModule,
        MatSnackBarModule
      ],
      providers: [
        { provide: ReviewService, useValue: reviewServiceSpy },
        { provide: NotificationService, useValue: notificationServiceSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ReviewsComponent);
    component = fixture.componentInstance;
    mockReviewService = TestBed.inject(ReviewService) as jasmine.SpyObj<ReviewService>;
    mockNotificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;

    // Setup default mock responses
    mockReviewService.getReviews.and.returnValue(of({
      success: true,
      data: {
        reviews: [mockReview],
        pagination: { total: 1, page: 1, limit: 20 }
      }
    }));

    mockReviewService.getReviewStatistics.and.returnValue(of({
      success: true,
      data: mockStatistics
    }));

    mockReviewService.getRatingDistribution.and.returnValue(of({
      success: true,
      data: mockRatingDistribution
    }));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load reviews on init', () => {
    component.ngOnInit();
    
    expect(mockReviewService.getReviews).toHaveBeenCalled();
    expect(mockReviewService.getReviewStatistics).toHaveBeenCalled();
    expect(mockReviewService.getRatingDistribution).toHaveBeenCalled();
    expect(component.reviews).toEqual([mockReview]);
    expect(component.statistics).toEqual(mockStatistics);
    expect(component.ratingDistribution).toEqual(mockRatingDistribution);
  });

  it('should handle loading state correctly', () => {
    component.loadReviews();
    
    expect(component.loading).toBe(true);
    
    // After the observable completes
    fixture.detectChanges();
    
    expect(component.loading).toBe(false);
  });

  it('should filter reviews when filter changes', () => {
    component.ratingFilter = '5';
    component.onFilterChange();
    
    expect(mockReviewService.getReviews).toHaveBeenCalledWith(
      jasmine.objectContaining({
        rating: '5',
        page: 1
      })
    );
  });

  it('should sort reviews when sort changes', () => {
    component.sortBy = 'rating';
    component.sortOrder = 'asc';
    component.onSortChange();
    
    expect(mockReviewService.getReviews).toHaveBeenCalledWith(
      jasmine.objectContaining({
        sort_by: 'rating',
        sort_order: 'asc',
        page: 1
      })
    );
  });

  it('should approve review', () => {
    mockReviewService.approveReview.and.returnValue(of({
      success: true,
      data: null
    }));

    component.approveReview(mockReview);
    
    expect(mockReviewService.approveReview).toHaveBeenCalledWith(mockReview.id);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('อนุมัติรีวิวเรียบร้อย');
  });

  it('should reject review with reason', () => {
    spyOn(window, 'prompt').and.returnValue('เนื้อหาไม่เหมาะสม');
    mockReviewService.rejectReview.and.returnValue(of({
      success: true,
      data: null
    }));

    component.rejectReview(mockReview);
    
    expect(window.prompt).toHaveBeenCalledWith('กรุณาระบุเหตุผลในการปฏิเสธ:');
    expect(mockReviewService.rejectReview).toHaveBeenCalledWith(mockReview.id, 'เนื้อหาไม่เหมาะสม');
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ปฏิเสธรีวิวเรียบร้อย');
  });

  it('should not reject review when no reason provided', () => {
    spyOn(window, 'prompt').and.returnValue(null);

    component.rejectReview(mockReview);
    
    expect(mockReviewService.rejectReview).not.toHaveBeenCalled();
  });

  it('should mark review as helpful', () => {
    mockReviewService.markAsHelpful.and.returnValue(of({
      success: true,
      data: null
    }));

    component.markAsHelpful(mockReview);
    
    expect(mockReviewService.markAsHelpful).toHaveBeenCalledWith(mockReview.id);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ทำเครื่องหมายว่าเป็นประโยชน์แล้ว');
  });

  it('should delete review with confirmation', () => {
    spyOn(window, 'confirm').and.returnValue(true);
    mockReviewService.deleteReview.and.returnValue(of({
      success: true,
      data: null
    }));

    component.deleteReview(mockReview);
    
    expect(window.confirm).toHaveBeenCalledWith('คุณต้องการลบรีวิวนี้หรือไม่?');
    expect(mockReviewService.deleteReview).toHaveBeenCalledWith(mockReview.id);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ลบรีวิวเรียบร้อย');
  });

  it('should not delete review when cancelled', () => {
    spyOn(window, 'confirm').and.returnValue(false);

    component.deleteReview(mockReview);
    
    expect(mockReviewService.deleteReview).not.toHaveBeenCalled();
  });

  it('should respond to review', () => {
    spyOn(window, 'prompt').and.returnValue('ขอบคุณสำหรับรีวิวครับ');
    mockReviewService.respondToReview.and.returnValue(of({
      success: true,
      data: null
    }));

    component.respondToReview(mockReview);
    
    expect(window.prompt).toHaveBeenCalledWith('กรุณาใส่การตอบกลับ:', mockReview.admin_response || '');
    expect(mockReviewService.respondToReview).toHaveBeenCalledWith(mockReview.id, 'ขอบคุณสำหรับรีวิวครับ');
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ตอบกลับรีวิวเรียบร้อย');
  });

  it('should generate stars array correctly', () => {
    expect(component.getStarsArray(5)).toEqual([1, 2, 3, 4, 5]);
    expect(component.getStarsArray(3)).toEqual([1, 2, 3, 4, 5]);
  });

  it('should get correct status labels', () => {
    expect(component.getStatusLabel('approved')).toBe('อนุมัติแล้ว');
    expect(component.getStatusLabel('pending')).toBe('รอการอนุมัติ');
    expect(component.getStatusLabel('rejected')).toBe('ปฏิเสธ');
  });

  it('should format rating correctly', () => {
    expect(component.formatRating(4.25)).toBe('4.3');
    expect(component.formatRating(5.0)).toBe('5.0');
  });

  it('should format date correctly', () => {
    const dateString = '2024-01-15T10:30:00Z';
    const result = component.formatDate(dateString);
    
    expect(result).toContain('2024');
  });

  it('should calculate rating percentage correctly', () => {
    component.ratingDistribution = mockRatingDistribution;
    component.statistics = mockStatistics;
    
    // 5 stars: 80 out of 150 total = 53.33%
    expect(component.getRatingPercentage(5)).toBeCloseTo(53.33, 1);
    
    // 1 star: 3 out of 150 total = 2%
    expect(component.getRatingPercentage(1)).toBeCloseTo(2, 1);
  });

  it('should handle review service errors', () => {
    mockReviewService.getReviews.and.returnValue(
      throwError(() => new Error('Service error'))
    );

    component.loadReviews();
    
    expect(component.loading).toBe(false);
    expect(mockNotificationService.showError).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการโหลดรีวิว');
  });

  it('should handle pagination correctly', () => {
    const pageEvent = {
      pageIndex: 1,
      pageSize: 50,
      length: 100
    };

    component.onPageChange(pageEvent);
    
    expect(component.currentPage).toBe(2);
    expect(component.pageSize).toBe(50);
    expect(mockReviewService.getReviews).toHaveBeenCalledWith(
      jasmine.objectContaining({
        page: 2,
        limit: 50
      })
    );
  });

  it('should debounce search input', (done) => {
    component.searchQuery = 'อร่อย';
    component.onSearchChange();
    
    // Should not call immediately
    expect(mockReviewService.getReviews).toHaveBeenCalledTimes(1); // from ngOnInit
    
    // Should call after debounce delay
    setTimeout(() => {
      expect(mockReviewService.getReviews).toHaveBeenCalledTimes(2);
      done();
    }, 600);
  });

  it('should handle multiple filter changes', () => {
    component.ratingFilter = '5';
    component.statusFilter = 'approved';
    component.onFilterChange();
    
    expect(mockReviewService.getReviews).toHaveBeenCalledWith(
      jasmine.objectContaining({
        rating: '5',
        status: 'approved',
        page: 1
      })
    );
  });

  it('should handle approve review error', () => {
    mockReviewService.approveReview.and.returnValue(
      throwError(() => new Error('Approve failed'))
    );

    component.approveReview(mockReview);
    
    expect(mockNotificationService.showError).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการอนุมัติรีวิว');
  });

  it('should handle mark as helpful error', () => {
    mockReviewService.markAsHelpful.and.returnValue(
      throwError(() => new Error('Mark helpful failed'))
    );

    component.markAsHelpful(mockReview);
    
    expect(mockNotificationService.showError).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการทำเครื่องหมาย');
  });

  it('should view image in modal or new tab', () => {
    spyOn(window, 'open');
    
    component.viewImage('image1.jpg');
    
    expect(window.open).toHaveBeenCalledWith('image1.jpg', '_blank');
  });

  it('should cleanup subscriptions on destroy', () => {
    spyOn(component['destroy$'], 'next');
    spyOn(component['destroy$'], 'complete');

    component.ngOnDestroy();
    
    expect(component['destroy$'].next).toHaveBeenCalled();
    expect(component['destroy$'].complete).toHaveBeenCalled();
  });

  it('should handle empty rating distribution', () => {
    component.ratingDistribution = {};
    component.statistics = { total_reviews: 0 } as any;
    
    expect(component.getRatingPercentage(5)).toBe(0);
  });

  it('should handle edit review action', () => {
    spyOn(component, 'openEditReviewDialog');
    
    component.editReview(mockReview);
    
    expect(component.openEditReviewDialog).toHaveBeenCalledWith(mockReview);
  });
});
