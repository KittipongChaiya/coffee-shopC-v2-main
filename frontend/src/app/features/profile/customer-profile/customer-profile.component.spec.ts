import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { of, throwError, BehaviorSubject } from 'rxjs';
import { ToastrService } from 'ngx-toastr';

import { CustomerProfileComponent } from './customer-profile.component';
import { CustomerService, CustomerProfile, PointsBalance, CustomerStatistics, BirthdayReward } from '../../../core/services/customer.service';
import { AuthService } from '../../../core/services/auth.service';

describe('CustomerProfileComponent', () => {
  let component: CustomerProfileComponent;
  let fixture: ComponentFixture<CustomerProfileComponent>;
  let mockCustomerService: jasmine.SpyObj<CustomerService>;
  let mockAuthService: jasmine.SpyObj<AuthService>;
  let mockToastrService: jasmine.SpyObj<ToastrService>;

  const mockProfile: CustomerProfile = {
    id: 'profile123',
    user_id: 'user123',
    first_name: 'John',
    last_name: 'Doe',
    email: 'john@example.com',
    phone: '0812345678',
    date_of_birth: '1990-01-01',
    address: '123 Test St',
    points_balance: 150,
    membership_level: 'silver',
    total_orders: 5,
    total_spent: 2500,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  };

  const mockPointsBalance: PointsBalance = {
    current_balance: 150,
    total_earned: 500,
    total_redeemed: 350,
    pending_expiry: 50
  };

  const mockStatistics: CustomerStatistics = {
    total_orders: 10,
    total_spent: 5000,
    avg_order_value: 500,
    points_earned: 250,
    points_redeemed: 100,
    favorite_category: 'Coffee',
    last_order_date: '2024-01-15T10:30:00Z'
  };

  const mockBirthdayReward: BirthdayReward = {
    eligible: true,
    claimed: false,
    points: 100,
    expires_at: '2024-12-31T23:59:59Z'
  };

  beforeEach(async () => {
    const customerServiceSpy = jasmine.createSpyObj('CustomerService', [
      'getProfile',
      'updateProfile',
      'getPointsBalance',
      'getStatistics',
      'checkBirthdayReward',
      'claimBirthdayReward',
      'getMembershipLevelLabel',
      'getMembershipLevelColor',
      'formatPoints',
      'formatCurrency',
      'calculateMembershipProgress',
      'getNextMembershipLevel',
      'getPointsToNextLevel'
    ], {
      profile$: new BehaviorSubject<CustomerProfile | null>(mockProfile),
      pointsBalance$: new BehaviorSubject<PointsBalance | null>(mockPointsBalance)
    });

    const authServiceSpy = jasmine.createSpyObj('AuthService', [], {
      currentUser$: new BehaviorSubject({ id: 'user123', role: 'customer' })
    });

    const toastrServiceSpy = jasmine.createSpyObj('ToastrService', ['success', 'error', 'info']);

    await TestBed.configureTestingModule({
      imports: [CommonModule, ReactiveFormsModule, CustomerProfileComponent],
      providers: [
        { provide: CustomerService, useValue: customerServiceSpy },
        { provide: AuthService, useValue: authServiceSpy },
        { provide: ToastrService, useValue: toastrServiceSpy }
      ]
    }).compileComponents();

    mockCustomerService = TestBed.inject(CustomerService) as jasmine.SpyObj<CustomerService>;
    mockAuthService = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;
    mockToastrService = TestBed.inject(ToastrService) as jasmine.SpyObj<ToastrService>;

    fixture = TestBed.createComponent(CustomerProfileComponent);
    component = fixture.componentInstance;
  });

  describe('Component Initialization', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize form with default values', () => {
      expect(component.profileForm).toBeDefined();
      expect(component.profileForm.get('first_name')?.value).toBe('');
      expect(component.profileForm.get('last_name')?.value).toBe('');
      expect(component.profileForm.get('phone')?.value).toBe('');
    });

    it('should load profile data on init', () => {
      mockCustomerService.getProfile.and.returnValue(of({ success: true, data: mockProfile }));
      mockCustomerService.getPointsBalance.and.returnValue(of({ success: true, data: mockPointsBalance }));
      mockCustomerService.getStatistics.and.returnValue(of({ success: true, data: mockStatistics }));
      mockCustomerService.checkBirthdayReward.and.returnValue(of({ success: true, data: mockBirthdayReward }));

      component.ngOnInit();

      expect(mockCustomerService.getProfile).toHaveBeenCalled();
      expect(mockCustomerService.getPointsBalance).toHaveBeenCalled();
      expect(mockCustomerService.getStatistics).toHaveBeenCalled();
      expect(mockCustomerService.checkBirthdayReward).toHaveBeenCalled();
    });

    it('should populate form when profile is loaded', () => {
      mockCustomerService.getProfile.and.returnValue(of({ success: true, data: mockProfile }));
      mockCustomerService.getPointsBalance.and.returnValue(of({ success: true, data: mockPointsBalance }));
      mockCustomerService.getStatistics.and.returnValue(of({ success: true, data: mockStatistics }));
      mockCustomerService.checkBirthdayReward.and.returnValue(of({ success: true, data: mockBirthdayReward }));

      component.ngOnInit();

      expect(component.profileForm.get('first_name')?.value).toBe(mockProfile.first_name);
      expect(component.profileForm.get('last_name')?.value).toBe(mockProfile.last_name);
      expect(component.profileForm.get('phone')?.value).toBe(mockProfile.phone);
    });
  });

  describe('Profile Management', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('should enable edit mode', () => {
      component.onEditProfile();
      expect(component.isEditing).toBe(true);
    });

    it('should cancel edit mode and reset form', () => {
      component.isEditing = true;
      component.profileForm.patchValue({ first_name: 'Changed' });

      component.onCancelEdit();

      expect(component.isEditing).toBe(false);
      expect(component.profileForm.get('first_name')?.value).toBe(mockProfile.first_name);
    });

    it('should save profile successfully', () => {
      const updateData = {
        first_name: 'Jane',
        last_name: 'Smith',
        phone: '0887654321',
        date_of_birth: '1990-01-01',
        address: '456 New St'
      };

      const updatedProfile = { ...mockProfile, ...updateData };

      component.isEditing = true;
      component.profileForm.patchValue(updateData);

      mockCustomerService.updateProfile.and.returnValue(of({ success: true, data: updatedProfile }));

      component.onSaveProfile();

      expect(mockCustomerService.updateProfile).toHaveBeenCalledWith(updateData);
      expect(component.isEditing).toBe(false);
      expect(mockToastrService.success).toHaveBeenCalledWith('บันทึกข้อมูลเรียบร้อยแล้ว');
    });

    it('should handle profile save error', () => {
      component.isEditing = true;
      component.profileForm.patchValue({ first_name: 'Jane' });

      mockCustomerService.updateProfile.and.returnValue(throwError({ status: 400 }));

      component.onSaveProfile();

      expect(mockToastrService.error).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการบันทึกข้อมูล');
      expect(component.isEditing).toBe(true);
    });

    it('should validate form before saving', () => {
      component.isEditing = true;
      component.profileForm.patchValue({
        first_name: '',
        last_name: 'Doe',
        phone: '0812345678'
      });

      component.onSaveProfile();

      expect(mockCustomerService.updateProfile).not.toHaveBeenCalled();
      expect(mockToastrService.error).toHaveBeenCalledWith('กรุณากรอกข้อมูลให้ครบถ้วน');
    });
  });

  describe('Birthday Reward', () => {
    it('should claim birthday reward successfully', () => {
      const claimResult = {
        success: true,
        points_awarded: 100,
        new_balance: 250
      };

      mockCustomerService.claimBirthdayReward.and.returnValue(of({ success: true, data: claimResult }));

      component.onClaimBirthdayReward();

      expect(mockCustomerService.claimBirthdayReward).toHaveBeenCalled();
      expect(mockToastrService.success).toHaveBeenCalledWith('รับรางวัลวันเกิดเรียบร้อยแล้ว! ได้รับ 100 แต้ม');
    });

    it('should handle birthday reward claim error', () => {
      mockCustomerService.claimBirthdayReward.and.returnValue(throwError({ status: 400 }));

      component.onClaimBirthdayReward();

      expect(mockToastrService.error).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการรับรางวัลวันเกิด');
    });

    it('should handle already claimed reward', () => {
      mockCustomerService.claimBirthdayReward.and.returnValue(of({
        success: false,
        message: 'Already claimed'
      }));

      component.onClaimBirthdayReward();

      expect(mockToastrService.info).toHaveBeenCalledWith('คุณได้รับรางวัลวันเกิดแล้วในปีนี้');
    });
  });

  describe('Tab Navigation', () => {
    it('should switch to profile tab', () => {
      component.onTabChange('profile');
      expect(component.activeTab).toBe('profile');
    });

    it('should switch to points tab', () => {
      component.onTabChange('points');
      expect(component.activeTab).toBe('points');
    });

    it('should switch to membership tab', () => {
      component.onTabChange('membership');
      expect(component.activeTab).toBe('membership');
    });

    it('should switch to statistics tab', () => {
      component.onTabChange('statistics');
      expect(component.activeTab).toBe('statistics');
    });
  });

  describe('Utility Methods', () => {
    beforeEach(() => {
      mockCustomerService.getMembershipLevelLabel.and.returnValue('เงิน');
      mockCustomerService.getMembershipLevelColor.and.returnValue('#C0C0C0');
      mockCustomerService.formatPoints.and.returnValue('150');
      mockCustomerService.formatCurrency.and.returnValue('฿2,500.00');
      mockCustomerService.calculateMembershipProgress.and.returnValue(50);
      mockCustomerService.getNextMembershipLevel.and.returnValue('gold');
      mockCustomerService.getPointsToNextLevel.and.returnValue(2500);
    });

    it('should get membership level label', () => {
      const result = component.getMembershipLevelLabel('silver');
      expect(mockCustomerService.getMembershipLevelLabel).toHaveBeenCalledWith('silver');
      expect(result).toBe('เงิน');
    });

    it('should get membership level color', () => {
      const result = component.getMembershipLevelColor('silver');
      expect(mockCustomerService.getMembershipLevelColor).toHaveBeenCalledWith('silver');
      expect(result).toBe('#C0C0C0');
    });

    it('should format points', () => {
      const result = component.formatPoints(150);
      expect(mockCustomerService.formatPoints).toHaveBeenCalledWith(150);
      expect(result).toBe('150');
    });

    it('should format currency', () => {
      const result = component.formatCurrency(2500);
      expect(mockCustomerService.formatCurrency).toHaveBeenCalledWith(2500);
      expect(result).toBe('฿2,500.00');
    });

    it('should calculate membership progress', () => {
      const result = component.getMembershipProgress();
      expect(mockCustomerService.calculateMembershipProgress).toHaveBeenCalledWith('silver', 2500);
      expect(result).toBe(50);
    });

    it('should get next membership level', () => {
      const result = component.getNextMembershipLevel();
      expect(mockCustomerService.getNextMembershipLevel).toHaveBeenCalledWith('silver');
      expect(result).toBe('gold');
    });

    it('should get points to next level', () => {
      const result = component.getPointsToNextLevel();
      expect(mockCustomerService.getPointsToNextLevel).toHaveBeenCalledWith('silver', 2500);
      expect(result).toBe(2500);
    });
  });

  describe('Form Validation', () => {
    it('should validate phone number format', () => {
      component.profileForm.patchValue({
        first_name: 'John',
        last_name: 'Doe',
        phone: 'invalid-phone'
      });

      expect(component.profileForm.get('phone')?.invalid).toBe(true);
    });

    it('should validate required fields', () => {
      component.profileForm.patchValue({
        first_name: '',
        last_name: 'Doe',
        phone: '0812345678'
      });

      expect(component.profileForm.get('first_name')?.invalid).toBe(true);
    });

    it('should validate date format', () => {
      component.profileForm.patchValue({
        date_of_birth: 'invalid-date'
      });

      expect(component.profileForm.get('date_of_birth')?.invalid).toBe(true);
    });

    it('should accept valid form data', () => {
      component.profileForm.patchValue({
        first_name: 'John',
        last_name: 'Doe',
        phone: '0812345678',
        date_of_birth: '1990-01-01',
        address: '123 Test St'
      });

      expect(component.profileForm.valid).toBe(true);
    });
  });

  describe('Loading States', () => {
    it('should show loading state during profile fetch', () => {
      component.isLoading = true;
      fixture.detectChanges();

      const loadingElement = fixture.nativeElement.querySelector('.loading-container');
      expect(loadingElement).toBeTruthy();
    });

    it('should hide loading state after data is loaded', () => {
      mockCustomerService.getProfile.and.returnValue(of({ success: true, data: mockProfile }));
      mockCustomerService.getPointsBalance.and.returnValue(of({ success: true, data: mockPointsBalance }));
      mockCustomerService.getStatistics.and.returnValue(of({ success: true, data: mockStatistics }));
      mockCustomerService.checkBirthdayReward.and.returnValue(of({ success: true, data: mockBirthdayReward }));

      component.ngOnInit();
      fixture.detectChanges();

      expect(component.isLoading).toBe(false);
    });

    it('should show saving state during profile update', () => {
      component.isSaving = true;
      fixture.detectChanges();

      const saveButton = fixture.nativeElement.querySelector('.save-btn');
      expect(saveButton?.disabled).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should handle profile fetch error', () => {
      mockCustomerService.getProfile.and.returnValue(throwError({ status: 500 }));

      component.ngOnInit();

      expect(mockToastrService.error).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการโหลดข้อมูล');
    });

    it('should handle points balance fetch error', () => {
      mockCustomerService.getProfile.and.returnValue(of({ success: true, data: mockProfile }));
      mockCustomerService.getPointsBalance.and.returnValue(throwError({ status: 500 }));

      component.ngOnInit();

      expect(mockToastrService.error).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการโหลดข้อมูลแต้ม');
    });

    it('should handle statistics fetch error', () => {
      mockCustomerService.getProfile.and.returnValue(of({ success: true, data: mockProfile }));
      mockCustomerService.getPointsBalance.and.returnValue(of({ success: true, data: mockPointsBalance }));
      mockCustomerService.getStatistics.and.returnValue(throwError({ status: 500 }));

      component.ngOnInit();

      expect(mockToastrService.error).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการโหลดสถิติ');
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
    it('should update profile when service state changes', () => {
      const newProfile = { ...mockProfile, first_name: 'Jane' };
      
      (mockCustomerService.profile$ as BehaviorSubject<CustomerProfile | null>).next(newProfile);

      expect(component.profile).toEqual(newProfile);
    });

    it('should update points balance when service state changes', () => {
      const newBalance = { ...mockPointsBalance, current_balance: 200 };
      
      (mockCustomerService.pointsBalance$ as BehaviorSubject<PointsBalance | null>).next(newBalance);

      expect(component.pointsBalance).toEqual(newBalance);
    });
  });
});
