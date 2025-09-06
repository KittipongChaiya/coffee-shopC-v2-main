import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';

import { NotificationService } from '../services/notification.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notificationService = inject(NotificationService);

  return next(req).pipe(
    catchError(error => {
      let errorMessage = 'เกิดข้อผิดพลาดที่ไม่คาดคิด';

      if (error.error) {
        if (typeof error.error === 'string') {
          errorMessage = error.error;
        } else if (error.error.message) {
          errorMessage = error.error.message;
        } else if (error.error.error) {
          errorMessage = error.error.error;
        }
      }

      // Handle specific HTTP status codes
      switch (error.status) {
        case 400:
          if (error.error?.errors && Array.isArray(error.error.errors)) {
            // Validation errors
            const validationErrors = error.error.errors
              .map((err: any) => err.message)
              .join(', ');
            errorMessage = `ข้อมูลไม่ถูกต้อง: ${validationErrors}`;
          } else {
            errorMessage = errorMessage || 'ข้อมูลที่ส่งไม่ถูกต้อง';
          }
          break;
        case 401:
          errorMessage = 'ไม่มีสิทธิ์เข้าถึง กรุณาเข้าสู่ระบบใหม่';
          break;
        case 403:
          errorMessage = 'ไม่มีสิทธิ์ในการดำเนินการนี้';
          break;
        case 404:
          errorMessage = 'ไม่พบข้อมูลที่ต้องการ';
          break;
        case 409:
          errorMessage = 'ข้อมูลซ้ำกับที่มีอยู่แล้ว';
          break;
        case 422:
          errorMessage = 'ข้อมูลไม่สามารถประมวลผลได้';
          break;
        case 429:
          errorMessage = 'คำขอมากเกินไป กรุณาลองใหม่ในภายหลัง';
          break;
        case 500:
          errorMessage = 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์';
          break;
        case 502:
          errorMessage = 'เซิร์ฟเวอร์ไม่สามารถเข้าถึงได้';
          break;
        case 503:
          errorMessage = 'เซิร์ฟเวอร์ไม่พร้อมให้บริการ';
          break;
        case 0:
          errorMessage = 'ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้';
          break;
        default:
          if (!errorMessage || errorMessage === 'เกิดข้อผิดพลาดที่ไม่คาดคิด') {
            errorMessage = `เกิดข้อผิดพลาด (${error.status})`;
          }
      }

      // Don't show notification for certain endpoints or status codes
      const skipNotification = 
        req.url.includes('/auth/refresh-token') ||
        error.status === 401; // Auth interceptor will handle 401s

      if (!skipNotification) {
        notificationService.showError(errorMessage);
      }

      return throwError(() => error);
    })
  );
};
