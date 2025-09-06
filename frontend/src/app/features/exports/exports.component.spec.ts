import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialogModule } from '@angular/material/dialog';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { of, throwError } from 'rxjs';

import { ExportsComponent } from './exports.component';
import { ExportService } from '../../core/services/export.service';
import { NotificationService } from '../../core/services/notification.service';

describe('ExportsComponent', () => {
  let component: ExportsComponent;
  let fixture: ComponentFixture<ExportsComponent>;
  let mockExportService: jasmine.SpyObj<ExportService>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;

  const mockExportRequest = {
    id: 1,
    export_type: 'orders',
    format: 'pdf',
    status: 'completed',
    file_name: 'orders_export_2024.pdf',
    file_path: '/exports/orders_export_2024.pdf',
    file_size: 1024000,
    created_at: '2024-01-15T10:00:00Z',
    completed_at: '2024-01-15T10:05:00Z',
    expires_at: '2024-01-22T10:05:00Z',
    filters: { start_date: '2024-01-01', end_date: '2024-01-31' },
    error_message: null
  };

  const mockStatistics = {
    total_exports: 25,
    completed_exports: 20,
    processing_exports: 2,
    failed_exports: 3,
    total_file_size: 50000000
  };

  beforeEach(async () => {
    const exportServiceSpy = jasmine.createSpyObj('ExportService', [
      'getExportRequests',
      'getExportStatistics',
      'createExportRequest',
      'downloadExport',
      'deleteExportRequest'
    ]);

    const notificationServiceSpy = jasmine.createSpyObj('NotificationService', [
      'showSuccess',
      'showError',
      'showInfo'
    ]);

    await TestBed.configureTestingModule({
      imports: [
        ExportsComponent,
        NoopAnimationsModule,
        MatDialogModule,
        MatSnackBarModule
      ],
      providers: [
        { provide: ExportService, useValue: exportServiceSpy },
        { provide: NotificationService, useValue: notificationServiceSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ExportsComponent);
    component = fixture.componentInstance;
    mockExportService = TestBed.inject(ExportService) as jasmine.SpyObj<ExportService>;
    mockNotificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;

    // Setup default mock responses
    mockExportService.getExportRequests.and.returnValue(of({
      success: true,
      data: {
        exports: [mockExportRequest],
        pagination: { total: 1, page: 1, limit: 20 }
      }
    }));

    mockExportService.getExportStatistics.and.returnValue(of({
      success: true,
      data: mockStatistics
    }));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load exports on init', () => {
    component.ngOnInit();
    
    expect(mockExportService.getExportRequests).toHaveBeenCalled();
    expect(mockExportService.getExportStatistics).toHaveBeenCalled();
    expect(component.exports).toEqual([mockExportRequest]);
    expect(component.statistics).toEqual(mockStatistics);
  });

  it('should handle loading state correctly', () => {
    component.loadExports();
    
    expect(component.loading).toBe(true);
    
    // After the observable completes
    fixture.detectChanges();
    
    expect(component.loading).toBe(false);
  });

  it('should filter exports when filter changes', () => {
    component.statusFilter = 'completed';
    component.onFilterChange();
    
    expect(mockExportService.getExportRequests).toHaveBeenCalledWith(
      jasmine.objectContaining({
        status: 'completed',
        page: 1
      })
    );
  });

  it('should create quick export', () => {
    mockExportService.createExportRequest.and.returnValue(of({
      success: true,
      data: mockExportRequest
    }));

    component.quickExport('orders', 'pdf');
    
    expect(mockExportService.createExportRequest).toHaveBeenCalledWith({
      export_type: 'orders',
      format: 'pdf',
      filters: {}
    });
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('สร้างการส่งออกเรียบร้อย');
  });

  it('should download export file', () => {
    const mockBlob = new Blob(['test'], { type: 'application/pdf' });
    mockExportService.downloadExport.and.returnValue(of(mockBlob));
    
    // Mock URL.createObjectURL and document.createElement
    spyOn(window.URL, 'createObjectURL').and.returnValue('mock-url');
    spyOn(window.URL, 'revokeObjectURL');
    const mockLink = jasmine.createSpyObj('HTMLAnchorElement', ['click']);
    spyOn(document, 'createElement').and.returnValue(mockLink);

    component.downloadExport(mockExportRequest);
    
    expect(mockExportService.downloadExport).toHaveBeenCalledWith(mockExportRequest.id);
    expect(mockLink.href).toBe('mock-url');
    expect(mockLink.download).toBe(mockExportRequest.file_name);
    expect(mockLink.click).toHaveBeenCalled();
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ดาวน์โหลดไฟล์เรียบร้อย');
  });

  it('should delete export with confirmation', () => {
    spyOn(window, 'confirm').and.returnValue(true);
    mockExportService.deleteExportRequest.and.returnValue(of({
      success: true,
      data: null
    }));

    component.deleteExport(mockExportRequest.id);
    
    expect(window.confirm).toHaveBeenCalledWith('คุณต้องการลบการส่งออกนี้หรือไม่?');
    expect(mockExportService.deleteExportRequest).toHaveBeenCalledWith(mockExportRequest.id);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ลบการส่งออกเรียบร้อย');
  });

  it('should not delete export if not confirmed', () => {
    spyOn(window, 'confirm').and.returnValue(false);

    component.deleteExport(mockExportRequest.id);
    
    expect(mockExportService.deleteExportRequest).not.toHaveBeenCalled();
  });

  it('should handle export service errors', () => {
    mockExportService.getExportRequests.and.returnValue(
      throwError(() => new Error('Service error'))
    );

    component.loadExports();
    
    expect(component.loading).toBe(false);
    expect(mockNotificationService.showError).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการโหลดข้อมูลการส่งออก');
  });

  it('should format file size correctly', () => {
    expect(component.formatFileSize(0)).toBe('0 B');
    expect(component.formatFileSize(1024)).toBe('1 KB');
    expect(component.formatFileSize(1048576)).toBe('1 MB');
    expect(component.formatFileSize(1073741824)).toBe('1 GB');
  });

  it('should format date time correctly', () => {
    const dateString = '2024-01-15T10:30:00Z';
    const result = component.formatDateTime(dateString);
    
    expect(result).toContain('2024');
    expect(result).toContain('10:30');
  });

  it('should get correct status labels', () => {
    expect(component.getStatusLabel('pending')).toBe('รอดำเนินการ');
    expect(component.getStatusLabel('processing')).toBe('กำลังประมวลผล');
    expect(component.getStatusLabel('completed')).toBe('เสร็จสมบูรณ์');
    expect(component.getStatusLabel('failed')).toBe('ล้มเหลว');
  });

  it('should get correct type labels', () => {
    expect(component.getTypeLabel('orders')).toBe('คำสั่งซื้อ');
    expect(component.getTypeLabel('sales')).toBe('รายงานยอดขาย');
    expect(component.getTypeLabel('inventory')).toBe('สินค้าคงคลัง');
    expect(component.getTypeLabel('customers')).toBe('ข้อมูลลูกค้า');
    expect(component.getTypeLabel('products')).toBe('ข้อมูลสินค้า');
  });

  it('should determine download availability correctly', () => {
    const completedExport = { ...mockExportRequest, status: 'completed', file_path: '/path/to/file' };
    const processingExport = { ...mockExportRequest, status: 'processing', file_path: null };
    
    expect(component.canDownload(completedExport)).toBe(true);
    expect(component.canDownload(processingExport)).toBe(false);
  });

  it('should get filter chips from filters object', () => {
    const filters = {
      start_date: '2024-01-01',
      end_date: '2024-01-31',
      status: 'completed',
      category: 'beverages'
    };

    const chips = component.getFilterChips(filters);
    
    expect(chips).toContain('เริ่มต้น: 1/1/2024');
    expect(chips).toContain('สิ้นสุด: 31/1/2024');
    expect(chips).toContain('สถานะ: completed');
    expect(chips).toContain('หมวดหมู่: beverages');
  });

  it('should handle pagination correctly', () => {
    const pageEvent = {
      pageIndex: 1,
      pageSize: 50,
      length: 100
    };

    component.onPageChange(pageEvent);
    
    expect(component.currentPage).toBe(2);
    expect(component.pageSize).toBe(50);
    expect(mockExportService.getExportRequests).toHaveBeenCalledWith(
      jasmine.objectContaining({
        page: 2,
        limit: 50
      })
    );
  });

  it('should debounce search input', (done) => {
    component.searchQuery = 'test search';
    component.onSearchChange();
    
    // Should not call immediately
    expect(mockExportService.getExportRequests).toHaveBeenCalledTimes(1); // from ngOnInit
    
    // Should call after debounce delay
    setTimeout(() => {
      expect(mockExportService.getExportRequests).toHaveBeenCalledTimes(2);
      done();
    }, 600);
  });

  it('should cleanup subscriptions on destroy', () => {
    spyOn(component['destroy$'], 'next');
    spyOn(component['destroy$'], 'complete');
    spyOn(component['refreshInterval$'], 'next');
    spyOn(component['refreshInterval$'], 'complete');

    component.ngOnDestroy();
    
    expect(component['destroy$'].next).toHaveBeenCalled();
    expect(component['destroy$'].complete).toHaveBeenCalled();
    expect(component['refreshInterval$'].next).toHaveBeenCalled();
    expect(component['refreshInterval$'].complete).toHaveBeenCalled();
  });
});
