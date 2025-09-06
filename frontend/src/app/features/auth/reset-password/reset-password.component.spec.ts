import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';

import { ResetPasswordComponent } from './reset-password.component';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';

describe('ResetPasswordComponent', () => {
  let component: ResetPasswordComponent;
  let fixture: ComponentFixture<ResetPasswordComponent>;
  let mockAuthService: jasmine.SpyObj<AuthService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;
  let mockActivatedRoute: any;

  beforeEach(async () => {
    mockAuthService = jasmine.createSpyObj('AuthService', ['resetPassword']);
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockNotificationService = jasmine.createSpyObj('NotificationService', ['showSuccess', 'showError']);
    mockActivatedRoute = {
      snapshot: {
        queryParams: { token: 'test-token' }
      }
    };

    await TestBed.configureTestingModule({
      imports: [
        ResetPasswordComponent,
        ReactiveFormsModule,
        NoopAnimationsModule
      ],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        { provide: Router, useValue: mockRouter },
        { provide: NotificationService, useValue: mockNotificationService },
        { provide: ActivatedRoute, useValue: mockActivatedRoute }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ResetPasswordComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize form with empty values', () => {
    expect(component.resetPasswordForm.get('newPassword')?.value).toBe('');
    expect(component.resetPasswordForm.get('confirmNewPassword')?.value).toBe('');
  });

  it('should validate required fields', () => {
    const newPasswordControl = component.resetPasswordForm.get('newPassword');
    const confirmPasswordControl = component.resetPasswordForm.get('confirmNewPassword');

    expect(newPasswordControl?.hasError('required')).toBeTruthy();
    expect(confirmPasswordControl?.hasError('required')).toBeTruthy();
  });

  it('should validate password requirements', () => {
    const passwordControl = component.resetPasswordForm.get('newPassword');
    passwordControl?.setValue('weak');
    expect(passwordControl?.hasError('minlength')).toBeTruthy();

    passwordControl?.setValue('weakpassword');
    expect(passwordControl?.hasError('pattern')).toBeTruthy();

    passwordControl?.setValue('StrongPass123');
    expect(passwordControl?.hasError('pattern')).toBeFalsy();
  });

  it('should validate password confirmation', () => {
    component.resetPasswordForm.patchValue({
      newPassword: 'StrongPass123',
      confirmNewPassword: 'DifferentPass123'
    });

    const confirmPasswordControl = component.resetPasswordForm.get('confirmNewPassword');
    expect(confirmPasswordControl?.hasError('passwordMismatch')).toBeTruthy();

    component.resetPasswordForm.patchValue({
      confirmNewPassword: 'StrongPass123'
    });
    expect(confirmPasswordControl?.hasError('passwordMismatch')).toBeFalsy();
  });

  it('should toggle password visibility', () => {
    expect(component.hidePassword).toBeTruthy();
    component.hidePassword = !component.hidePassword;
    expect(component.hidePassword).toBeFalsy();

    expect(component.hideConfirmPassword).toBeTruthy();
    component.hideConfirmPassword = !component.hideConfirmPassword;
    expect(component.hideConfirmPassword).toBeFalsy();
  });

  it('should get token from query params', () => {
    expect(component.token).toBe('test-token');
  });

  it('should submit form with valid data', () => {
    const resetData = {
      newPassword: 'StrongPass123',
      confirmNewPassword: 'StrongPass123'
    };

    component.resetPasswordForm.patchValue(resetData);
    mockAuthService.resetPassword.and.returnValue(of({ message: 'Password reset successful' }));

    component.onSubmit();

    expect(mockAuthService.resetPassword).toHaveBeenCalledWith('test-token', 'StrongPass123');
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('รีเซ็ตรหัสผ่านสำเร็จ!');
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/auth/login']);
  });

  it('should handle reset password error', () => {
    const resetData = {
      newPassword: 'StrongPass123',
      confirmNewPassword: 'StrongPass123'
    };

    component.resetPasswordForm.patchValue(resetData);
    mockAuthService.resetPassword.and.returnValue(throwError(() => new Error('Invalid token')));

    spyOn(console, 'error');
    component.onSubmit();

    expect(mockAuthService.resetPassword).toHaveBeenCalledWith('test-token', 'StrongPass123');
    expect(console.error).toHaveBeenCalled();
  });

  it('should not submit form with invalid data', () => {
    component.onSubmit();
    expect(mockAuthService.resetPassword).not.toHaveBeenCalled();
  });

  it('should redirect to login if no token', () => {
    mockActivatedRoute.snapshot.queryParams = {};
    component.ngOnInit();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/auth/login']);
  });
});
