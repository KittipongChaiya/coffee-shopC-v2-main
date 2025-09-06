import { Injectable } from '@angular/core';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private defaultConfig: MatSnackBarConfig = {
    duration: 5000,
    horizontalPosition: 'right',
    verticalPosition: 'top',
    panelClass: []
  };

  constructor(private snackBar: MatSnackBar) {}

  // Show success notification
  showSuccess(message: string, action?: string, config?: MatSnackBarConfig): void {
    const successConfig = {
      ...this.defaultConfig,
      ...config,
      panelClass: ['success-snackbar', ...(config?.panelClass || [])]
    };

    this.snackBar.open(message, action || 'ปิด', successConfig);
  }

  // Show error notification
  showError(message: string, action?: string, config?: MatSnackBarConfig): void {
    const errorConfig = {
      ...this.defaultConfig,
      ...config,
      duration: 8000, // Show errors longer
      panelClass: ['error-snackbar', ...(config?.panelClass || [])]
    };

    this.snackBar.open(message, action || 'ปิด', errorConfig);
  }

  // Show warning notification
  showWarning(message: string, action?: string, config?: MatSnackBarConfig): void {
    const warningConfig = {
      ...this.defaultConfig,
      ...config,
      panelClass: ['warning-snackbar', ...(config?.panelClass || [])]
    };

    this.snackBar.open(message, action || 'ปิด', warningConfig);
  }

  // Show info notification
  showInfo(message: string, action?: string, config?: MatSnackBarConfig): void {
    const infoConfig = {
      ...this.defaultConfig,
      ...config,
      panelClass: ['info-snackbar', ...(config?.panelClass || [])]
    };

    this.snackBar.open(message, action || 'ปิด', infoConfig);
  }

  // Show custom notification
  show(message: string, action?: string, config?: MatSnackBarConfig): void {
    const customConfig = {
      ...this.defaultConfig,
      ...config
    };

    this.snackBar.open(message, action || 'ปิด', customConfig);
  }

  // Dismiss all notifications
  dismiss(): void {
    this.snackBar.dismiss();
  }
}
