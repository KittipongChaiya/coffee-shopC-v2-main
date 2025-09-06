import { Component, OnInit, OnDestroy, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

import { CategoryService, Category } from '../../../../core/services/category.service';
import { UploadService, UploadProgress } from '../../../../core/services/upload.service';

@Component({
  selector: 'app-category-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './category-form.component.html',
  styleUrls: ['./category-form.component.scss']
})
export class CategoryFormComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  @Input() categoryId: number | null = null;
  @Input() mode: 'create' | 'edit' = 'create';
  @Output() formSubmit = new EventEmitter<Category>();
  @Output() formCancel = new EventEmitter<void>();

  categoryForm: FormGroup;
  category: Category | null = null;
  loading = false;
  saving = false;
  error: string | null = null;
  validationErrors: string[] = [];

  // Image upload
  selectedFile: File | null = null;
  imagePreview: string | null = null;
  uploadProgress: UploadProgress | null = null;
  currentImageUrl: string | null = null;

  // Form states
  isEditMode = false;
  showImageUpload = false;
  showAdvancedOptions = false;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private categoryService: CategoryService,
    private uploadService: UploadService
  ) {
    this.categoryForm = this.createForm();
  }

  ngOnInit(): void {
    this.initializeComponent();
    this.subscribeToUploadProgress();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.cleanupImagePreview();
  }

  // Initialize component based on route or input
  private initializeComponent(): void {
    // Check route parameters if categoryId not provided as input
    if (!this.categoryId) {
      const id = this.route.snapshot.paramMap.get('id');
      if (id && id !== 'new') {
        this.categoryId = parseInt(id, 10);
        this.mode = 'edit';
      }
    }

    this.isEditMode = this.mode === 'edit' && this.categoryId !== null;

    if (this.isEditMode && this.categoryId) {
      this.loadCategory(this.categoryId);
    }
  }

  // Create reactive form
  private createForm(): FormGroup {
    return this.fb.group({
      name: ['', [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(100),
        Validators.pattern(/^[a-zA-Z0-9\s\u0E00-\u0E7F]+$/)
      ]],
      description: ['', [
        Validators.maxLength(1000)
      ]],
      image_url: [''],
      sort_order: [0, [
        Validators.min(0),
        Validators.pattern(/^\d+$/)
      ]],
      is_active: [true]
    });
  }

  // Load category for editing
  private loadCategory(id: number): void {
    this.loading = true;
    this.error = null;

    this.categoryService.getCategoryById(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && !Array.isArray(response.data)) {
            this.category = response.data;
            this.populateForm(this.category);
            this.currentImageUrl = this.category.image_url || null;
          } else {
            this.error = 'ไม่พบหมวดหมู่ที่ต้องการแก้ไข';
          }
          this.loading = false;
        },
        error: (error) => {
          this.error = 'เกิดข้อผิดพลาดในการโหลดข้อมูลหมวดหมู่';
          this.loading = false;
          console.error('Error loading category:', error);
        }
      });
  }

  // Populate form with category data
  private populateForm(category: Category): void {
    this.categoryForm.patchValue({
      name: category.name,
      description: category.description || '',
      image_url: category.image_url || '',
      sort_order: category.sort_order,
      is_active: category.is_active
    });
  }

  // Subscribe to upload progress
  private subscribeToUploadProgress(): void {
    this.uploadService.uploadProgress$
      .pipe(takeUntil(this.destroy$))
      .subscribe(progress => {
        this.uploadProgress = progress;
      });
  }

  // Form submission
  onSubmit(): void {
    if (this.categoryForm.invalid) {
      this.markFormGroupTouched();
      return;
    }

    this.validateForm();
    if (this.validationErrors.length > 0) {
      return;
    }

    this.saving = true;
    this.error = null;

    const formData = this.categoryForm.value;

    if (this.isEditMode && this.categoryId) {
      this.updateCategory(this.categoryId, formData);
    } else {
      this.createCategory(formData);
    }
  }

  // Create new category
  private createCategory(categoryData: Partial<Category>): void {
    this.categoryService.createCategory(categoryData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && !Array.isArray(response.data)) {
            this.formSubmit.emit(response.data);
            this.router.navigate(['/menu/categories']);
          }
          this.saving = false;
        },
        error: (error) => {
          this.handleSubmitError(error);
        }
      });
  }

  // Update existing category
  private updateCategory(id: number, categoryData: Partial<Category>): void {
    this.categoryService.updateCategory(id, categoryData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && !Array.isArray(response.data)) {
            this.formSubmit.emit(response.data);
            this.router.navigate(['/menu/categories']);
          }
          this.saving = false;
        },
        error: (error) => {
          this.handleSubmitError(error);
        }
      });
  }

  // Handle form submission errors
  private handleSubmitError(error: any): void {
    this.saving = false;
    
    if (error.error && error.error.message) {
      this.error = error.error.message;
    } else if (error.error && error.error.errors) {
      this.validationErrors = error.error.errors;
    } else {
      this.error = 'เกิดข้อผิดพลาดในการบันทึกข้อมูล';
    }
    
    console.error('Form submission error:', error);
  }

  // Form validation
  private validateForm(): void {
    this.validationErrors = [];
    const formValue = this.categoryForm.value;

    // Use service validation
    const serviceErrors = this.categoryService.validateCategory(formValue);
    this.validationErrors.push(...serviceErrors);

    // Additional client-side validation
    if (formValue.name && formValue.name.trim().length === 0) {
      this.validationErrors.push('ชื่อหมวดหมู่ไม่สามารถเป็นช่องว่างได้');
    }
  }

  // Mark all form fields as touched
  private markFormGroupTouched(): void {
    Object.keys(this.categoryForm.controls).forEach(key => {
      const control = this.categoryForm.get(key);
      control?.markAsTouched();
    });
  }

  // Image upload handling
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      
      // Validate file
      const errors = this.uploadService.validateFile(file);
      if (errors.length > 0) {
        this.error = errors.join(', ');
        return;
      }

      this.selectedFile = file;
      this.createImagePreview(file);
    }
  }

  // Create image preview
  private createImagePreview(file: File): void {
    this.cleanupImagePreview();
    this.imagePreview = this.uploadService.createPreviewUrl(file);
  }

  // Upload image
  uploadImage(): void {
    if (!this.selectedFile) return;

    this.uploadService.resetProgress();
    
    this.uploadService.uploadImage(this.selectedFile, 'categories')
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response && response.success) {
            this.currentImageUrl = response.data.urls.medium;
            this.categoryForm.patchValue({
              image_url: response.data.urls.medium
            });
            this.selectedFile = null;
            this.cleanupImagePreview();
            this.showImageUpload = false;
          }
        },
        error: (error) => {
          this.error = 'เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ';
          console.error('Image upload error:', error);
        }
      });
  }

  // Remove current image
  removeImage(): void {
    this.currentImageUrl = null;
    this.categoryForm.patchValue({ image_url: '' });
    this.selectedFile = null;
    this.cleanupImagePreview();
  }

  // Cleanup image preview
  private cleanupImagePreview(): void {
    if (this.imagePreview) {
      this.uploadService.revokePreviewUrl(this.imagePreview);
      this.imagePreview = null;
    }
  }

  // Cancel form
  onCancel(): void {
    this.formCancel.emit();
    this.router.navigate(['/menu/categories']);
  }

  // Reset form
  resetForm(): void {
    this.categoryForm.reset();
    this.categoryForm.patchValue({
      sort_order: 0,
      is_active: true
    });
    this.selectedFile = null;
    this.currentImageUrl = null;
    this.cleanupImagePreview();
    this.error = null;
    this.validationErrors = [];
  }

  // Toggle advanced options
  toggleAdvancedOptions(): void {
    this.showAdvancedOptions = !this.showAdvancedOptions;
  }

  // Toggle image upload section
  toggleImageUpload(): void {
    this.showImageUpload = !this.showImageUpload;
  }

  // Get form control
  getFormControl(controlName: string) {
    return this.categoryForm.get(controlName);
  }

  // Check if form control has error
  hasError(controlName: string, errorType?: string): boolean {
    const control = this.getFormControl(controlName);
    if (!control) return false;

    if (errorType) {
      return control.hasError(errorType) && (control.dirty || control.touched);
    }
    
    return control.invalid && (control.dirty || control.touched);
  }

  // Get error message for form control
  getErrorMessage(controlName: string): string {
    const control = this.getFormControl(controlName);
    if (!control || !control.errors) return '';

    const errors = control.errors;

    if (errors['required']) {
      return `${this.getFieldLabel(controlName)}เป็นข้อมูลที่จำเป็น`;
    }
    
    if (errors['minlength']) {
      return `${this.getFieldLabel(controlName)}ต้องมีอย่างน้อย ${errors['minlength'].requiredLength} ตัวอักษร`;
    }
    
    if (errors['maxlength']) {
      return `${this.getFieldLabel(controlName)}ต้องไม่เกิน ${errors['maxlength'].requiredLength} ตัวอักษร`;
    }
    
    if (errors['pattern']) {
      return `${this.getFieldLabel(controlName)}มีรูปแบบไม่ถูกต้อง`;
    }
    
    if (errors['min']) {
      return `${this.getFieldLabel(controlName)}ต้องมีค่าอย่างน้อย ${errors['min'].min}`;
    }

    return `${this.getFieldLabel(controlName)}ไม่ถูกต้อง`;
  }

  // Get field label
  private getFieldLabel(controlName: string): string {
    const labels: { [key: string]: string } = {
      name: 'ชื่อหมวดหมู่',
      description: 'คำอธิบาย',
      sort_order: 'ลำดับการแสดง'
    };
    
    return labels[controlName] || controlName;
  }

  // Get current image URL for display
  getCurrentImageUrl(): string {
    if (this.imagePreview) return this.imagePreview;
    if (this.currentImageUrl) return this.uploadService.getFullImageUrl(this.currentImageUrl);
    return '/assets/images/no-image.png';
  }

  // Check if form is dirty
  get isFormDirty(): boolean {
    return this.categoryForm.dirty;
  }

  // Get page title
  get pageTitle(): string {
    return this.isEditMode ? 'แก้ไขหมวดหมู่' : 'เพิ่มหมวดหมู่ใหม่';
  }

  // Get submit button text
  get submitButtonText(): string {
    if (this.saving) {
      return this.isEditMode ? 'กำลังอัปเดต...' : 'กำลังสร้าง...';
    }
    return this.isEditMode ? 'อัปเดตหมวดหมู่' : 'สร้างหมวดหมู่';
  }
}
