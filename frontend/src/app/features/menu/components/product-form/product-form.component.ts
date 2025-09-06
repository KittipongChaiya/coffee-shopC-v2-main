import { Component, OnInit, OnDestroy, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

import { ProductService, Product } from '../../../../core/services/product.service';
import { CategoryService, Category } from '../../../../core/services/category.service';
import { UploadService, UploadProgress } from '../../../../core/services/upload.service';

@Component({
  selector: 'app-product-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './product-form.component.html',
  styleUrls: ['./product-form.component.scss']
})
export class ProductFormComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  @Input() productId: number | null = null;
  @Input() mode: 'create' | 'edit' = 'create';
  @Output() formSubmit = new EventEmitter<Product>();
  @Output() formCancel = new EventEmitter<void>();

  productForm: FormGroup;
  product: Product | null = null;
  categories: Category[] = [];
  loading = false;
  saving = false;
  error: string | null = null;
  validationErrors: string[] = [];

  // Image upload
  selectedFile: File | null = null;
  imagePreview: string | null = null;
  uploadProgress: UploadProgress | null = null;
  currentImageUrl: string | null = null;

  // Form sections
  showAdvancedOptions = false;
  showVariantsSection = false;
  showIngredientsSection = false;
  showNutritionSection = false;

  // Form states
  isEditMode = false;
  showImageUpload = false;

  // Allergen options
  allergenOptions = [
    'นม', 'ไข่', 'ถั่วเหลือง', 'ถั่วลิสง', 'ธัญพืช', 'กุ้ง', 'ปู', 'ปลา', 'หอย', 'งา'
  ];

  // Tag suggestions
  tagSuggestions = [
    'เครื่องดื่มร้อน', 'เครื่องดื่มเย็น', 'กาแฟ', 'ชา', 'น้ำผลไม้', 'ขนม', 'เค้ก', 
    'คุกกี้', 'มาการอง', 'เบเกอรี่', 'วีแกน', 'ไม่มีน้ำตาล', 'ไม่มีคาเฟอีน', 'ออร์แกนิก'
  ];

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private productService: ProductService,
    private categoryService: CategoryService,
    private uploadService: UploadService
  ) {
    this.productForm = this.createForm();
  }

  ngOnInit(): void {
    this.initializeComponent();
    this.subscribeToUploadProgress();
    this.loadCategories();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.cleanupImagePreview();
  }

  // Initialize component based on route or input
  private initializeComponent(): void {
    // Check route parameters if productId not provided as input
    if (!this.productId) {
      const id = this.route.snapshot.paramMap.get('id');
      if (id && id !== 'new') {
        this.productId = parseInt(id, 10);
        this.mode = 'edit';
      }
    }

    this.isEditMode = this.mode === 'edit' && this.productId !== null;

    if (this.isEditMode && this.productId) {
      this.loadProduct(this.productId);
    }
  }

  // Create reactive form
  private createForm(): FormGroup {
    return this.fb.group({
      name: ['', [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(100)
      ]],
      description: ['', [
        Validators.maxLength(1000)
      ]],
      category_id: ['', [Validators.required]],
      price: ['', [
        Validators.required,
        Validators.min(0),
        Validators.pattern(/^\d+(\.\d{1,2})?$/)
      ]],
      image_url: [''],
      sort_order: [0, [
        Validators.min(0),
        Validators.pattern(/^\d+$/)
      ]],
      is_available: [true],
      is_featured: [false],
      preparation_time: [5, [
        Validators.min(1),
        Validators.max(120),
        Validators.pattern(/^\d+$/)
      ]],
      calories: ['', [
        Validators.min(0),
        Validators.pattern(/^\d+$/)
      ]],
      allergens: this.fb.array([]),
      tags: this.fb.array([]),
      variants: this.fb.array([]),
      ingredients: this.fb.array([])
    });
  }

  // Load categories
  private loadCategories(): void {
    this.categoryService.getCategories({ is_active: true })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && Array.isArray(response.data)) {
            this.categories = response.data;
          }
        },
        error: (error) => {
          console.error('Error loading categories:', error);
        }
      });
  }

  // Load product for editing
  private loadProduct(id: number): void {
    this.loading = true;
    this.error = null;

    this.productService.getProductById(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && !Array.isArray(response.data)) {
            this.product = response.data;
            this.populateForm(this.product);
            this.currentImageUrl = this.product.image_url || null;
          } else {
            this.error = 'ไม่พบสินค้าที่ต้องการแก้ไข';
          }
          this.loading = false;
        },
        error: (error) => {
          this.error = 'เกิดข้อผิดพลาดในการโหลดข้อมูลสินค้า';
          this.loading = false;
          console.error('Error loading product:', error);
        }
      });
  }

  // Populate form with product data
  private populateForm(product: Product): void {
    this.productForm.patchValue({
      name: product.name,
      description: product.description || '',
      category_id: product.category_id,
      price: product.price,
      image_url: product.image_url || '',
      sort_order: product.sort_order,
      is_available: product.is_available,
      is_featured: product.is_featured,
      preparation_time: product.preparation_time || 5,
      calories: product.calories || ''
    });

    // Populate arrays
    this.setFormArray('allergens', product.allergens || []);
    this.setFormArray('tags', product.tags || []);
    
    // Show sections if data exists
    if (product.allergens && product.allergens.length > 0) {
      this.showNutritionSection = true;
    }
    if (product.tags && product.tags.length > 0) {
      this.showAdvancedOptions = true;
    }
  }

  // Set form array values
  private setFormArray(controlName: string, values: string[]): void {
    const formArray = this.productForm.get(controlName) as FormArray;
    formArray.clear();
    values.forEach(value => {
      formArray.push(this.fb.control(value));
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
    if (this.productForm.invalid) {
      this.markFormGroupTouched();
      return;
    }

    this.validateForm();
    if (this.validationErrors.length > 0) {
      return;
    }

    this.saving = true;
    this.error = null;

    const formData = this.prepareFormData();

    if (this.isEditMode && this.productId) {
      this.updateProduct(this.productId, formData);
    } else {
      this.createProduct(formData);
    }
  }

  // Prepare form data
  private prepareFormData(): Partial<Product> {
    const formValue = this.productForm.value;
    
    return {
      name: formValue.name.trim(),
      description: formValue.description?.trim() || null,
      category_id: parseInt(formValue.category_id),
      price: parseFloat(formValue.price),
      image_url: formValue.image_url || null,
      sort_order: parseInt(formValue.sort_order) || 0,
      is_available: formValue.is_available,
      is_featured: formValue.is_featured,
      preparation_time: parseInt(formValue.preparation_time) || 5,
      calories: formValue.calories ? parseInt(formValue.calories) : null,
      allergens: formValue.allergens.filter((a: string) => a.trim()),
      tags: formValue.tags.filter((t: string) => t.trim())
    };
  }

  // Create new product
  private createProduct(productData: Partial<Product>): void {
    this.productService.createProduct(productData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && !Array.isArray(response.data)) {
            this.formSubmit.emit(response.data);
            this.router.navigate(['/menu/products']);
          }
          this.saving = false;
        },
        error: (error) => {
          this.handleSubmitError(error);
        }
      });
  }

  // Update existing product
  private updateProduct(id: number, productData: Partial<Product>): void {
    this.productService.updateProduct(id, productData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && !Array.isArray(response.data)) {
            this.formSubmit.emit(response.data);
            this.router.navigate(['/menu/products']);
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
    const formValue = this.productForm.value;

    // Use service validation
    const serviceErrors = this.productService.validateProduct(formValue);
    this.validationErrors.push(...serviceErrors);

    // Additional client-side validation
    if (formValue.name && formValue.name.trim().length === 0) {
      this.validationErrors.push('ชื่อสินค้าไม่สามารถเป็นช่องว่างได้');
    }

    if (formValue.price && formValue.price <= 0) {
      this.validationErrors.push('ราคาต้องมากกว่า 0');
    }

    if (!formValue.category_id) {
      this.validationErrors.push('กรุณาเลือกหมวดหมู่');
    }
  }

  // Mark all form fields as touched
  private markFormGroupTouched(): void {
    Object.keys(this.productForm.controls).forEach(key => {
      const control = this.productForm.get(key);
      control?.markAsTouched();
    });
  }

  // Form array helpers
  get allergensArray(): FormArray {
    return this.productForm.get('allergens') as FormArray;
  }

  get tagsArray(): FormArray {
    return this.productForm.get('tags') as FormArray;
  }

  get variantsArray(): FormArray {
    return this.productForm.get('variants') as FormArray;
  }

  get ingredientsArray(): FormArray {
    return this.productForm.get('ingredients') as FormArray;
  }

  // Add/Remove allergens
  addAllergen(allergen: string): void {
    if (!this.hasAllergen(allergen)) {
      this.allergensArray.push(this.fb.control(allergen));
    }
  }

  removeAllergen(index: number): void {
    this.allergensArray.removeAt(index);
  }

  hasAllergen(allergen: string): boolean {
    return this.allergensArray.value.includes(allergen);
  }

  toggleAllergen(allergen: string): void {
    if (this.hasAllergen(allergen)) {
      const index = this.allergensArray.value.indexOf(allergen);
      this.removeAllergen(index);
    } else {
      this.addAllergen(allergen);
    }
  }

  // Add/Remove tags
  addTag(tag: string): void {
    if (tag.trim() && !this.hasTag(tag.trim())) {
      this.tagsArray.push(this.fb.control(tag.trim()));
    }
  }

  removeTag(index: number): void {
    this.tagsArray.removeAt(index);
  }

  hasTag(tag: string): boolean {
    return this.tagsArray.value.includes(tag);
  }

  onTagInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = input.value.trim();
    
    if (event instanceof KeyboardEvent && event.key === 'Enter') {
      event.preventDefault();
      if (value) {
        this.addTag(value);
        input.value = '';
      }
    }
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
    
    this.uploadService.uploadImage(this.selectedFile, 'products')
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response && response.success) {
            this.currentImageUrl = response.data.urls.medium;
            this.productForm.patchValue({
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
    this.productForm.patchValue({ image_url: '' });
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
    this.router.navigate(['/menu/products']);
  }

  // Reset form
  resetForm(): void {
    this.productForm.reset();
    this.productForm.patchValue({
      sort_order: 0,
      is_available: true,
      is_featured: false,
      preparation_time: 5
    });
    this.selectedFile = null;
    this.currentImageUrl = null;
    this.cleanupImagePreview();
    this.error = null;
    this.validationErrors = [];
    
    // Clear form arrays
    this.allergensArray.clear();
    this.tagsArray.clear();
    this.variantsArray.clear();
    this.ingredientsArray.clear();
  }

  // Toggle sections
  toggleAdvancedOptions(): void {
    this.showAdvancedOptions = !this.showAdvancedOptions;
  }

  toggleVariantsSection(): void {
    this.showVariantsSection = !this.showVariantsSection;
  }

  toggleIngredientsSection(): void {
    this.showIngredientsSection = !this.showIngredientsSection;
  }

  toggleNutritionSection(): void {
    this.showNutritionSection = !this.showNutritionSection;
  }

  toggleImageUpload(): void {
    this.showImageUpload = !this.showImageUpload;
  }

  // Get form control
  getFormControl(controlName: string) {
    return this.productForm.get(controlName);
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

    if (errors['max']) {
      return `${this.getFieldLabel(controlName)}ต้องไม่เกิน ${errors['max'].max}`;
    }

    return `${this.getFieldLabel(controlName)}ไม่ถูกต้อง`;
  }

  // Get field label
  private getFieldLabel(controlName: string): string {
    const labels: { [key: string]: string } = {
      name: 'ชื่อสินค้า',
      description: 'คำอธิบาย',
      category_id: 'หมวดหมู่',
      price: 'ราคา',
      sort_order: 'ลำดับการแสดง',
      preparation_time: 'เวลาเตรียม',
      calories: 'แคลอรี่'
    };
    
    return labels[controlName] || controlName;
  }

  // Get current image URL for display
  getCurrentImageUrl(): string {
    if (this.imagePreview) return this.imagePreview;
    if (this.currentImageUrl) return this.uploadService.getFullImageUrl(this.currentImageUrl);
    return '/assets/images/no-product-image.png';
  }

  // Get category name
  getCategoryName(categoryId: number): string {
    const category = this.categories.find(c => c.id === categoryId);
    return category ? category.name : '';
  }

  // Check if form is dirty
  get isFormDirty(): boolean {
    return this.productForm.dirty;
  }

  // Get page title
  get pageTitle(): string {
    return this.isEditMode ? 'แก้ไขสินค้า' : 'เพิ่มสินค้าใหม่';
  }

  // Get submit button text
  get submitButtonText(): string {
    if (this.saving) {
      return this.isEditMode ? 'กำลังอัปเดต...' : 'กำลังสร้าง...';
    }
    return this.isEditMode ? 'อัปเดตสินค้า' : 'สร้างสินค้า';
  }
}
