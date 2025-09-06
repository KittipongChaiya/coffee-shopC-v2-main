import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { of, throwError, BehaviorSubject } from 'rxjs';
import { ToastrService } from 'ngx-toastr';

import { PromotionDetailComponent } from './promotion-detail.component';
import { PromotionService, Promotion, PromotionStats } from '../../../core/services/promotion.service';
import { AuthService } from '../../../core/services/auth.service';

describe('PromotionDetailComponent', () => {
  let component: PromotionDetailComponent;
  let fixture: ComponentFixture<PromotionDetailComponent>;
  let mockPromotionService: jasmine.SpyObj<PromotionService>;
  let mockAuthService: jasmine.SpyObj<AuthService>;
  let mockToastrService: jasmine.SpyObj<ToastrService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockActivatedRoute: any;

  const mockPromotion: Promotion = {
    id: 'promo123',
    name: 'Test Promotion',
    description: 'Test promotion description',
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
  };

  const mockPromotionStats: PromotionStats = {
    promotion_id: 'promo123',
    statistics: {
      total_usage: 50,
      unique_customers: 30,
      total_discount_given: 2500,
      avg_discount_per_use: 50,
      first_used: '2024-01-01T00:00:00Z',
      last_used: '2024-01-15T12:00:00Z'
    }
  };

  beforeEach(async () => {
    const promotionServiceSpy = jasmine.createSpyObj('PromotionService', [
      'getPromotionById',
      'getPromotionStats',
      'updatePromotion',
      'deletePromotion',
      'getStatusLabel',
      'getStatusColor',
      'getDiscountTypeLabel',
      'getMembershipLevelLabel',
      'formatDiscountValue',
      'isPromotionActive',
      'isPromotionExpiringSoon',
      'getUsagePercentage'
    ]);

    const authServiceSpy = jasmine.createSpyObj('AuthService', [], {
      currentUser$: new BehaviorSubject({ id: 'admin123', role: 'admin' })
    });

    const toastrServiceSpy = jasmine.createSpyObj('ToastrService', ['success', 'error', 'info']);
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    mockActivatedRoute = {
      snapshot: {
        paramMap: {
          get: jasmine.createSpy('get').and.returnValue('promo123')
        }
      }
    };

    await TestBed.configureTestingModule({
      imports: [CommonModule, PromotionDetailComponent],
      providers: [
        { provide: PromotionService, useValue: promotionServiceSpy },
        { provide: AuthService, useValue: authServiceSpy },
        { provide: ToastrService, useValue: toastrServiceSpy },
        { provide: Router, useValue: routerSpy },
        { provide: ActivatedRoute, useValue: mockActivatedRoute }
      ]
    }).compileComponents();

    mockPromotionService = TestBed.inject(PromotionService) as jasmine.SpyObj<PromotionService>;
    mockAuthService = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;
    mockToastrService = TestBed.inject(ToastrService) as jasmine.SpyObj<ToastrService>;
    mockRouter = TestBed.inject(Router) as jasmine.SpyObj<Router>;

    fixture = TestBed.createComponent(PromotionDetailComponent);
    component = fixture.componentInstance;
  });

  describe('Component Initialization', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should load promotion detail on init', () => {
      mockPromotionService.getPromotionById.and.returnValue(of({ success: true, data: mockPromotion }));
      mockPromotionService.getPromotionStats.and.returnValue(of({ success: true, data: mockPromotionStats }));

      component.ngOnInit();

      expect(component.promotionId).toBe('promo123');
      expect(mockPromotionService.getPromotionById).toHaveBeenCalledWith('promo123');
      expect(component.promotion).toEqual(mockPromotion);
    });

    it('should check admin access on init', () => {
      mockPromotionService.getPromotionById.and.returnValue(of({ success: true, data: mockPromotion }));
      mockPromotionService.getPromotionStats.and.returnValue(of({ success: true, data: mockPromotionStats }));

      component.ngOnInit();

      expect(component.isAdmin).toBe(true);
    });

    it('should navigate to promotions list if no promotion ID', () => {
      mockActivatedRoute.snapshot.paramMap.get.and.returnValue(null);

      component.ngOnInit();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/promotions']);
    });
  });

  describe('Promotion Loading', () => {
    it('should load promotion successfully', () => {
      mockPromotionService.getPromotionById.and.returnValue(of({ success: true, data: mockPromotion }));
      mockPromotionService.getPromotionStats.and.returnValue(of({ success: true, data: mockPromotionStats }));

      component.ngOnInit();

      expect(component.promotion).toEqual(mockPromotion);
      expect(component.isLoading).toBe(false);
    });

    it('should load promotion stats for admin', () => {
      component.isAdmin = true;
      mockPromotionService.getPromotionById.and.returnValue(of({ success: true, data: mockPromotion }));
      mockPromotionService.getPromotionStats.and.returnValue(of({ success: true, data: mockPromotionStats }));

      component.ngOnInit();

      expect(mockPromotionService.getPromotionStats).toHaveBeenCalledWith('promo123');
      expect(component.promotionStats).toEqual(mockPromotionStats);
    });

    it('should not load promotion stats for non-admin', () => {
      (mockAuthService.currentUser$ as BehaviorSubject<any>).next({ id: 'user123', role: 'customer' });
      mockPromotionService.getPromotionById.and.returnValue(of({ success: true, data: mockPromotion }));

      component.ngOnInit();

      expect(mockPromotionService.getPromotionStats).not.toHaveBeenCalled();
    });

    it('should handle promotion not found', () => {
      mockPromotionService.getPromotionById.and.returnValue(of({ success: false, message: 'Not found' }));

      component.ngOnInit();

      expect(mockToastrService.error).toHaveBeenCalledWith('ไม่พบโปรโมชั่นที่ต้องการ');
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/promotions']);
    });

    it('should handle promotion loading error', () => {
      mockPromotionService.getPromotionById.and.returnValue(throwError({ status: 500 }));

      component.ngOnInit();

      expect(mockToastrService.error).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการโหลดโปรโมชั่น');
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/promotions']);
    });
  });

  describe('Admin Actions', () => {
    beforeEach(() => {
      component.isAdmin = true;
      component.promotion = mockPromotion;
    });

    it('should navigate to edit promotion', () => {
      component.onEditPromotion();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/admin/promotions/edit', 'promo123']);
    });

    it('should delete promotion successfully', () => {
      spyOn(window, 'confirm').and.returnValue(true);
      mockPromotionService.deletePromotion.and.returnValue(of({ success: true }));

      component.onDeletePromotion();

      expect(mockPromotionService.deletePromotion).toHaveBeenCalledWith('promo123');
      expect(mockToastrService.success).toHaveBeenCalledWith('ลบโปรโมชั่นเรียบร้อยแล้ว');
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/promotions']);
    });

    it('should cancel delete when user declines', () => {
      spyOn(window, 'confirm').and.returnValue(false);

      component.onDeletePromotion();

      expect(mockPromotionService.deletePromotion).not.toHaveBeenCalled();
    });

    it('should handle delete error', () => {
      spyOn(window, 'confirm').and.returnValue(true);
      mockPromotionService.deletePromotion.and.returnValue(throwError({ status: 500 }));

      component.onDeletePromotion();

      expect(mockToastrService.error).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการลบโปรโมชั่น');
    });

    it('should toggle promotion status successfully', () => {
      const updatedPromotion = { ...mockPromotion, status: 'inactive' as const };
      mockPromotionService.updatePromotion.and.returnValue(of({ success: true, data: updatedPromotion }));

      component.onToggleStatus();

      expect(mockPromotionService.updatePromotion).toHaveBeenCalledWith('promo123', { status: 'inactive' });
      expect(component.promotion).toEqual(updatedPromotion);
      expect(mockToastrService.success).toHaveBeenCalledWith('เปลี่ยนสถานะโปรโมชั่นเรียบร้อยแล้ว');
    });

    it('should handle toggle status error', () => {
      mockPromotionService.updatePromotion.and.returnValue(throwError({ status: 500 }));

      component.onToggleStatus();

      expect(mockToastrService.error).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการเปลี่ยนสถานะโปรโมชั่น');
    });

    it('should prevent non-admin from editing', () => {
      component.isAdmin = false;

      component.onEditPromotion();

      expect(mockToastrService.error).toHaveBeenCalledWith('คุณไม่มีสิทธิ์ในการแก้ไขโปรโมชั่น');
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('should prevent non-admin from deleting', () => {
      component.isAdmin = false;

      component.onDeletePromotion();

      expect(mockToastrService.error).toHaveBeenCalledWith('คุณไม่มีสิทธิ์ในการลบโปรโมชั่น');
      expect(mockPromotionService.deletePromotion).not.toHaveBeenCalled();
    });

    it('should prevent non-admin from toggling status', () => {
      component.isAdmin = false;

      component.onToggleStatus();

      expect(mockToastrService.error).toHaveBeenCalledWith('คุณไม่มีสิทธิ์ในการเปลี่ยนสถานะโปรโมชั่น');
      expect(mockPromotionService.updatePromotion).not.toHaveBeenCalled();
    });
  });

  describe('Navigation', () => {
    it('should navigate back to promotions list', () => {
      component.onBackToList();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/promotions']);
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
      const result = component.formatDiscountValue(mockPromotion);
      expect(mockPromotionService.formatDiscountValue).toHaveBeenCalledWith(mockPromotion);
      expect(result).toBe('10%');
    });

    it('should check if promotion is active', () => {
      const result = component.isPromotionActive(mockPromotion);
      expect(mockPromotionService.isPromotionActive).toHaveBeenCalledWith(mockPromotion);
      expect(result).toBe(true);
    });

    it('should check if promotion is expiring soon', () => {
      const result = component.isPromotionExpiringSoon(mockPromotion);
      expect(mockPromotionService.isPromotionExpiringSoon).toHaveBeenCalledWith(mockPromotion);
      expect(result).toBe(false);
    });

    it('should get usage percentage', () => {
      const result = component.getUsagePercentage(mockPromotion);
      expect(mockPromotionService.getUsagePercentage).toHaveBeenCalledWith(mockPromotion);
      expect(result).toBe(25);
    });

    it('should format date correctly', () => {
      const result = component.formatDate('2024-01-01T00:00:00Z');
      expect(result).toContain('2024');
    });

    it('should format date time correctly', () => {
      const result = component.formatDateTime('2024-01-01T12:30:00Z');
      expect(result).toContain('2024');
    });

    it('should format currency correctly', () => {
      const result = component.formatCurrency(1000);
      expect(result).toBe('฿1,000');
    });

    it('should calculate days until expiry', () => {
      component.promotion = {
        ...mockPromotion,
        end_date: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString() // 5 days from now
      };

      const result = component.getDaysUntilExpiry();
      expect(result).toBe(5);
    });

    it('should calculate days since start', () => {
      component.promotion = {
        ...mockPromotion,
        start_date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() // 3 days ago
      };

      const result = component.getDaysSinceStart();
      expect(result).toBe(3);
    });

    it('should calculate promotion duration', () => {
      const startDate = new Date('2024-01-01T00:00:00Z');
      const endDate = new Date('2024-01-31T23:59:59Z');
      
      component.promotion = {
        ...mockPromotion,
        start_date: startDate.toISOString(),
        end_date: endDate.toISOString()
      };

      const result = component.getPromotionDuration();
      expect(result).toBe(31);
    });

    it('should check if promotion can be used', () => {
      mockPromotionService.isPromotionActive.and.returnValue(true);
      mockPromotionService.isPromotionExpiringSoon.and.returnValue(false);

      const result = component.canUsePromotion();
      expect(result).toBe(true);
    });

    it('should return false if promotion cannot be used', () => {
      mockPromotionService.isPromotionActive.and.returnValue(false);

      const result = component.canUsePromotion();
      expect(result).toBe(false);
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
      mockPromotionService.getPromotionById.and.returnValue(of({ success: true, data: mockPromotion }));
      mockPromotionService.getPromotionStats.and.returnValue(of({ success: true, data: mockPromotionStats }));

      component.ngOnInit();
      fixture.detectChanges();

      expect(component.isLoading).toBe(false);
    });
  });

  describe('Admin UI Elements', () => {
    it('should show admin controls for admin users', () => {
      component.isAdmin = true;
      component.promotion = mockPromotion;
      fixture.detectChanges();

      const adminActions = fixture.nativeElement.querySelector('.header-actions');
      expect(adminActions).toBeTruthy();
    });

    it('should hide admin controls for non-admin users', () => {
      component.isAdmin = false;
      component.promotion = mockPromotion;
      fixture.detectChanges();

      const adminActions = fixture.nativeElement.querySelector('.header-actions');
      expect(adminActions).toBeFalsy();
    });

    it('should show statistics section for admin users', () => {
      component.isAdmin = true;
      component.promotion = mockPromotion;
      component.promotionStats = mockPromotionStats;
      fixture.detectChanges();

      const statsSection = fixture.nativeElement.querySelector('.stats-grid');
      expect(statsSection).toBeTruthy();
    });

    it('should hide statistics section for non-admin users', () => {
      component.isAdmin = false;
      component.promotion = mockPromotion;
      fixture.detectChanges();

      const statsSection = fixture.nativeElement.querySelector('.stats-grid');
      expect(statsSection).toBeFalsy();
    });
  });

  describe('Customer Actions', () => {
    it('should show action section for eligible customers', () => {
      component.isAdmin = false;
      component.promotion = mockPromotion;
      mockPromotionService.isPromotionActive.and.returnValue(true);
      mockPromotionService.isPromotionExpiringSoon.and.returnValue(false);
      fixture.detectChanges();

      const actionSection = fixture.nativeElement.querySelector('.action-section');
      expect(actionSection).toBeTruthy();
    });

    it('should hide action section for admin users', () => {
      component.isAdmin = true;
      component.promotion = mockPromotion;
      fixture.detectChanges();

      const actionSection = fixture.nativeElement.querySelector('.action-section');
      expect(actionSection).toBeFalsy();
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

  describe('Edge Cases', () => {
    it('should handle null promotion gracefully', () => {
      component.promotion = null;

      expect(() => component.getDaysUntilExpiry()).not.toThrow();
      expect(() => component.getDaysSinceStart()).not.toThrow();
      expect(() => component.getPromotionDuration()).not.toThrow();
      expect(() => component.canUsePromotion()).not.toThrow();
    });

    it('should handle promotion without stats', () => {
      component.isAdmin = true;
      mockPromotionService.getPromotionById.and.returnValue(of({ success: true, data: mockPromotion }));
      mockPromotionService.getPromotionStats.and.returnValue(throwError({ status: 404 }));

      component.ngOnInit();

      expect(component.promotion).toEqual(mockPromotion);
      expect(component.promotionStats).toBeNull();
    });
  });
});
