import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { PromotionService, Promotion, CreatePromotionRequest, UpdatePromotionRequest } from '../../../core/services/promotion.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastrService } from 'ngx-toastr';

@Component({
  selector: 'app-promotion-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './promotion-form.component.html',
  styleUrls: ['./promotion-form.component.scss']
})
export class PromotionFormComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  promotionForm: FormGroup;
  isLoading = false;
  isSubmitting = false;
  isEditMode = false;
  promotionId: string | null = null;
  promotion: Promotion | null = null;

  discountTypes = [
    { value: 'percentage', label: 'เปอร์เซ็นต์' },
    { value: 'fixed_amount', label: 'จำนวนเงินคงที่' },
    { value: 'free_shipping', label: 'ฟรีค่าจัดส่ง' },
    { value: 'buy_x_get_y', label: 'ซื้อ X ได้ Y' }
  ];

  membershipLevels = [
    { value: 'bronze', label: 'บรอนซ์' },
    { value: 'silver', label: 'เงิน' },
    { value: 'gold', label: 'ทอง' },
    { value: 'platinum', label: 'แพลทินัม' }
  ];

  statusOptions = [
    { value: 'active', label: 'เปิดใช้งาน' },
    { value: 'inactive', label: 'ปิดใช้งาน' },
    { value: 'scheduled', label: 'กำหนดเวลา' }
  ];

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private promotionService: PromotionService,
    private authService: AuthService,
    private toastr: ToastrService
  ) {
    this.promotionForm = this.createForm();
  }

  ngOnInit(): void {
    this.checkAdminAccess();
    this.initializeForm();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private checkAdminAccess(): void {
    this.authService.currentUser$.pipe(
      takeUntil(this.destroy$)
    ).subscribe(user => {
      if (!user || (user.role !== 'admin' && user.role !== 'manager')) {
        this.toastr.error('คุณไม่มีสิทธิ์เข้าถึงหน้านี้');
        this.router.navigate(['/promotions']);
      }
    });
  }

  private initializeForm(): void {
    this.promotionId = this.route.snapshot.paramMap.get('id');
    this.isEditMode = !!this.promotionId;

    if (this.isEditMode && this.promotionId) {
      this.loadPromotionForEdit();
    }

    this.promotionForm.get('discount_type')?.valueChanges.pipe(
      takeUntil(this.destroy$)
    ).subscribe(type => {
      this.onDiscountTypeChange(type);
    });
  }

  private createForm(): FormGroup {
    return this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(255)]],
      description: ['', Validators.maxLength(1000)],
      code: ['', [Validators.maxLength(50), Validators.pattern(/^[A-Z0-9_-]*$/)]],
      discount_type: ['percentage', Validators.required],
      discount_value: [0, [Validators.required, Validators.min(0)]],
      min_order_amount: [0, [Validators.min(0)]],
      max_discount_amount: [null, [Validators.min(0)]],
      points_required: [0, [Validators.min(0)]],
      start_date: ['', Validators.required],
      end_date: ['', Validators.required],
      usage_limit: [null, [Validators.min(1)]],
      usage_limit_per_customer: [1, [Validators.required, Validators.min(1)]],
      minimum_membership_level: ['bronze', Validators.required],
      is_birthday_special: [false],
      is_first_order_special: [false],
      status: ['active', Validators.required],
      applicable_categories: [[]],
      applicable_products: [[]]
    }, {
      validators: [this.dateRangeValidator, this.discountValueValidator]
    });
  }

  private loadPromotionForEdit(): void {
    if (!this.promotionId) return;

    this.isLoading = true;
    this.promotionService.getPromotionById(this.promotionId).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        if (response.success) {
          this.promotion = response.data;
          this.populateForm(this.promotion);
        } else {
          this.toastr.error('ไม่พบโปรโมชั่นที่ต้องการแก้ไข');
          this.router.navigate(['/admin/promotions']);
        }
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading promotion:', error);
        this.toastr.error('เกิดข้อผิดพลาดในการโหลดโปรโมชั่น');
        this.router.navigate(['/admin/promotions']);
        this.isLoading = false;
      }
    });
  }

  private populateForm(promotion: Promotion): void {
    const startDate = new Date(promotion.start_date).toISOString().slice(0, 16);
    const endDate = new Date(promotion.end_date).toISOString().slice(0, 16);

    this.promotionForm.patchValue({
      name: promotion.name,
      description: promotion.description || '',
      code: promotion.code || '',
      discount_type: promotion.discount_type,
      discount_value: promotion.discount_value,
      min_order_amount: promotion.min_order_amount || 0,
      max_discount_amount: promotion.max_discount_amount,
      points_required: promotion.points_required || 0,
      start_date: startDate,
      end_date: endDate,
      usage_limit: promotion.usage_limit,
      usage_limit_per_customer: promotion.usage_limit_per_customer,
      minimum_membership_level: promotion.minimum_membership_level,
      is_birthday_special: promotion.is_birthday_special,
      is_first_order_special: promotion.is_first_order_special,
      status: promotion.status,
      applicable_categories: promotion.applicable_categories || [],
      applicable_products: promotion.applicable_products || []
    });
  }

  private onDiscountTypeChange(type: string): void {
    const discountValueControl = this.promotionForm.get('discount_value');
    const maxDiscountControl = this.promotionForm.get('max_discount_amount');

    if (!discountValueControl || !maxDiscountControl) return;

    discountValueControl.clearValidators();
    maxDiscountControl.clearValidators();

    switch (type) {
      case 'percentage':
        discountValueControl.setValidators([Validators.required, Validators.min(0.01), Validators.max(100)]);
        maxDiscountControl.setValidators([Validators.min(0)]);
        break;
      case 'fixed_amount':
        discountValueControl.setValidators([Validators.required, Validators.min(0.01)]);
        break;
      case 'free_shipping':
        discountValueControl.setValidators([]);
        discountValueControl.setValue(0);
        break;
      case 'buy_x_get_y':
        discountValueControl.setValidators([Validators.required, Validators.min(1)]);
        break;
    }

    discountValueControl.updateValueAndValidity();
    maxDiscountControl.updateValueAndValidity();
  }

  private dateRangeValidator(form: FormGroup) {
    const startDate = form.get('start_date')?.value;
    const endDate = form.get('end_date')?.value;

    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      if (start >= end) {
        return { dateRange: true };
      }
    }
    return null;
  }

  private discountValueValidator(form: FormGroup) {
    const discountType = form.get('discount_type')?.value;
    const discountValue = form.get('discount_value')?.value;

    if (discountType === 'percentage' && discountValue > 100) {
      return { percentageExceeded: true };
    }
    return null;
  }

  onSubmit(): void {
    if (this.promotionForm.invalid) {
      this.markFormGroupTouched();
      this.toastr.error('กรุณาตรวจสอบข้อมูลให้ครบถ้วน');
      return;
    }

    this.isSubmitting = true;
    const formData = this.prepareFormData();

    const request$ = this.isEditMode && this.promotionId
      ? this.promotionService.updatePromotion(this.promotionId, formData as UpdatePromotionRequest)
      : this.promotionService.createPromotion(formData as CreatePromotionRequest);

    request$.pipe(takeUntil(this.destroy$)).subscribe({
      next: (response) => {
        if (response.success) {
          const message = this.isEditMode ? 'แก้ไขโปรโมชั่นเรียบร้อยแล้ว' : 'สร้างโปรโมชั่นเรียบร้อยแล้ว';
          this.toastr.success(message);
          this.router.navigate(['/admin/promotions']);
        }
        this.isSubmitting = false;
      },
      error: (error) => {
        console.error('Error saving promotion:', error);
        const message = this.isEditMode ? 'เกิดข้อผิดพลาดในการแก้ไขโปรโมชั่น' : 'เกิดข้อผิดพลาดในการสร้างโปรโมชั่น';
        this.toastr.error(message);
        this.isSubmitting = false;
      }
    });
  }

  private prepareFormData(): CreatePromotionRequest | UpdatePromotionRequest {
    const formValue = this.promotionForm.value;
    return {
      ...formValue,
      start_date: new Date(formValue.start_date).toISOString(),
      end_date: new Date(formValue.end_date).toISOString(),
      min_order_amount: formValue.min_order_amount || null,
      max_discount_amount: formValue.max_discount_amount || null,
      points_required: formValue.points_required || null,
      usage_limit: formValue.usage_limit || null
    };
  }

  private markFormGroupTouched(): void {
    Object.keys(this.promotionForm.controls).forEach(key => {
      const control = this.promotionForm.get(key);
      control?.markAsTouched();
    });
  }

  onCancel(): void {
    this.router.navigate(['/admin/promotions']);
  }

  generateCode(): void {
    const name = this.promotionForm.get('name')?.value || '';
    const code = name.toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .substring(0, 10) + Math.random().toString(36).substring(2, 5).toUpperCase();
    
    this.promotionForm.patchValue({ code });
  }

  getFieldError(fieldName: string): string {
    const field = this.promotionForm.get(fieldName);
    if (field?.errors && field.touched) {
      if (field.errors['required']) return 'ข้อมูลนี้จำเป็น';
      if (field.errors['min']) return `ค่าต่ำสุดคือ ${field.errors['min'].min}`;
      if (field.errors['max']) return `ค่าสูงสุดคือ ${field.errors['max'].max}`;
      if (field.errors['maxlength']) return `ความยาวสูงสุด ${field.errors['maxlength'].requiredLength} ตัวอักษร`;
      if (field.errors['pattern']) return 'รูปแบบไม่ถูกต้อง (A-Z, 0-9, _, - เท่านั้น)';
    }
    
    if (this.promotionForm.errors?.['dateRange']) return 'วันที่เริ่มต้นต้องน้อยกว่าวันที่สิ้นสุด';
    if (this.promotionForm.errors?.['percentageExceeded']) return 'เปอร์เซ็นต์ส่วนลดต้องไม่เกิน 100%';
    
    return '';
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.promotionForm.get(fieldName);
    return !!(field?.invalid && field.touched);
  }
}
