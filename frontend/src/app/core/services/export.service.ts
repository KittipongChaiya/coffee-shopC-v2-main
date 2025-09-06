import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ExportRequest {
  id: number;
  user_id: number;
  export_type: 'sales_report' | 'inventory_report' | 'customer_report' | 'order_report';
  format: 'pdf' | 'excel' | 'csv';
  parameters?: any;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  file_path?: string;
  file_size?: number;
  download_count: number;
  expires_at?: string;
  error_message?: string;
  user_email?: string;
  created_at: string;
  updated_at: string;
}

export interface ExportStatistics {
  total_requests: number;
  completed_requests: number;
  failed_requests: number;
  pending_requests: number;
  success_rate: number;
  export_types: {
    sales_report: number;
    inventory_report: number;
    customer_report: number;
    order_report: number;
  };
  formats: {
    pdf: number;
    excel: number;
    csv: number;
  };
  total_downloads: number;
  avg_file_size: number;
}

export interface CreateExportRequest {
  export_type: string;
  format: string;
  parameters?: {
    start_date?: string;
    end_date?: string;
    group_by?: 'day' | 'week' | 'month' | 'year';
    status?: string;
    product_id?: number;
    customer_id?: number;
    category_id?: number;
  };
}

@Injectable({
  providedIn: 'root'
})
export class ExportService {
  private apiUrl = `${environment.apiUrl}/exports`;
  private exportRequestsSubject = new BehaviorSubject<ExportRequest[]>([]);
  
  public exportRequests$ = this.exportRequestsSubject.asObservable();

  constructor(private http: HttpClient) {}

  // สร้างคำขอ export ใหม่
  createExportRequest(request: CreateExportRequest): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/request`, request);
  }

  // ดึงคำขอ export ของผู้ใช้
  getUserExportRequests(options: {
    page?: number;
    limit?: number;
    status?: string;
  } = {}): Observable<any> {
    let params = new HttpParams();
    
    if (options.page) params = params.set('page', options.page.toString());
    if (options.limit) params = params.set('limit', options.limit.toString());
    if (options.status) params = params.set('status', options.status);

    return this.http.get<any>(`${this.apiUrl}/my-requests`, { params });
  }

  // รีเฟรชคำขอ export และอัปเดต BehaviorSubject
  refreshExportRequests(): void {
    this.getUserExportRequests({ limit: 50 }).subscribe({
      next: (response) => {
        if (response.success) {
          this.exportRequestsSubject.next(response.data.requests);
        }
      },
      error: (error) => {
        console.error('Error refreshing export requests:', error);
      }
    });
  }

  // ดาวน์โหลดไฟล์ export
  downloadExportFile(requestId: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/download/${requestId}`, {
      responseType: 'blob'
    });
  }

  // ลบคำขอ export
  deleteExportRequest(requestId: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/requests/${requestId}`);
  }

  // ดึงสถิติการ export (Admin)
  getExportStatistics(days: number = 30): Observable<any> {
    const params = new HttpParams().set('days', days.toString());
    return this.http.get<any>(`${this.apiUrl}/admin/statistics`, { params });
  }

  // ดึงคำขอ export ที่ล้มเหลว (Admin)
  getFailedRequests(options: {
    page?: number;
    limit?: number;
  } = {}): Observable<any> {
    let params = new HttpParams();
    
    if (options.page) params = params.set('page', options.page.toString());
    if (options.limit) params = params.set('limit', options.limit.toString());

    return this.http.get<any>(`${this.apiUrl}/admin/failed-requests`, { params });
  }

  // ทำความสะอาดไฟล์ที่หมดอายุ (Admin)
  cleanExpiredFiles(): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/admin/cleanup`);
  }

  // Helper methods สำหรับการจัดการข้อมูล
  getExportTypeDisplayName(type: string): string {
    const typeNames: { [key: string]: string } = {
      'sales_report': 'รายงานยอดขาย',
      'inventory_report': 'รายงานสต็อกสินค้า',
      'customer_report': 'รายงานลูกค้า',
      'order_report': 'รายงานคำสั่งซื้อ'
    };
    return typeNames[type] || type;
  }

  getFormatDisplayName(format: string): string {
    const formatNames: { [key: string]: string } = {
      'pdf': 'PDF',
      'excel': 'Excel',
      'csv': 'CSV'
    };
    return formatNames[format] || format;
  }

  getStatusDisplayName(status: string): string {
    const statusNames: { [key: string]: string } = {
      'pending': 'รอดำเนินการ',
      'processing': 'กำลังประมวลผล',
      'completed': 'เสร็จสิ้น',
      'failed': 'ล้มเหลว'
    };
    return statusNames[status] || status;
  }

  getStatusColor(status: string): string {
    const statusColors: { [key: string]: string } = {
      'pending': 'orange',
      'processing': 'blue',
      'completed': 'green',
      'failed': 'red'
    };
    return statusColors[status] || 'gray';
  }

  getStatusIcon(status: string): string {
    const statusIcons: { [key: string]: string } = {
      'pending': 'schedule',
      'processing': 'sync',
      'completed': 'check_circle',
      'failed': 'error'
    };
    return statusIcons[status] || 'help';
  }

  isCompleted(request: ExportRequest): boolean {
    return request.status === 'completed';
  }

  isFailed(request: ExportRequest): boolean {
    return request.status === 'failed';
  }

  isPending(request: ExportRequest): boolean {
    return ['pending', 'processing'].includes(request.status);
  }

  isExpired(request: ExportRequest): boolean {
    if (!request.expires_at) return false;
    return new Date(request.expires_at) < new Date();
  }

  canDownload(request: ExportRequest): boolean {
    return this.isCompleted(request) && !this.isExpired(request);
  }

  canDelete(request: ExportRequest): boolean {
    return !this.isPending(request);
  }

  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  getTimeRemaining(expiresAt: string): string {
    const now = new Date();
    const expires = new Date(expiresAt);
    const diffMs = expires.getTime() - now.getTime();
    
    if (diffMs <= 0) {
      return 'หมดอายุแล้ว';
    }
    
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    
    if (diffDays > 0) {
      return `เหลือ ${diffDays} วัน`;
    } else if (diffHours > 0) {
      return `เหลือ ${diffHours} ชั่วโมง`;
    } else if (diffMinutes > 0) {
      return `เหลือ ${diffMinutes} นาที`;
    } else {
      return 'กำลังจะหมดอายุ';
    }
  }

  getCreatedTimeAgo(createdAt: string): string {
    const now = new Date();
    const created = new Date(createdAt);
    const diffMs = now.getTime() - created.getTime();
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    
    if (diffMinutes < 1) {
      return 'เพิ่งสร้าง';
    } else if (diffMinutes < 60) {
      return `${diffMinutes} นาทีที่แล้ว`;
    } else if (diffMinutes < 1440) {
      const diffHours = Math.floor(diffMinutes / 60);
      return `${diffHours} ชั่วโมงที่แล้ว`;
    } else {
      const diffDays = Math.floor(diffMinutes / 1440);
      return `${diffDays} วันที่แล้ว`;
    }
  }

  // สร้างชื่อไฟล์สำหรับดาวน์โหลด
  generateDownloadFileName(request: ExportRequest): string {
    const timestamp = new Date().toISOString().slice(0, 10);
    const typeName = this.getExportTypeDisplayName(request.export_type).replace(/\s+/g, '_');
    return `${typeName}_${timestamp}.${request.format}`;
  }

  // ตรวจสอบพารามิเตอร์การ export
  validateExportParameters(exportType: string, parameters: any): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    
    if (!exportType) {
      errors.push('ประเภทรายงานเป็นข้อมูลที่จำเป็น');
    }
    
    if (parameters?.start_date && parameters?.end_date) {
      const startDate = new Date(parameters.start_date);
      const endDate = new Date(parameters.end_date);
      
      if (startDate > endDate) {
        errors.push('วันที่เริ่มต้นต้องไม่เกินวันที่สิ้นสุด');
      }
      
      const diffMs = endDate.getTime() - startDate.getTime();
      const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      
      if (diffDays > 365) {
        errors.push('ช่วงเวลาไม่ควรเกิน 365 วัน');
      }
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  // สร้างพารามิเตอร์เริ่มต้นสำหรับแต่ละประเภทรายงาน
  getDefaultParameters(exportType: string): any {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30); // 30 วันที่แล้ว
    
    const baseParams = {
      start_date: startDate.toISOString().slice(0, 10),
      end_date: endDate.toISOString().slice(0, 10)
    };
    
    switch (exportType) {
      case 'sales_report':
        return {
          ...baseParams,
          group_by: 'day'
        };
      case 'order_report':
        return {
          ...baseParams,
          status: 'completed'
        };
      case 'inventory_report':
        return {};
      case 'customer_report':
        return baseParams;
      default:
        return baseParams;
    }
  }

  // อัปเดต local state
  addExportRequest(request: ExportRequest): void {
    const currentRequests = this.exportRequestsSubject.value;
    this.exportRequestsSubject.next([request, ...currentRequests]);
  }

  updateExportRequest(requestId: number, updates: Partial<ExportRequest>): void {
    const currentRequests = this.exportRequestsSubject.value;
    const updatedRequests = currentRequests.map(request =>
      request.id === requestId ? { ...request, ...updates } : request
    );
    this.exportRequestsSubject.next(updatedRequests);
  }

  removeExportRequest(requestId: number): void {
    const currentRequests = this.exportRequestsSubject.value;
    this.exportRequestsSubject.next(
      currentRequests.filter(request => request.id !== requestId)
    );
  }

  // เริ่มต้น service
  initialize(): void {
    this.refreshExportRequests();
  }

  // หยุดการทำงาน service
  destroy(): void {
    this.exportRequestsSubject.complete();
  }
}
