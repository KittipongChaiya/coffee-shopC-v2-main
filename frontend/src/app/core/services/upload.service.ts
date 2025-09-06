import { Injectable } from '@angular/core';
import { HttpClient, HttpEvent, HttpEventType, HttpProgressEvent } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface UploadResponse {
  success: boolean;
  message: string;
  data: {
    filename: string;
    originalName: string;
    size: number;
    type: string;
    urls: {
      thumbnail: string;
      medium: string;
      large: string;
      original: string;
    };
  };
}

export interface ImageInfo {
  filename: string;
  size: number;
  width: number;
  height: number;
  format: string;
  created: string;
  modified: string;
  url: string;
}

export interface ImageListResponse {
  success: boolean;
  message: string;
  data: ImageInfo[];
  pagination: {
    current_page: number;
    per_page: number;
    total_items: number;
    total_pages: number;
  };
}

export interface UploadProgress {
  progress: number;
  status: 'uploading' | 'processing' | 'completed' | 'error';
  message?: string;
}

@Injectable({
  providedIn: 'root'
})
export class UploadService {
  private apiUrl = `${environment.apiUrl}/upload`;
  private uploadProgressSubject = new BehaviorSubject<UploadProgress | null>(null);
  public uploadProgress$ = this.uploadProgressSubject.asObservable();

  constructor(private http: HttpClient) {}

  // Upload image for categories or products
  uploadImage(file: File, type: 'categories' | 'products'): Observable<UploadResponse> {
    const formData = new FormData();
    formData.append('image', file);

    return this.http.post<UploadResponse>(`${this.apiUrl}/${type}`, formData, {
      reportProgress: true,
      observe: 'events'
    }).pipe(
      map((event: HttpEvent<UploadResponse>) => {
        switch (event.type) {
          case HttpEventType.UploadProgress:
            if (event.total) {
              const progress = Math.round(100 * event.loaded / event.total);
              this.uploadProgressSubject.next({
                progress,
                status: 'uploading',
                message: `กำลังอัปโหลด... ${progress}%`
              });
            }
            return null as any;

          case HttpEventType.Response:
            this.uploadProgressSubject.next({
              progress: 100,
              status: 'completed',
              message: 'อัปโหลดสำเร็จ'
            });
            return event.body!;

          default:
            return null as any;
        }
      }),
      tap({
        error: (error) => {
          this.uploadProgressSubject.next({
            progress: 0,
            status: 'error',
            message: 'เกิดข้อผิดพลาดในการอัปโหลด'
          });
        }
      })
    );
  }

  // Delete image
  deleteImage(filename: string, type: 'categories' | 'products'): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${type}/${filename}`);
  }

  // Get image info
  getImageInfo(filename: string, type: 'categories' | 'products'): Observable<{ success: boolean; data: ImageInfo }> {
    return this.http.get<{ success: boolean; data: ImageInfo }>(`${this.apiUrl}/${type}/${filename}/info`);
  }

  // List images
  listImages(type: 'categories' | 'products', page = 1, limit = 20): Observable<ImageListResponse> {
    return this.http.get<ImageListResponse>(`${this.apiUrl}/${type}/list?page=${page}&limit=${limit}`);
  }

  // Cleanup unused images
  cleanupImages(type: 'categories' | 'products'): Observable<any> {
    return this.http.post(`${this.apiUrl}/${type}/cleanup`, {});
  }

  // Validate file before upload
  validateFile(file: File): string[] {
    const errors: string[] = [];
    const maxSize = 5 * 1024 * 1024; // 5MB
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];

    if (!file) {
      errors.push('กรุณาเลือกไฟล์');
      return errors;
    }

    if (file.size > maxSize) {
      errors.push('ขนาดไฟล์ต้องไม่เกิน 5MB');
    }

    if (!allowedTypes.includes(file.type)) {
      errors.push('รองรับเฉพาะไฟล์รูปภาพ (JPEG, PNG, GIF, WebP)');
    }

    return errors;
  }

  // Reset upload progress
  resetProgress(): void {
    this.uploadProgressSubject.next(null);
  }

  // Get current upload progress
  getCurrentProgress(): UploadProgress | null {
    return this.uploadProgressSubject.value;
  }

  // Create image preview URL
  createPreviewUrl(file: File): string {
    return URL.createObjectURL(file);
  }

  // Revoke preview URL to free memory
  revokePreviewUrl(url: string): void {
    URL.revokeObjectURL(url);
  }

  // Resize image before upload (client-side)
  resizeImage(file: File, maxWidth: number, maxHeight: number, quality = 0.8): Promise<File> {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        // Calculate new dimensions
        let { width, height } = img;
        
        if (width > height) {
          if (width > maxWidth) {
            height = (height * maxWidth) / width;
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = (width * maxHeight) / height;
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;

        // Draw and compress
        ctx?.drawImage(img, 0, 0, width, height);
        
        canvas.toBlob(
          (blob) => {
            if (blob) {
              const resizedFile = new File([blob], file.name, {
                type: file.type,
                lastModified: Date.now()
              });
              resolve(resizedFile);
            } else {
              reject(new Error('Failed to resize image'));
            }
          },
          file.type,
          quality
        );
      };

      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = URL.createObjectURL(file);
    });
  }

  // Convert file to base64
  fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  }

  // Get file extension
  getFileExtension(filename: string): string {
    return filename.split('.').pop()?.toLowerCase() || '';
  }

  // Format file size
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  // Check if file is image
  isImageFile(file: File): boolean {
    return file.type.startsWith('image/');
  }

  // Generate thumbnail URL
  getThumbnailUrl(imageUrl: string): string {
    if (!imageUrl) return '';
    
    // If it's already a thumbnail URL, return as is
    if (imageUrl.includes('-thumbnail.')) {
      return imageUrl;
    }
    
    // Replace the filename with thumbnail version
    const parts = imageUrl.split('.');
    if (parts.length > 1) {
      const extension = parts.pop();
      const baseName = parts.join('.');
      return `${baseName}-thumbnail.webp`;
    }
    
    return imageUrl;
  }

  // Generate medium size URL
  getMediumUrl(imageUrl: string): string {
    if (!imageUrl) return '';
    
    if (imageUrl.includes('-medium.')) {
      return imageUrl;
    }
    
    const parts = imageUrl.split('.');
    if (parts.length > 1) {
      const extension = parts.pop();
      const baseName = parts.join('.');
      return `${baseName}-medium.webp`;
    }
    
    return imageUrl;
  }

  // Generate large size URL
  getLargeUrl(imageUrl: string): string {
    if (!imageUrl) return '';
    
    if (imageUrl.includes('-large.')) {
      return imageUrl;
    }
    
    const parts = imageUrl.split('.');
    if (parts.length > 1) {
      const extension = parts.pop();
      const baseName = parts.join('.');
      return `${baseName}-large.webp`;
    }
    
    return imageUrl;
  }

  // Get full image URL with base URL
  getFullImageUrl(relativePath: string): string {
    if (!relativePath) return '';
    
    if (relativePath.startsWith('http')) {
      return relativePath;
    }
    
    return `${environment.apiUrl.replace('/api', '')}${relativePath}`;
  }
}
