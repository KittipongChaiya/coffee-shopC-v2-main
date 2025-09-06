import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { of, throwError, BehaviorSubject } from 'rxjs';
import { ToastrService } from 'ngx-toastr';

import { PromotionFormComponent } from './promotion-form.component';
import { PromotionService, Promotion } from '../../../core/services/promotion.service';
import { AuthService } from '../../../core/services/auth.service';

describe('PromotionFormComponent', () => {
  let component: PromotionFormComponent;
  let fixture: ComponentFixture<PromotionFormComponent>;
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

  beforeEach(async () => {
    const promotionServiceSpy = jasmine.createSpyObj('PromotionService', [
      'createPromotion',
      'updatePromotion',
      'getPromotionById',
      'generatePromotionCode',
      'validatePromotionCode',
      'getDiscountTypeLabel',
      'getMembershipLevelLabel'
    ]);

    const authServiceSpy = jasmine.createSpyObj('AuthService', [], {
      currentUser$: new BehaviorSubject({ id: 'admin123', role: 'admin' })
    });

    const toastrServiceSpy = jasmine.createSpyObj('ToastrService', ['success', 'error', 'info']);
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    mockActivatedRoute = {
      snapshot: {
        paramMap: {
          get: jasmine.createSpy('get').and.returnValue(null)
        }
      }
    };

    await TestBed.configureTestingModule({
      imports: [CommonModule, ReactiveFormsModule, PromotionFormComponent],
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

    fixture = TestBed.createComponent(PromotionFormComponent);
    component = fixture.componentInstance;
  });

  describe('Component Initialization', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize form with default values for create mode', () => {
      component.ngOnInit();

      expect(component.isEditMode).toBe(false);
      expect(component.promotionForm.get('name')?.value).toBe('');
      expect(component.promotionForm.get('discount_type')?.value).toBe('percentage');
      expect(component.promotionForm.get('status')?.value).toBe('active');
    });

    it('should load promotion data for edit mode', () => {
      mockActivatedRoute.snapshot.paramMap.get.and.returnValue('promo123');
      mockPromotionService.getPromotionById.and.returnValue(of({ success: true, data: mockPromotion }));

      component.ngOnInit();

      expect(component.isEditMode).toBe(true);
      expect(component.promotionId).toBe('promo123');
      expect(mockPromotionService.getPromotionById).toHaveBeenCalledWith('promo123');
    });

    it('should check admin access on init', () => {
      component.ngOnInit();
      expect(component.isAdmin).toBe(true);
    });

    it('should redirect non-admin users', () => {
      (mockAuthService.currentUser$ as BehaviorSubject<any>).next({ id: 'user123', role: 'customer' });

      component.ngOnInit();

      expect(mockToastrService.error).toHaveBeenCalledWith('คุณไม่มีสิทธิ์ในการเข้าถึงหน้านี้');
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/promotions']);
    });
  });

  describe('Form Initialization and Population', () => {
    it('should populate form when promotion is loaded', () => {
      mockActivatedRoute.snapshot.paramMap.get.and.returnValue('promo123');
      mockPromotionService.getPromotionById.and.returnValue(of({ success: true, data: mockPromotion }));

      component.ngOnInit();

      expect(component.promotionForm.get('name')?.value).toBe(mockPromotion.name);
      expect(component.promotionForm.get('code')?.value).toBe(mockPromotion.code);
      expect(component.promotionForm.get('discount_type')?.value).toBe(mockPromotion.discount_type);
      expect(component.promotionForm.get('discount_value')?.value).toBe(mockPromotion.discount_value);
    });

    it('should handle promotion not found in edit mode', () => {
      mockActivatedRoute.snapshot.paramMap.get.and.returnValue('promo123');
      mockPromotionService.getPromotionById.and.returnValue(of({ success: false, message: 'Not found' }));

      component.ngOnInit();

      expect(mockToastrService.error).toHaveBeenCalledWith('ไม่พบโปรโมชั่นที่ต้องการแก้ไข');
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/admin/promotions']);
    });

    it('should handle promotion loading error', () => {
      mockActivatedRoute.snapshot.paramMap.get.and.returnValue('promo123');
      mockPromotionService.getPromotionById.and.returnValue(throwError({ status: 500 }));

      component.ngOnInit();

      expect(mockToastrService.error).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการโหลดข้อมูลโปรโมชั่น');
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/admin/promotions']);
    });
  });

  describe('Form Validation', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should validate required fields', () => {
      const form = component.promotionForm;
      
      expect(form.get('name')?.invalid).toBe(true);
      expect(form.get('description')?.invalid).toBe(true);
      expect(form.get('code')?.invalid).toBe(true);
      expect(form.get('discount_value')?.invalid).toBe(true);
    });

    it('should validate discount value for percentage type', () => {
      component.promotionForm.patchValue({
        discount_type: 'percentage',
        discount_value: 150
      });

      expect(component.promotionForm.get('discount_value')?.invalid).toBe(true);
    });

    it('should validate discount value for fixed amount type', () => {
      component.promotionForm.patchValue({
        discount_type: 'fixed_amount',
        discount_value: -10
      });

      expect(component.promotionForm.get('discount_value')?.invalid).toBe(true);
    });

    it('should validate date range', () => {
      const today = new Date();
      const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);

      component.promotionForm.patchValue({
        start_date: today.toISOString().split('T')[0],
        end_date: yesterday.toISOString().split('T')[0]
      });

      expect(component.promotionForm.errors?.['dateRange']).toBe(true);
    });

    it('should validate promotion code format', () => {
      component.promotionForm.patchValue({
        code: 'invalid code!'
      });

      expect(component.promotionForm.get('code')?.invalid).toBe(true);
    });

    it('should accept valid form data', () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const nextMonth = new Date();
      nextMonth.setMonth(nextMonth.getMonth() + 1);

      component.promotionForm.patchValue({
        name: 'Test Promotion',
        description: 'Test description',
        code: 'TEST10',
        discount_type: 'percentage',
        discount_value: 10,
        min_order_amount: 100,
        start_date: tomorrow.toISOString().split('T')[0],
        end_date: nextMonth.toISOString().split('T')[0]
      });

      expect(component.promotionForm.valid).toBe(true);
    });
  });

  describe('Dynamic Form Fields', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should show max discount amount for percentage type', () => {
      component.promotionForm.patchValue({ discount_type: 'percentage' });
      component.onDiscountTypeChange();

      expect(component.showMaxDiscountAmount).toBe(true);
    });

    it('should hide max discount amount for fixed amount type', () => {
      component.promotionForm.patchValue({ discount_type: 'fixed_amount' });
      component.onDiscountTypeChange();

      expect(component.showMaxDiscountAmount).toBe(false);
    });

    it('should show points required for points type', () => {
      component.promotionForm.patchValue({ discount_type: 'points' });
      component.onDiscountTypeChange();

      expect(component.showPointsRequired).toBe(true);
    });

    it('should hide points required for other types', () => {
      component.promotionForm.patchValue({ discount_type: 'percentage' });
      component.onDiscountTypeChange();

      expect(component.showPointsRequired).toBe(false);
    });

    it('should show buy X get Y fields for buy_x_get_y type', () => {
      component.promotionForm.patchValue({ discount_type: 'buy_x_get_y' });
      component.onDiscountTypeChange();

      expect(component.showBuyXGetY).toBe(true);
    });

    it('should hide buy X get Y fields for other types', () => {
      component.promotionForm.patchValue({ discount_type: 'percentage' });
      component.onDiscountTypeChange();

      expect(component.showBuyXGetY).toBe(false);
    });
  });

  describe('Code Generation', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should generate promotion code successfully', () => {
      mockPromotionService.generatePromotionCode.and.returnValue(of({ success: true, code: 'GENERATED123' }));

      component.onGenerateCode();

      expect(mockPromotionService.generatePromotionCode).toHaveBeenCalled();
      expect(component.promotionForm.get('code')?.value).toBe('GENERATED123');
      expect(mockToastrService.success).toHaveBeenCalledWith('สร้างรหัสโปรโมชั่นเรียบร้อยแล้ว');
    });

    it('should handle code generation error', () => {
      mockPromotionService.generatePromotionCode.and.returnValue(throwError({ status: 500 }));

      component.onGenerateCode();

      expect(mockToastrService.error).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการสร้างรหัสโปรโมชั่น');
    });

    it('should validate code uniqueness', () => {
      mockPromotionService.validatePromotionCode.and.returnValue(of({ success: true, available: false }));

      component.promotionForm.patchValue({ code: 'EXISTING123' });
      component.onCodeChange();

      expect(mockPromotionService.validatePromotionCode).toHaveBeenCalledWith('EXISTING123');
      expect(component.codeExists).toBe(true);
    });

    it('should confirm code availability', () => {
      mockPromotionService.validatePromotionCode.and.returnValue(of({ success: true, available: true }));

      component.promotionForm.patchValue({ code: 'NEWCODE123' });
      component.onCodeChange();

      expect(component.codeExists).toBe(false);
    });
  });

  describe('Form Submission', () => {
    beforeEach(() => {
      component.ngOnInit();
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const nextMonth = new Date();
      nextMonth.setMonth(nextMonth.getMonth() + 1);

      component.promotionForm.patchValue({
        name: 'Test Promotion',
        description: 'Test description',
        code: 'TEST10',
        discount_type: 'percentage',
        discount_value: 10,
        min_order_amount: 100,
        start_date: tomorrow.toISOString().split('T')[0],
        end_date: nextMonth.toISOString().split('T')[0]
      });
    });

    it('should create promotion successfully', () => {
      const createdPromotion = { ...mockPromotion, id: 'new123' };
      mockPromotionService.createPromotion.and.returnValue(of({ success: true, data: createdPromotion }));

      component.onSubmit();

      expect(mockPromotionService.createPromotion).toHaveBeenCalled();
      expect(mockToastrService.success).toHaveBeenCalledWith('สร้างโปรโมชั่นเรียบร้อยแล้ว');
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/admin/promotions']);
    });

    it('should update promotion successfully', () => {
      component.isEditMode = true;
      component.promotionId = 'promo123';
      const updatedPromotion = { ...mockPromotion, name: 'Updated Name' };
      mockPromotionService.updatePromotion.and.returnValue(of({ success: true, data: updatedPromotion }));

      component.onSubmit();

      expect(mockPromotionService.updatePromotion).toHaveBeenCalledWith('promo123', jasmine.any(Object));
      expect(mockToastrService.success).toHaveBeenCalledWith('อัปเดตโปรโมชั่นเรียบร้อยแล้ว');
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/admin/promotions']);
    });

    it('should handle create promotion error', () => {
      mockPromotionService.createPromotion.and.returnValue(throwError({ status: 400, error: { message: 'Validation error' } }));

      component.onSubmit();

      expect(mockToastrService.error).toHaveBeenCalledWith('เกิดข้อผิดพลาด: Validation error');
    });

    it('should handle update promotion error', () => {
      component.isEditMode = true;
      component.promotionId = 'promo123';
      mockPromotionService.updatePromotion.and.returnValue(throwError({ status: 500 }));

      component.onSubmit();

      expect(mockToastrService.error).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการอัปเดตโปรโมชั่น');
    });

    it('should not submit invalid form', () => {
      component.promotionForm.patchValue({
        name: '',
        description: '',
        code: ''
      });

      component.onSubmit();

      expect(mockPromotionService.createPromotion).not.toHaveBeenCalled();
      expect(mockToastrService.error).toHaveBeenCalledWith('กรุณากรอกข้อมูลให้ครบถ้วนและถูกต้อง');
    });

    it('should not submit if code exists', () => {
      component.codeExists = true;

      component.onSubmit();

      expect(mockPromotionService.createPromotion).not.toHaveBeenCalled();
      expect(mockToastrService.error).toHaveBeenCalledWith('รหัสโปรโมชั่นนี้มีอยู่แล้ว กรุณาใช้รหัสอื่น');
    });
  });

  describe('Navigation', () => {
    it('should navigate back to promotions list', () => {
      component.onCancel();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/admin/promotions']);
    });

    it('should confirm navigation if form is dirty', () => {
      component.promotionForm.markAsDirty();
      spyOn(window, 'confirm').and.returnValue(true);

      component.onCancel();

      expect(window.confirm).toHaveBeenCalledWith('คุณมีการเปลี่ยนแปลงที่ยังไม่ได้บันทึก ต้องการออกจากหน้านี้หรือไม่?');
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/admin/promotions']);
    });

    it('should not navigate if user cancels confirmation', () => {
      component.promotionForm.markAsDirty();
      spyOn(window, 'confirm').and.returnValue(false);

      component.onCancel();

      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });
  });

  describe('Utility Methods', () => {
    beforeEach(() => {
      mockPromotionService.getDiscountTypeLabel.and.returnValue('เปอร์เซ็นต์');
      mockPromotionService.getMembershipLevelLabel.and.returnValue('บรอนซ์');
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

    it('should format date for input', () => {
      const result = component.formatDateForInput('2024-01-01T00:00:00Z');
      expect(result).toBe('2024-01-01');
    });

    it('should format time for input', () => {
      const result = component.formatTimeForInput('2024-01-01T14:30:00Z');
      expect(result).toBe('14:30');
    });

    it('should check if form has unsaved changes', () => {
      component.promotionForm.markAsDirty();
      expect(component.hasUnsavedChanges()).toBe(true);

      component.promotionForm.markAsPristine();
      expect(component.hasUnsavedChanges()).toBe(false);
    });
  });

  describe('Form Field Helpers', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should check if field is invalid and touched', () => {
      const nameControl = component.promotionForm.get('name');
      nameControl?.markAsTouched();
      nameControl?.setValue('');

      expect(component.isFieldInvalid('name')).toBe(true);
    });

    it('should get field error message', () => {
      const nameControl = component.promotionForm.get('name');
      nameControl?.markAsTouched();
      nameControl?.setValue('');

      const errorMessage = component.getFieldError('name');
      expect(errorMessage).toContain('กรุณากรอก');
    });

    it('should get discount value error for percentage type', () => {
      component.promotionForm.patchValue({
        discount_type: 'percentage',
        discount_value: 150
      });
      component.promotionForm.get('discount_value')?.markAsTouched();

      const errorMessage = component.getFieldError('discount_value');
      expect(errorMessage).toContain('เปอร์เซ็นต์');
    });

    it('should get discount value error for fixed amount type', () => {
      component.promotionForm.patchValue({
        discount_type: 'fixed_amount',
        discount_value: -10
      });
      component.promotionForm.get('discount_value')?.markAsTouched();

      const errorMessage = component.getFieldError('discount_value');
      expect(errorMessage).toContain('จำนวนเงิน');
    });
  });

  describe('Loading States', () => {
    it('should show loading state during form submission', () => {
      component.isSaving = true;
      fixture.detectChanges();

      const submitButton = fixture.nativeElement.querySelector('.submit-btn');
      expect(submitButton?.disabled).toBe(true);
    });

    it('should show loading state during promotion loading', () => {
      component.isLoading = true;
      fixture.detectChanges();

      const loadingElement = fixture.nativeElement.querySelector('.loading-container');
      expect(loadingElement).toBeTruthy();
    });

    it('should show code checking state', () => {
      component.isCheckingCode = true;
      fixture.detectChanges();

      const codeInput = fixture.nativeElement.querySelector('input[formControlName="code"]');
      expect(codeInput?.disabled).toBe(true);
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

  describe('Form Reset', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should reset form to default values', () => {
      component.promotionForm.patchValue({
        name: 'Test',
        description: 'Test desc',
        code: 'TEST123'
      });

      component.onResetForm();

      expect(component.promotionForm.get('name')?.value).toBe('');
      expect(component.promotionForm.get('description')?.value).toBe('');
      expect(component.promotionForm.get('code')?.value).toBe('');
    });

    it('should reset form to original values in edit mode', () => {
      component.isEditMode = true;
      component.originalPromotion = mockPromotion;

      component.onResetForm();

      expect(component.promotionForm.get('name')?.value).toBe(mockPromotion.name);
      expect(component.promotionForm.get('code')?.value).toBe(mockPromotion.code);
    });
  });

  describe('Preview Mode', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should toggle preview mode', () => {
      component.onTogglePreview();
      expect(component.showPreview).toBe(true);

      component.onTogglePreview();
      expect(component.showPreview).toBe(false);
    });

    it('should get preview data', () => {
      component.promotionForm.patchValue({
        name: 'Test Promotion',
        description: 'Test description',
        discount_type: 'percentage',
        discount_value: 10
      });

      const previewData = component.getPreviewData();
      expect(previewData.name).toBe('Test Promotion');
      expect(previewData.description).toBe('Test description');
      expect(previewData.discount_type).toBe('percentage');
      expect(previewData.discount_value).toBe(10);
    });
  });
});
