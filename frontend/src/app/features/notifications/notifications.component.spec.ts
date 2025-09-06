import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialogModule } from '@angular/material/dialog';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { of, throwError } from 'rxjs';

import { NotificationsComponent } from './notifications.component';
import { NotificationService } from '../../core/services/notification.service';

describe('NotificationsComponent', () => {
  let component: NotificationsComponent;
  let fixture: ComponentFixture<NotificationsComponent>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;

  const mockNotification = {
    id: 1,
    title: 'คำสั่งซื้อใหม่',
    message: 'มีคำสั่งซื้อใหม่จากลูกค้า John Doe',
    type: 'order',
    priority: 'high',
    is_read: false,
    created_at: '2024-01-15T10:00:00Z',
    action_url: '/orders/123',
    action_text: 'ดูคำสั่งซื้อ',
    data: {
      order_id: 123,
      customer_name: 'John Doe',
      amount: 250.00
    }
  };

  const mockStatistics = {
    total_notifications: 50,
    unread_notifications: 12,
    today_notifications: 8,
    important_notifications: 3
  };

  beforeEach(async () => {
    const notificationServiceSpy = jasmine.createSpyObj('NotificationService', [
      'getNotifications',
      'getNotificationStatistics',
      'markAsRead',
      'markAsUnread',
      'markAllAsRead',
      'deleteNotification',
      'showSuccess',
      'showError'
    ]);

    await TestBed.configureTestingModule({
      imports: [
        NotificationsComponent,
        NoopAnimationsModule,
        MatDialogModule,
        MatSnackBarModule
      ],
      providers: [
        { provide: NotificationService, useValue: notificationServiceSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(NotificationsComponent);
    component = fixture.componentInstance;
    mockNotificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;

    // Setup default mock responses
    mockNotificationService.getNotifications.and.returnValue(of({
      success: true,
      data: {
        notifications: [mockNotification],
        pagination: { total: 1, page: 1, limit: 20 }
      }
    }));

    mockNotificationService.getNotificationStatistics.and.returnValue(of({
      success: true,
      data: mockStatistics
    }));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load notifications on init', () => {
    component.ngOnInit();
    
    expect(mockNotificationService.getNotifications).toHaveBeenCalled();
    expect(mockNotificationService.getNotificationStatistics).toHaveBeenCalled();
    expect(component.notifications).toEqual([mockNotification]);
    expect(component.statistics).toEqual(mockStatistics);
  });

  it('should handle loading state correctly', () => {
    component.loadNotifications();
    
    expect(component.loading).toBe(true);
    
    // After the observable completes
    fixture.detectChanges();
    
    expect(component.loading).toBe(false);
  });

  it('should filter notifications when filter changes', () => {
    component.statusFilter = 'unread';
    component.onFilterChange();
    
    expect(mockNotificationService.getNotifications).toHaveBeenCalledWith(
      jasmine.objectContaining({
        status: 'unread',
        page: 1
      })
    );
  });

  it('should mark notification as read', () => {
    mockNotificationService.markAsRead.and.returnValue(of({
      success: true,
      data: null
    }));

    component.markAsRead(mockNotification);
    
    expect(mockNotificationService.markAsRead).toHaveBeenCalledWith(mockNotification.id);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ทำเครื่องหมายว่าอ่านแล้ว');
  });

  it('should mark notification as unread', () => {
    const readNotification = { ...mockNotification, is_read: true };
    mockNotificationService.markAsUnread.and.returnValue(of({
      success: true,
      data: null
    }));

    component.markAsUnread(readNotification);
    
    expect(mockNotificationService.markAsUnread).toHaveBeenCalledWith(readNotification.id);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ทำเครื่องหมายว่ายังไม่อ่าน');
  });

  it('should mark all notifications as read', () => {
    spyOn(window, 'confirm').and.returnValue(true);
    mockNotificationService.markAllAsRead.and.returnValue(of({
      success: true,
      data: null
    }));

    component.markAllAsRead();
    
    expect(window.confirm).toHaveBeenCalledWith('คุณต้องการทำเครื่องหมายการแจ้งเตือนทั้งหมดว่าอ่านแล้วหรือไม่?');
    expect(mockNotificationService.markAllAsRead).toHaveBeenCalled();
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ทำเครื่องหมายทั้งหมดว่าอ่านแล้ว');
  });

  it('should delete notification with confirmation', () => {
    spyOn(window, 'confirm').and.returnValue(true);
    mockNotificationService.deleteNotification.and.returnValue(of({
      success: true,
      data: null
    }));

    component.deleteNotification(mockNotification);
    
    expect(window.confirm).toHaveBeenCalledWith('คุณต้องการลบการแจ้งเตือนนี้หรือไม่?');
    expect(mockNotificationService.deleteNotification).toHaveBeenCalledWith(mockNotification.id);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ลบการแจ้งเตือนเรียบร้อย');
  });

  it('should not delete notification when cancelled', () => {
    spyOn(window, 'confirm').and.returnValue(false);

    component.deleteNotification(mockNotification);
    
    expect(mockNotificationService.deleteNotification).not.toHaveBeenCalled();
  });

  it('should get correct type icons', () => {
    expect(component.getTypeIcon('order')).toBe('shopping_cart');
    expect(component.getTypeIcon('system')).toBe('settings');
    expect(component.getTypeIcon('promotion')).toBe('local_offer');
    expect(component.getTypeIcon('inventory')).toBe('inventory');
    expect(component.getTypeIcon('payment')).toBe('payment');
    expect(component.getTypeIcon('unknown')).toBe('notifications');
  });

  it('should get correct type labels', () => {
    expect(component.getTypeLabel('order')).toBe('คำสั่งซื้อ');
    expect(component.getTypeLabel('system')).toBe('ระบบ');
    expect(component.getTypeLabel('promotion')).toBe('โปรโมชั่น');
    expect(component.getTypeLabel('inventory')).toBe('สต็อก');
    expect(component.getTypeLabel('payment')).toBe('การชำระเงิน');
  });

  it('should get correct priority labels', () => {
    expect(component.getPriorityLabel('low')).toBe('ต่ำ');
    expect(component.getPriorityLabel('medium')).toBe('ปกติ');
    expect(component.getPriorityLabel('high')).toBe('สูง');
    expect(component.getPriorityLabel('urgent')).toBe('เร่งด่วน');
  });

  it('should format currency correctly', () => {
    expect(component.formatCurrency(1000)).toContain('1,000');
    expect(component.formatCurrency(1000)).toContain('฿');
  });

  it('should format relative time correctly', () => {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    
    const result = component.formatRelativeTime(oneHourAgo.toISOString());
    
    expect(result).toContain('ชั่วโมง');
  });

  it('should handle notification action', () => {
    spyOn(component, 'markAsRead');
    const mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    
    // Mock router injection
    (component as any).router = mockRouter;

    component.handleNotificationAction(mockNotification);
    
    expect(component.markAsRead).toHaveBeenCalledWith(mockNotification);
    expect(mockRouter.navigate).toHaveBeenCalledWith([mockNotification.action_url]);
  });

  it('should handle notification service errors', () => {
    mockNotificationService.getNotifications.and.returnValue(
      throwError(() => new Error('Service error'))
    );

    component.loadNotifications();
    
    expect(component.loading).toBe(false);
    expect(mockNotificationService.showError).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการโหลดการแจ้งเตือน');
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
    expect(mockNotificationService.getNotifications).toHaveBeenCalledWith(
      jasmine.objectContaining({
        page: 2,
        limit: 50
      })
    );
  });

  it('should calculate unread count correctly', () => {
    component.notifications = [
      { ...mockNotification, is_read: false },
      { ...mockNotification, id: 2, is_read: true },
      { ...mockNotification, id: 3, is_read: false }
    ];
    
    expect(component.unreadCount).toBe(2);
  });

  it('should debounce search input', (done) => {
    component.searchQuery = 'คำสั่งซื้อ';
    component.onSearchChange();
    
    // Should not call immediately
    expect(mockNotificationService.getNotifications).toHaveBeenCalledTimes(1); // from ngOnInit
    
    // Should call after debounce delay
    setTimeout(() => {
      expect(mockNotificationService.getNotifications).toHaveBeenCalledTimes(2);
      done();
    }, 600);
  });

  it('should handle multiple filter changes', () => {
    component.statusFilter = 'unread';
    component.typeFilter = 'order';
    component.priorityFilter = 'high';
    component.onFilterChange();
    
    expect(mockNotificationService.getNotifications).toHaveBeenCalledWith(
      jasmine.objectContaining({
        status: 'unread',
        type: 'order',
        priority: 'high',
        page: 1
      })
    );
  });

  it('should cleanup subscriptions on destroy', () => {
    spyOn(component['destroy$'], 'next');
    spyOn(component['destroy$'], 'complete');

    component.ngOnDestroy();
    
    expect(component['destroy$'].next).toHaveBeenCalled();
    expect(component['destroy$'].complete).toHaveBeenCalled();
  });

  it('should handle mark as read error', () => {
    mockNotificationService.markAsRead.and.returnValue(
      throwError(() => new Error('Mark as read failed'))
    );

    component.markAsRead(mockNotification);
    
    expect(mockNotificationService.showError).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการทำเครื่องหมาย');
  });

  it('should handle delete notification error', () => {
    spyOn(window, 'confirm').and.returnValue(true);
    mockNotificationService.deleteNotification.and.returnValue(
      throwError(() => new Error('Delete failed'))
    );

    component.deleteNotification(mockNotification);
    
    expect(mockNotificationService.showError).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการลบการแจ้งเตือน');
  });
});
