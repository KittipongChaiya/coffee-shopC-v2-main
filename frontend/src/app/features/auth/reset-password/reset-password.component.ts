import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule, AbstractControl } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';

import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './reset-password.component.html',
  styleUrls: ['./reset-password.component.scss']
})
export class ResetPasswordComponent implements OnInit {
  resetPasswordForm: FormGroup;
  hidePassword = true;
  hideConfirmPassword = true;
  isLoading = false;
  resetToken = '';

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private notificationService: NotificationService
  ) {
    this.resetPasswordForm = this.createForm();
  }

  ngOnInit(): void {
    // Get reset token from query params
    this.resetToken = this.route.snapshot.queryParams['token'] || '';
    
    if (!this.resetToken) {
      this.notificationService.showError('ลิงก์รีเซ็ตรหัสผ่านไม่ถูกต้อง');
      this.router.navigate(['/auth/forgot-password']);
    }
  }

  private createForm(): FormGroup {
    return this.fb.group({
      newPassword: ['', [
        Validators.required,
        Validators.minLength(8),
        Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      ]],
      confirmNewPassword: ['', [Validators.required]]
    }, {
      validators: this.passwordMatchValidator
    });
  }

  private passwordMatchValidator(control: AbstractControl): {[key: string]: any} | null {
    const newPassword = control.get('newPassword');
    const confirmNewPassword = control.get('confirmNewPassword');

    if (newPassword && confirmNewPassword && newPassword.value !== confirmNewPassword.value) {
      confirmNewPassword.setErrors({ passwordMismatch: true });
      return { passwordMismatch: true };
    } else {
      if (confirmNewPassword?.hasError('passwordMismatch')) {
        confirmNewPassword.setErrors(null);
      }
      return null;
    }
  }

  onSubmit(): void {
    if (this.resetPasswordForm.valid && !this.isLoading && this.resetToken) {
      this.isLoading = true;
      
      const resetData = {
        token: this.resetToken,
        newPassword: this.resetPasswordForm.value.newPassword,
        confirmNewPassword: this.resetPasswordForm.value.confirmNewPassword
      };

      this.authService.resetPassword(resetData).subscribe({
        next: (response) => {
          this.notificationService.showSuccess('รีเซ็ตรหัสผ่านสำเร็จ! กรุณาเข้าสู่ระบบด้วยรหัสผ่านใหม่');
          this.router.navigate(['/auth/login']);
          this.isLoading = false;
        },
        error: (error) => {
          this.isLoading = false;
          // Error handling is done in the error interceptor
          console.error('Reset password error:', error);
        }
      });
    } else {
      // Mark all fields as touched to show validation errors
      Object.keys(this.resetPasswordForm.controls).forEach(key => {
        this.resetPasswordForm.get(key)?.markAsTouched();
      });
    }
  }
}
