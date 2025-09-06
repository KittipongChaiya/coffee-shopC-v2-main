import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subject, takeUntil, forkJoin } from 'rxjs';
import { CustomerService, CustomerProfile, CustomerStatistics, PointBalance, BirthdayReward } from '../../../core/services/customer.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastrService } from 'ngx-toastr';

@Component({
  selector: 'app-customer-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './customer-profile.component.html',
  styleUrls: ['./customer-profile.component.scss']
})
export class CustomerProfileComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  profile: CustomerProfile | null = null;
  statistics: CustomerStatistics | null = null;
  pointBalance: PointBalance | null = null;
  birthdayReward: BirthdayReward | null = null;
  
  profileForm: FormGroup;
  isEditing = false;
  isLoading = false;
  isSaving = false;
  isClaimingReward = false;

  constructor(
    private customerService: CustomerService,
    private authService: AuthService,
    private fb: FormBuilder,
    private toastr: ToastrService
  ) {
    this.profileForm = this.createProfileForm();
  }

  ngOnInit(): void {
    this.loadProfileData();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createProfileForm(): FormGroup {
    return this.fb.group({
      date_of_birth: [''],
      preferred_contact_method: ['email', Validators.required],
      marketing_consent: [false]
    });
  }

  private loadProfileData(): void {
    this.isLoading = true;

    forkJoin({
      profile: this.customerService.getProfile(),
      statistics: this.customerService.getStatistics(),
      pointBalance: this.customerService.getPointBalance(),
      birthdayReward: this.customerService.checkBirthdayReward()
    }).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (data) => {
        if (data.profile.success) {
          this.profile = data.profile.data;
          this.updateForm();
        }

        if (data.statistics.success) {
          this.statistics = data.statistics.data;
        }

        if (data.pointBalance.success) {
          this.pointBalance = data.pointBalance.data;
        }

        if (data.birthdayReward.success) {
          this.birthdayReward = data.birthdayReward.data;
        }

        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading profile data:', error);
        this.toastr.error('เกิดข้อผิดพลาดในการโหลดข้อมูล');
        this.isLoading = false;
      }
    });
  }

  private updateForm(): void {
    if (this.profile) {
      this.profileForm.patchValue({
        date_of_birth: this.profile.date_of_birth ? this.profile.date_of_birth.split('T')[0] : '',
        preferred_contact_method: this.profile.preferred_contact_method,
        marketing_consent: this.profile.marketing_consent
      });
    }
  }

  onEdit(): void {
    this.isEditing = true;
  }

  onCancel(): void {
    this.isEditing = false;
    this.updateForm(); // Reset form to original values
  }

  onSave(): void {
    if (this.profileForm.invalid) {
      this.markFormGroupTouched();
      return;
    }

    this.isSaving = true;
    const formData = this.profileForm.value;

    // Convert date format if provided
    if (formData.date_of_birth) {
      formData.date_of_birth = new Date(formData.date_of_birth).toISOString().split('T')[0];
    }

    const updateMethod = this.profile ? 
      this.customerService.updateProfile(formData) : 
      this.customerService.createProfile(formData);

    updateMethod.pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        if (response.success) {
          this.profile = response.data;
          this.isEditing = false;
          this.toastr.success('บันทึกข้อมูลเรียบร้อยแล้ว');
        } else {
          this.toastr.error('เกิดข้อผิดพลาดในการบันทึกข้อมูล');
        }
        this.isSaving = false;
      },
      error: (error) => {
        console.error('Error saving profile:', error);
        this.toastr.error('เกิดข้อผิดพลาดในการบันทึกข้อมูล');
        this.isSaving = false;
      }
    });
  }

  onClaimBirthdayReward(): void {
    if (!this.birthdayReward?.eligible) return;

    this.isClaimingReward = true;

    this.customerService.claimBirthdayReward().pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        if (response.success) {
          this.toastr.success(`รับของขวัญวันเกิดเรียบร้อย! ได้รับ ${response.data.points_awarded} แต้ม`);
          this.loadProfileData(); // Refresh data
        } else {
          this.toastr.error('เกิดข้อผิดพลาดในการรับของขวัญวันเกิด');
        }
        this.isClaimingReward = false;
      },
      error: (error) => {
        console.error('Error claiming birthday reward:', error);
        this.toastr.error('เกิดข้อผิดพลาดในการรับของขวัญวันเกิด');
        this.isClaimingReward = false;
      }
    });
  }

  private markFormGroupTouched(): void {
    Object.keys(this.profileForm.controls).forEach(key => {
      const control = this.profileForm.get(key);
      control?.markAsTouched();
    });
  }

  // Utility methods
  getMembershipLevelColor(): string {
    return this.profile ? this.customerService.getMembershipLevelColor(this.profile.membership_level) : '#CD7F32';
  }

  getMembershipLevelIcon(): string {
    return this.profile ? this.customerService.getMembershipLevelIcon(this.profile.membership_level) : '🥉';
  }

  formatPoints(points: number): string {
    return this.customerService.formatPoints(points);
  }

  getNextLevelInfo(): { nextLevel: string; pointsNeeded: number } | null {
    if (!this.profile) return null;
    return this.customerService.calculatePointsToNextLevel(this.profile.total_spent, this.profile.membership_level);
  }

  getMembershipProgress(): number {
    if (!this.profile) return 0;
    
    const levels = {
      bronze: { min: 0, max: 5000 },
      silver: { min: 5000, max: 20000 },
      gold: { min: 20000, max: 50000 },
      platinum: { min: 50000, max: 100000 }
    };

    const current = levels[this.profile.membership_level as keyof typeof levels];
    if (!current) return 100;

    const progress = ((this.profile.total_spent - current.min) / (current.max - current.min)) * 100;
    return Math.min(100, Math.max(0, progress));
  }

  formatCurrency(amount: number): string {
    return `฿${amount.toLocaleString()}`;
  }

  formatDate(dateString: string): string {
    return new Date(dateString).toLocaleDateString('th-TH');
  }

  getFieldError(fieldName: string): string {
    const control = this.profileForm.get(fieldName);
    if (control?.errors && control.touched) {
      if (control.errors['required']) {
        return 'ข้อมูลนี้จำเป็นต้องระบุ';
      }
    }
    return '';
  }
}
