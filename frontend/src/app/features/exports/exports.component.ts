import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { Subject, takeUntil, interval } from 'rxjs';
import { ExportService, ExportRequest, ExportStatistics } from '../../core/services/export.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-exports',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatSelectModule,
    MatTabsModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatProgressBarModule,
    MatPaginatorModule,
    MatDialogModule,
    MatTooltipModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatCheckboxModule
  ],
  templateUrl: './exports.component.html',
  styleUrls: ['./exports.component.scss']
})
export class ExportsComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  private refreshInterval$ = new Subject<void>();
  
  exports: ExportRequest[] = [];
  statistics: ExportStatistics | null = null;
  loading = false;
  
  // Filters
  statusFilter = '';
  typeFilter = '';
  formatFilter = '';
  searchQuery = '';
  
  // Pagination
  currentPage = 1;
  pageSize = 20;
  totalExports = 0;

  constructor(
    private exportService: ExportService,
    private notificationService: NotificationService,
    private dialog: MatDialog,
    private fb: FormBuilder
  ) {}

  ngOnInit(): void {
    this.loadExports();
    this.loadStatistics();
    this.startAutoRefresh();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.refreshInterval$.next();
    this.refreshInterval$.complete();
  }

  private startAutoRefresh(): void {
    // Auto refresh every 10 seconds for processing exports
    interval(10000)
      .pipe(takeUntil(this.refreshInterval$))
      .subscribe(() => {
        const hasProcessing = this.exports.some(exp => exp.status === 'processing');
        if (hasProcessing) {
          this.loadExports();
        }
      });
  }

  loadExports(): void {
    this.loading = true;
    
    const options = {
      page: this.currentPage,
      limit: this.pageSize,
      status: this.statusFilter || undefined,
      export_type: this.typeFilter || undefined,
      format: this.formatFilter || undefined,
      search: this.searchQuery || undefined
    };

    this.exportService.getExportRequests(options).subscribe({
      next: (response) => {
        this.loading = false;
        if (response.success) {
          this.exports = response.data.exports;
          this.totalExports = response.data.pagination?.total || this.exports.length;
        }
      },
      error: (error) => {
        this.loading = false;
        console.error('Error loading exports:', error);
        this.notificationService.showError('เกิดข้อผิดพลาดในการโหลดข้อมูลการส่งออก');
      }
    });
  }

  loadStatistics(): void {
    this.exportService.getExportStatistics().subscribe({
      next: (response) => {
        if (response.success) {
          this.statistics = response.data;
        }
      },
      error: (error) => {
        console.error('Error loading export statistics:', error);
      }
    });
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.loadExports();
  }

  onSearchChange(): void {
    // Debounce search
    setTimeout(() => {
      this.currentPage = 1;
      this.loadExports();
    }, 500);
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex + 1;
    this.pageSize = event.pageSize;
    this.loadExports();
  }

  openCreateExportDialog(): void {
    // Open create export dialog
    // Implementation would go here
  }

  quickExport(type: string, format: string): void {
    const exportData = {
      export_type: type,
      format: format,
      filters: {}
    };

    this.exportService.createExportRequest(exportData).subscribe({
      next: (response) => {
        if (response.success) {
          this.notificationService.showSuccess('สร้างการส่งออกเรียบร้อย');
          this.loadExports();
          this.loadStatistics();
        }
      },
      error: (error) => {
        console.error('Error creating export:', error);
        this.notificationService.showError('เกิดข้อผิดพลาดในการสร้างการส่งออก');
      }
    });
  }

  downloadExport(exportItem: ExportRequest): void {
    this.exportService.downloadExport(exportItem.id).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = exportItem.file_name;
        link.click();
        window.URL.revokeObjectURL(url);
        
        this.notificationService.showSuccess('ดาวน์โหลดไฟล์เรียบร้อย');
      },
      error: (error) => {
        console.error('Error downloading export:', error);
        this.notificationService.showError('เกิดข้อผิดพลาดในการดาวน์โหลด');
      }
    });
  }

  cancelExport(exportId: number): void {
    if (confirm('คุณต้องการยกเลิกการส่งออกนี้หรือไม่?')) {
      this.exportService.deleteExportRequest(exportId).subscribe({
        next: (response) => {
          if (response.success) {
            this.notificationService.showSuccess('ยกเลิกการส่งออกเรียบร้อย');
            this.loadExports();
            this.loadStatistics();
          }
        },
        error: (error) => {
          console.error('Error cancelling export:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการยกเลิก');
        }
      });
    }
  }

  retryExport(exportId: number): void {
    // Implementation for retry would go here
    this.notificationService.showInfo('ฟีเจอร์ลองใหม่จะพร้อมใช้งานเร็วๆ นี้');
  }

  deleteExport(exportId: number): void {
    if (confirm('คุณต้องการลบการส่งออกนี้หรือไม่?')) {
      this.exportService.deleteExportRequest(exportId).subscribe({
        next: (response) => {
          if (response.success) {
            this.exports = this.exports.filter(exp => exp.id !== exportId);
            this.totalExports--;
            this.notificationService.showSuccess('ลบการส่งออกเรียบร้อย');
            this.loadStatistics();
          }
        },
        error: (error) => {
          console.error('Error deleting export:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการลบการส่งออก');
        }
      });
    }
  }

  // Helper methods
  canDownload(exportItem: ExportRequest): boolean {
    return exportItem.status === 'completed' && exportItem.file_path;
  }

  formatFileSize(bytes: number): string {
    if (!bytes) return '0 B';
    
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  formatDateTime(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  getStatusLabel(status: string): string {
    const labels: { [key: string]: string } = {
      'pending': 'รอดำเนินการ',
      'processing': 'กำลังประมวลผล',
      'completed': 'เสร็จสมบูรณ์',
      'failed': 'ล้มเหลว'
    };
    return labels[status] || status;
  }

  getTypeLabel(type: string): string {
    const labels: { [key: string]: string } = {
      'orders': 'คำสั่งซื้อ',
      'sales': 'รายงานยอดขาย',
      'inventory': 'สินค้าคงคลัง',
      'customers': 'ข้อมูลลูกค้า',
      'products': 'ข้อมูลสินค้า'
    };
    return labels[type] || type;
  }

  getFilterChips(filters: any): string[] {
    const chips: string[] = [];
    
    if (filters.start_date) {
      chips.push(`เริ่มต้น: ${new Date(filters.start_date).toLocaleDateString('th-TH')}`);
    }
    
    if (filters.end_date) {
      chips.push(`สิ้นสุด: ${new Date(filters.end_date).toLocaleDateString('th-TH')}`);
    }
    
    if (filters.status) {
      chips.push(`สถานะ: ${filters.status}`);
    }
    
    if (filters.category) {
      chips.push(`หมวดหมู่: ${filters.category}`);
    }
    
    return chips;
  }
}
