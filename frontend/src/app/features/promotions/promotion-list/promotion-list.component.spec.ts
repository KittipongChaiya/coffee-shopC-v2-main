import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { of, throwError, BehaviorSubject } from 'rxjs';
import { ToastrService } from 'ngx-toastr';

import { PromotionListComponent } from './promotion-list.component';
import { PromotionService, Promotion } from '../../../core/services/promotion.service';
import { AuthService } from '../../../core/services/auth.service';

describe('PromotionListComponent', () => {
  let component: PromotionListComponent;
  let fixture: ComponentFixture<PromotionListComponent>;
  let mockPromotionService: jasmine.SpyObj<PromotionService>;
  let mockAuthService: jasmine.SpyObj<AuthService>;
  let mockToastrService: jasmine.SpyObj<ToastrService>;
  let mockRouter: jasmine.SpyObj<Router>;

  const mockPromotions: Promotion[] = [
    {
      id: 'promo1',
      name: 'Test Promotion 1',
      description: 'Test description 1',
      code: 'TEST10',
      discount_type: 'percentage',
      discount_value: 10,
      min_order_amount: 100,
      max_discount_amount: 50,
      points_required: 0,
      start_date: '2024-01-01T00:00:00Z',
      end_date: '2024-12-31T23:59:59Z',
      usage_limit: 100,
      current_usage: 25,
      usage_limit_per_customer: 1,
      minimum_membership_level: 'bronze',
      is_birthday_special: false,
      is_first_order_special: false,
      status: 'active',
      applicable_categories: [],
      applicable_products: [],
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z'
    },
    {
      id: 'promo2',
      name: 'Test Promotion 2',
      description: 'Test description 2',
      code: 'SAVE20',
      discount_type: 'fixed_amount',
      discount_value: 50,
      min_order_amount: 200,
      max_discount_amount: null,
      points_required: 0,
      start_date: '2024-01-01T00:00:00Z',
      end_date: '2024-12-31T23:59:59Z',
      usage_limit: null,
      current_usage: 0,
      usage_limit_per_customer: 2,
      minimum_membership_level: 'silver',
      is_birthday_special: false,
      is_first_order_special: true,
      status: 'inactive',
      applicable_categories: [],
      applicable_products: [],
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z'
    }
  ];

  const mockPromotionsResponse = {
    promotions: mockPromotions,
    pagination: {
      page: 1,
      limit: 10,
      total: 2,
      totalPages: 1
    }
  };

  beforeEach(async () => {
    const promotionServiceSpy = jasmine.createSpyObj('PromotionService', [
      'getPromotions',
      'deletePromotion',
      'togglePromotionStatus',
      'bulkUpdateStatus',
      'getStatusLabel',
      'getStatusColor',
      'getDiscountTypeLabel',
      'getMembershipLevelLabel',
      'formatDiscountValue',
      'isPromotionActive',
      'isPromotionExpiringSoon',
      'getUsagePercentage'
    ], {
      promotions$: new BehaviorSubject<Promotion[]>(mockPromotions)
    });

    const authServiceSpy = jasmine.createSpyObj('AuthService', [], {
      currentUser$: new BehaviorSubject({ id: 'user123', role: 'admin' })
    });

    const toastrServiceSpy = jasmine.createSpyObj('ToastrService', ['success', 'error', 'info']);
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    await TestBed.configureTestingModule({
      imports: [CommonModule, ReactiveFormsModule, PromotionListComponent],
      providers: [
        { provide: PromotionService, useValue: promotionServiceSpy },
        { provide: AuthService, useValue: authServiceSpy },
        { provide: ToastrService, useValue: toastrServiceSpy },
        { provide: Router, useValue: routerSpy }
      ]
    }).compileComponents();

    mockPromotionService = TestBed.inject(PromotionService) as jasmine.SpyObj<PromotionService>;
    mockAuthService = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;
    mockToastrService = TestBed.inject(ToastrService) as jasmine.SpyObj<ToastrService>;
    mockRouter = TestBed.inject(Router) as jasmine.SpyObj<Router>;

    fixture = TestBed.createComponent(PromotionListComponent);
    component = fixture.componentInstance;
  });

  describe('Component Initialization', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize filter form with default values', () => {
      expect(component.filterForm).toBeDefined();
      expect(component.filterForm.get('search')?.value).toBe('');
      expect(component.filterForm.get('status')?.value).toBe('');
      expect(component.filterForm.get('discount_type')?.value).toBe('');
    });

    it('should load promotions on init', () => {
      mockPromotionService.getPromotions.and.returnValue(of({ success: true, data: mockPromotionsResponse }));

      component.ngOnInit();

      expect(mockPromotionService.getPromotions).toHaveBeenCalled();
      expect(component.promotions).toEqual(mockPromotions);
      expect(component.pagination).toEqual(mockPromotionsResponse.pagination);
    });

    it('should check user role on init', () => {
      component.ngOnInit();
      expect(component.isAdmin).toBe(true);
    });
  });

  describe('Promotion Loading', () => {
    beforeEach(() => {
      mockPromotionService.getPromotions.and.returnValue(of({ success: true, data: mockPromotionsResponse }));
    });

    it('should load promotions with filters', () => {
      component.filterForm.patchValue({
        search: 'test',
        status: 'active',
        discount_type: 'percentage'
      });

      component.loadPromotions();

      expect(mockPromotionService.getPromotions).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: 'test',
        status: 'active',
        discount_type: 'percentage',
        membership_level: '',
        active_only: false
      });
    });

    it('should handle promotion loading error', () => {
      mockPromotionService.getPromotions.and.returnValue(throwError({ status: 500 }));

      component.loadPromotions();

      expect(mockToastrService.error).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการโหลดโปรโมชั่น');
    });

    it('should reset to first page when filters change', () => {
      component.currentPage = 3;
      component.onFiltersChange();

      expect(component.currentPage).toBe(1);
      expect(mockPromotionService.getPromotions).toHaveBeenCalled();
    });
  });

  describe('Pagination', () => {
    beforeEach(() => {
      mockPromotionService.getPromotions.and.returnValue(of({ success: true, data: mockPromotionsResponse }));
    });

    it('should change page', () => {
      component.onPageChange(2);

      expect(component.currentPage).toBe(2);
      expect(mockPromotionService.getPromotions).toHaveBeenCalled();
    });

    it('should change page size', () => {
      component.onPageSizeChange(20);

      expect(component.pageSize).toBe(20);
      expect(component.currentPage).toBe(1);
      expect(mockPromotionService.getPromotions).toHaveBeenCalled();
    });
  });

  describe('View Mode', () => {
    it('should switch to grid view', () => {
      component.onViewModeChange('grid');
      expect(component.viewMode).toBe('grid');
    });

    it('should switch to list view', () => {
      component.onViewModeChange('list');
      expect(component.viewMode).toBe('list');
    });
  });

  describe('Promotion Actions', () => {
    beforeEach(() => {
      component.isAdmin = true;
    });

    it('should navigate to promotion detail', () => {
      component.onViewPromotion('promo1');
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/promotions', 'promo1']);
    });

    it('should navigate to edit promotion', () => {
      component.onEditPromotion('promo1');
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/admin/promotions/edit', 'promo1']);
    });

    it('should delete promotion successfully', () => {
      spyOn(window, 'confirm').and.returnValue(true);
      mockPromotionService.deletePromotion.and.returnValue(of({ success: true }));
      mockPromotionService.getPromotions.and.returnValue(of({ success: true, data: mockPromotionsResponse }));

      component.onDeletePromotion(mockPromotions[0]);

      expect(mockPromotionService.deletePromotion).toHaveBeenCalledWith('promo1');
      expect(mockToastrService.success).toHaveBeenCalledWith('ลบโปรโมชั่นเรียบร้อยแล้ว');
    });

    it('should cancel delete when user declines', () => {
      spyOn(window, 'confirm').and.returnValue(false);

      component.onDeletePromotion(mockPromotions[0]);

      expect(mockPromotionService.deletePromotion).not.toHaveBeenCalled();
    });

    it('should handle delete error', () => {
      spyOn(window, 'confirm').and.returnValue(true);
      mockPromotionService.deletePromotion.and.returnValue(throwError({ status: 500 }));

      component.onDeletePromotion(mockPromotions[0]);

      expect(mockToastrService.error).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการลบโปรโมชั่น');
    });

    it('should toggle promotion status successfully', () => {
      const updatedPromotion = { ...mockPromotions[0], status: 'inactive' as const };
      mockPromotionService.togglePromotionStatus.and.returnValue(of({ success: true, data: updatedPromotion }));
      mockPromotionService.getPromotions.and.returnValue(of({ success: true, data: mockPromotionsResponse }));

      component.onToggleStatus(mockPromotions[0]);

      expect(mockPromotionService.togglePromotionStatus).toHaveBeenCalledWith('promo1');
      expect(mockToastrService.success).toHaveBeenCalledWith('เปลี่ยนสถานะโปรโมชั่นเรียบร้อยแล้ว');
    });

    it('should handle toggle status error', () => {
      mockPromotionService.togglePromotionStatus.and.returnValue(throwError({ status: 500 }));

      component.onToggleStatus(mockPromotions[0]);

      expect(mockToastrService.error).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการเปลี่ยนสถานะโปรโมชั่น');
    });
  });

  describe('Bulk Actions', () => {
    beforeEach(() => {
      component.isAdmin = true;
      component.promotions = mockPromotions;
    });

    it('should select promotion for bulk action', () => {
      component.onPromotionSelect('promo1', true);
      expect(component.selectedPromotions).toContain('promo1');
    });

    it('should deselect promotion for bulk action', () => {
      component.selectedPromotions = ['promo1'];
      component.onPromotionSelect('promo1', false);
      expect(component.selectedPromotions).not.toContain('promo1');
    });

    it('should select all promotions', () => {
      component.onSelectAll(true);
      expect(component.selectedPromotions).toEqual(['promo1', 'promo2']);
    });

    it('should deselect all promotions', () => {
      component.selectedPromotions = ['promo1', 'promo2'];
      component.onSelectAll(false);
      expect(component.selectedPromotions).toEqual([]);
    });

    it('should perform bulk activate', () => {
      component.selectedPromotions = ['promo1', 'promo2'];
      mockPromotionService.bulkUpdateStatus.and.returnValue(of({
        success: true,
        data: { updated_count: 2, updated_promotions: ['promo1', 'promo2'] }
      }));
      mockPromotionService.getPromotions.and.returnValue(of({ success: true, data: mockPromotionsResponse }));

      component.onBulkActivate();

      expect(mockPromotionService.bulkUpdateStatus).toHaveBeenCalledWith({
        promotion_ids: ['promo1', 'promo2'],
        status: 'active'
      });
      expect(mockToastrService.success).toHaveBeenCalledWith('เปิดใช้งานโปรโมชั่น 2 รายการเรียบร้อยแล้ว');
    });

    it('should perform bulk deactivate', () => {
      component.selectedPromotions = ['promo1', 'promo2'];
      mockPromotionService.bulkUpdateStatus.and.returnValue(of({
        success: true,
        data: { updated_count: 2, updated_promotions: ['promo1', 'promo2'] }
      }));
      mockPromotionService.getPromotions.and.returnValue(of({ success: true, data: mockPromotionsResponse }));

      component.onBulkDeactivate();

      expect(mockPromotionService.bulkUpdateStatus).toHaveBeenCalledWith({
        promotion_ids: ['promo1', 'promo2'],
        status: 'inactive'
      });
      expect(mockToastrService.success).toHaveBeenCalledWith('ปิดใช้งานโปรโมชั่น 2 รายการเรียบร้อยแล้ว');
    });

    it('should handle bulk action with no selections', () => {
      component.selectedPromotions = [];
      component.onBulkActivate();

      expect(mockPromotionService.bulkUpdateStatus).not.toHaveBeenCalled();
      expect(mockToastrService.error).toHaveBeenCalledWith('กรุณาเลือกโปรโมชั่นอย่างน้อย 1 รายการ');
    });

    it('should handle bulk action error', () => {
      component.selectedPromotions = ['promo1'];
      mockPromotionService.bulkUpdateStatus.and.returnValue(throwError({ status: 500 }));

      component.onBulkActivate();

      expect(mockToastrService.error).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการอัปเดตโปรโมชั่น');
    });
  });

  describe('Utility Methods', () => {
    beforeEach(() => {
      mockPromotionService.getStatusLabel.and.returnValue('เปิดใช้งาน');
      mockPromotionService.getStatusColor.and.returnValue('#28a745');
      mockPromotionService.getDiscountTypeLabel.and.returnValue('เปอร์เซ็นต์');
      mockPromotionService.getMembershipLevelLabel.and.returnValue('บรอนซ์');
      mockPromotionService.formatDiscountValue.and.returnValue('10%');
      mockPromotionService.isPromotionActive.and.returnValue(true);
      mockPromotionService.isPromotionExpiringSoon.and.returnValue(false);
      mockPromotionService.getUsagePercentage.and.returnValue(25);
    });

    it('should get status label', () => {
      const result = component.getStatusLabel('active');
      expect(mockPromotionService.getStatusLabel).toHaveBeenCalledWith('active');
      expect(result).toBe('เปิดใช้งาน');
    });

    it('should get status color', () => {
      const result = component.getStatusColor('active');
      expect(mockPromotionService.getStatusColor).toHaveBeenCalledWith('active');
      expect(result).toBe('#28a745');
    });

    it('should get discount type label', () => {
      const result = component.getDiscountTypeLabel('percentage');
      expect(mockPromotionService.getDiscountTypeLabel).toHaveBeenCalledWith('percentage');
      expect(result).toBe('เปอร์เซ็นต์');
    });

    it('should get membership level label', () => {
      const result = component.getMembershipLevelLabel('bronze');
      expect(mockPromotionService.getMembershipLevelLabel).toHaveBeenCalledWith('bronze');
      expect(result).toBe('บรอนซ์');
    });

    it('should format discount value', () => {
      const result = component.formatDiscountValue(mockPromotions[0]);
      expect(mockPromotionService.formatDiscountValue).toHaveBeenCalledWith(mockPromotions[0]);
      expect(result).toBe('10%');
    });

    it('should check if promotion is active', () => {
      const result = component.isPromotionActive(mockPromotions[0]);
      expect(mockPromotionService.isPromotionActive).toHaveBeenCalledWith(mockPromotions[0]);
      expect(result).toBe(true);
    });

    it('should check if promotion is expiring soon', () => {
      const result = component.isPromotionExpiringSoon(mockPromotions[0]);
      expect(mockPromotionService.isPromotionExpiringSoon).toHaveBeenCalledWith(mockPromotions[0]);
      expect(result).toBe(false);
    });

    it('should get usage percentage', () => {
      const result = component.getUsagePercentage(mockPromotions[0]);
      expect(mockPromotionService.getUsagePercentage).toHaveBeenCalledWith(mockPromotions[0]);
      expect(result).toBe(25);
    });
  });

  describe('Permission Checks', () => {
    it('should show admin actions for admin users', () => {
      component.isAdmin = true;
      fixture.detectChanges();

      const adminActions = fixture.nativeElement.querySelector('.admin-actions');
      expect(adminActions).toBeTruthy();
    });

    it('should hide admin actions for non-admin users', () => {
      component.isAdmin = false;
      fixture.detectChanges();

      const adminActions = fixture.nativeElement.querySelector('.admin-actions');
      expect(adminActions).toBeFalsy();
    });

    it('should prevent non-admin actions', () => {
      component.isAdmin = false;

      component.onDeletePromotion(mockPromotions[0]);

      expect(mockPromotionService.deletePromotion).not.toHaveBeenCalled();
      expect(mockToastrService.error).toHaveBeenCalledWith('คุณไม่มีสิทธิ์ในการดำเนินการนี้');
    });
  });

  describe('Loading States', () => {
    it('should show loading state during data fetch', () => {
      component.isLoading = true;
      fixture.detectChanges();

      const loadingElement = fixture.nativeElement.querySelector('.loading-container');
      expect(loadingElement).toBeTruthy();
    });

    it('should hide loading state after data is loaded', () => {
      mockPromotionService.getPromotions.and.returnValue(of({ success: true, data: mockPromotionsResponse }));

      component.ngOnInit();
      fixture.detectChanges();

      expect(component.isLoading).toBe(false);
    });

    it('should show empty state when no promotions', () => {
      component.promotions = [];
      component.isLoading = false;
      fixture.detectChanges();

      const emptyState = fixture.nativeElement.querySelector('.empty-state');
      expect(emptyState).toBeTruthy();
    });
  });

  describe('Component Cleanup', () => {
    it('should unsubscribe on destroy', () => {
      spyOn(component['destroy$'], 'next');
      spyOn(component['destroy$'], 'complete');

      component.ngOnDestroy();

      expect(component['destroy$'].next).toHaveBeenCalled();
      expect(component['destroy$'].complete).toHaveBeenCalled();
    });
  });

  describe('Reactive State Updates', () => {
    it('should update promotions when service state changes', () => {
      const newPromotions = [mockPromotions[0]];
      
      (mockPromotionService.promotions$ as BehaviorSubject<Promotion[]>).next(newPromotions);

      expect(component.promotions).toEqual(newPromotions);
    });
  });

  describe('Search and Filter', () => {
    beforeEach(() => {
      mockPromotionService.getPromotions.and.returnValue(of({ success: true, data: mockPromotionsResponse }));
    });

    it('should clear all filters', () => {
      component.filterForm.patchValue({
        search: 'test',
        status: 'active',
        discount_type: 'percentage'
      });

      component.onClearFilters();

      expect(component.filterForm.get('search')?.value).toBe('');
      expect(component.filterForm.get('status')?.value).toBe('');
      expect(component.filterForm.get('discount_type')?.value).toBe('');
    });

    it('should toggle active only filter', () => {
      component.activeOnly = false;
      component.onToggleActiveOnly();

      expect(component.activeOnly).toBe(true);
      expect(mockPromotionService.getPromotions).toHaveBeenCalled();
    });
  });
});
