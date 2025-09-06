import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';

import { ForgotPasswordComponent } from './forgot-password.component';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';

describe('ForgotPasswordComponent', () => {
  let component: ForgotPasswordComponent;
  let fixture: ComponentFixture<ForgotPasswordComponent>;
  let mockAuthService: jasmine.SpyObj<AuthService>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;

  beforeEach(async () => {
    mockAuthService = jasmine.createSpyObj('AuthService', ['forgotPassword']);
    mockNotificationService = jasmine.createSpyObj('NotificationService', ['showSuccess', 'showError']);

    await TestBed.configureTestingModule({
      imports: [
        ForgotPasswordComponent,
        ReactiveFormsModule,
        NoopAnimationsModule
      ],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        { provide: NotificationService, useValue: mockNotificationService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ForgotPasswordComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize form with empty email', () => {
    expect(component.forgotPasswordForm.get('email')?.value).toBe('');
  });

  it('should validate required email field', () => {
    const emailControl = component.forgotPasswordForm.get('email');
    expect(emailControl?.hasError('required')).toBeTruthy();
  });

  it('should validate email format', () => {
    const emailControl = component.forgotPasswordForm.get('email');
    emailControl?.setValue('invalid-email');
    expect(emailControl?.hasError('email')).toBeTruthy();

    emailControl?.setValue('valid@email.com');
    expect(emailControl?.hasError('email')).toBeFalsy();
  });

  it('should submit form with valid email', () => {
    const email = 'test@example.com';
    component.forgotPasswordForm.patchValue({ email });
    mockAuthService.forgotPassword.and.returnValue(of({ message: 'Email sent successfully' }));

    component.onSubmit();

    expect(mockAuthService.forgotPassword).toHaveBeenCalledWith(email);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ส่งลิงก์รีเซ็ตรหัสผ่านไปยังอีเมลของคุณแล้ว');
  });

  it('should handle forgot password error', () => {
    const email = 'test@example.com';
    component.forgotPasswordForm.patchValue({ email });
    mockAuthService.forgotPassword.and.returnValue(throwError(() => new Error('Email not found')));

    spyOn(console, 'error');
    component.onSubmit();

    expect(mockAuthService.forgotPassword).toHaveBeenCalledWith(email);
    expect(console.error).toHaveBeenCalled();
  });

  it('should not submit form with invalid data', () => {
    component.onSubmit();
    expect(mockAuthService.forgotPassword).not.toHaveBeenCalled();
  });

  it('should mark email field as touched when form is invalid', () => {
    component.onSubmit();
    expect(component.forgotPasswordForm.get('email')?.touched).toBeTruthy();
  });
});
