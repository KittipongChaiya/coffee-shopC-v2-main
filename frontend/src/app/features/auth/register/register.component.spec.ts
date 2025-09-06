import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';

import { RegisterComponent } from './register.component';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';

describe('RegisterComponent', () => {
  let component: RegisterComponent;
  let fixture: ComponentFixture<RegisterComponent>;
  let mockAuthService: jasmine.SpyObj<AuthService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;

  beforeEach(async () => {
    mockAuthService = jasmine.createSpyObj('AuthService', ['register'], {
      authState$: of({ isLoading: false, user: null, isAuthenticated: false })
    });
    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockNotificationService = jasmine.createSpyObj('NotificationService', ['showSuccess', 'showError']);

    await TestBed.configureTestingModule({
      imports: [
        RegisterComponent,
        ReactiveFormsModule,
        NoopAnimationsModule
      ],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        { provide: Router, useValue: mockRouter },
        { provide: NotificationService, useValue: mockNotificationService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(RegisterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize form with empty values', () => {
    expect(component.registerForm.get('username')?.value).toBe('');
    expect(component.registerForm.get('email')?.value).toBe('');
    expect(component.registerForm.get('firstName')?.value).toBe('');
    expect(component.registerForm.get('lastName')?.value).toBe('');
    expect(component.registerForm.get('phone')?.value).toBe('');
    expect(component.registerForm.get('password')?.value).toBe('');
    expect(component.registerForm.get('confirmPassword')?.value).toBe('');
    expect(component.registerForm.get('acceptTerms')?.value).toBe(false);
  });

  it('should validate required fields', () => {
    const usernameControl = component.registerForm.get('username');
    const emailControl = component.registerForm.get('email');
    const passwordControl = component.registerForm.get('password');
    const confirmPasswordControl = component.registerForm.get('confirmPassword');
    const acceptTermsControl = component.registerForm.get('acceptTerms');

    expect(usernameControl?.hasError('required')).toBeTruthy();
    expect(emailControl?.hasError('required')).toBeTruthy();
    expect(passwordControl?.hasError('required')).toBeTruthy();
    expect(confirmPasswordControl?.hasError('required')).toBeTruthy();
    expect(acceptTermsControl?.hasError('required')).toBeTruthy();
  });

  it('should validate email format', () => {
    const emailControl = component.registerForm.get('email');
    emailControl?.setValue('invalid-email');
    expect(emailControl?.hasError('email')).toBeTruthy();

    emailControl?.setValue('valid@email.com');
    expect(emailControl?.hasError('email')).toBeFalsy();
  });

  it('should validate username pattern', () => {
    const usernameControl = component.registerForm.get('username');
    usernameControl?.setValue('ab');
    expect(usernameControl?.hasError('minlength')).toBeTruthy();

    usernameControl?.setValue('invalid-username!');
    expect(usernameControl?.hasError('pattern')).toBeTruthy();

    usernameControl?.setValue('valid_username123');
    expect(usernameControl?.hasError('pattern')).toBeFalsy();
  });

  it('should validate password requirements', () => {
    const passwordControl = component.registerForm.get('password');
    passwordControl?.setValue('weak');
    expect(passwordControl?.hasError('minlength')).toBeTruthy();

    passwordControl?.setValue('weakpassword');
    expect(passwordControl?.hasError('pattern')).toBeTruthy();

    passwordControl?.setValue('StrongPass123');
    expect(passwordControl?.hasError('pattern')).toBeFalsy();
  });

  it('should validate password confirmation', () => {
    component.registerForm.patchValue({
      password: 'StrongPass123',
      confirmPassword: 'DifferentPass123'
    });

    const confirmPasswordControl = component.registerForm.get('confirmPassword');
    expect(confirmPasswordControl?.hasError('passwordMismatch')).toBeTruthy();

    component.registerForm.patchValue({
      confirmPassword: 'StrongPass123'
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

  it('should submit form with valid data', () => {
    const registerData = {
      username: 'testuser',
      email: 'test@example.com',
      firstName: 'Test',
      lastName: 'User',
      phone: '0812345678',
      password: 'StrongPass123',
      confirmPassword: 'StrongPass123',
      acceptTerms: true
    };

    component.registerForm.patchValue(registerData);
    mockAuthService.register.and.returnValue(of({ message: 'Registration successful' }));

    component.onSubmit();

    expect(mockAuthService.register).toHaveBeenCalled();
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('สมัครสมาชิกสำเร็จ! กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชี');
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/auth/login']);
  });

  it('should handle registration error', () => {
    const registerData = {
      username: 'testuser',
      email: 'test@example.com',
      firstName: 'Test',
      lastName: 'User',
      phone: '0812345678',
      password: 'StrongPass123',
      confirmPassword: 'StrongPass123',
      acceptTerms: true
    };

    component.registerForm.patchValue(registerData);
    mockAuthService.register.and.returnValue(throwError(() => new Error('Registration failed')));

    spyOn(console, 'error');
    component.onSubmit();

    expect(mockAuthService.register).toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });

  it('should not submit form with invalid data', () => {
    component.onSubmit();
    expect(mockAuthService.register).not.toHaveBeenCalled();
  });
});
