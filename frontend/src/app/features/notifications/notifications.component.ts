import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatBadgeModule } from '@angular/material/badge';
import { MatTabsModule } from '@angular/material/tabs';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Subject, takeUntil } from 'rxjs';
import { AdvancedNotificationService, Notification, NotificationStatistics } from '../../core/services/advanced-notification.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatBadgeModule,
    MatTabsModule,
    MatMenuModule,
    MatProgressSpinnerModule,
    MatPaginatorModule,
    MatChipsModule,
    MatTooltipModule
  ],
  template: `
    <div class="notifications-container">
      <!-- Header -->
      <div class="notifications-header">
        <h1 class="page-title">
          <mat-icon>notifications</mat-icon>
          การแจ้งเตือน
          <mat-chip-set *ngIf="unreadCount > 0">
            <mat-chip color="warn">{{ unreadCount }} ยังไม่อ่าน</mat-chip>
          </mat-chip-set>
        </h1>
        
        <div class="header-actions">
          <button mat-raised-button color="primary" 
                  (click)="markAllAsRead()" 
                  [disabled]="unreadCount === 0">
            <mat-icon>done_all</mat-icon>
            อ่านทั้งหมด
          </button>
          
          <button mat-icon-button [matMenuTriggerFor]="filterMenu">
            <mat-icon>filter_list</mat-icon>
          </button>
          
          <mat-menu #filterMenu="matMenu">
            <button mat-menu-item (click)="filterByType('')">
              <mat-icon>list</mat-icon>
              ทั้งหมด
            </button>
            <button mat-menu-item (click)="filterByType('order')">
              <mat-icon>shopping_cart</mat-icon>
              คำสั่งซื้อ
            </button>
            <button mat-menu-item (click)="filterByType('promotion')">
              <mat-icon>local_offer</mat-icon>
              โปรโมชั่น
            </button>
            <button mat-menu-item (click)="filterByType('system')">
              <mat-icon>settings</mat-icon>
              ระบบ
            </button>
            <button mat-menu-item (click)="filterByType('payment')">
              <mat-icon>payment</mat-icon>
              การชำระเงิน
            </button>
          </mat-menu>
        </div>
      </div>

      <!-- Statistics Cards -->
      <div class="stats-grid" *ngIf="statistics">
        <mat-card class="stat-card">
          <mat-card-content>
            <div class="stat-content">
              <mat-icon class="stat-icon total">notifications</mat-icon>
              <div class="stat-info">
                <div class="stat-value">{{ statistics.total_notifications }}</div>
                <div class="stat-label">การแจ้งเตือนทั้งหมด</div>
              </div>
            </div>
          </mat-card-content>
        </mat-card>

        <mat-card class="stat-card">
          <mat-card-content>
            <div class="stat-content">
              <mat-icon class="stat-icon unread">mark_email_unread</mat-icon>
              <div class="stat-info">
                <div class="stat-value">{{ statistics.unread_notifications }}</div>
                <div class="stat-label">ยังไม่อ่าน</div>
              </div>
            </div>
          </mat-card-content>
        </mat-card>

        <mat-card class="stat-card">
          <mat-card-content>
            <div class="stat-content">
              <mat-icon class="stat-icon urgent">priority_high</mat-icon>
              <div class="stat-info">
                <div class="stat-value">{{ statistics.urgent_notifications }}</div>
                <div class="stat-label">ด่วน</div>
              </div>
            </div>
          </mat-card-content>
        </mat-card>

        <mat-card class="stat-card">
          <mat-card-content>
            <div class="stat-content">
              <mat-icon class="stat-icon orders">shopping_cart</mat-icon>
              <div class="stat-info">
                <div class="stat-value">{{ statistics.order_notifications }}</div>
                <div class="stat-label">คำสั่งซื้อ</div>
              </div>
            </div>
          </mat-card-content>
        </mat-card>
      </div>

      <!-- Tabs -->
      <mat-tab-group [(selectedIndex)]="selectedTabIndex" (selectedTabChange)="onTabChange($event)">
        <mat-tab label="ทั้งหมด">
          <div class="tab-content">
            <div class="notifications-list">
              <div *ngIf="loading" class="loading-container">
                <mat-spinner></mat-spinner>
                <p>กำลังโหลดการแจ้งเตือน...</p>
              </div>

              <div *ngIf="!loading && notifications.length === 0" class="empty-state">
                <mat-icon>notifications_none</mat-icon>
                <h3>ไม่มีการแจ้งเตือน</h3>
                <p>คุณไม่มีการแจ้งเตือนในขณะนี้</p>
              </div>

              <mat-card *ngFor="let notification of notifications" 
                       class="notification-card"
                       [class.unread]="!notification.is_read"
                       [class.urgent]="notification.priority === 'urgent'"
                       [class.high]="notification.priority === 'high'">
                <mat-card-content>
                  <div class="notification-content">
                    <div class="notification-icon">
                      <mat-icon [class]="getNotificationIconClass(notification.type)">
                        {{ getNotificationIcon(notification.type) }}
                      </mat-icon>
                    </div>

                    <div class="notification-body">
                      <div class="notification-header">
                        <h4 class="notification-title">{{ notification.title }}</h4>
                        <div class="notification-meta">
                          <mat-chip class="priority-chip" 
                                   [class]="'priority-' + notification.priority">
                            {{ getPriorityLabel(notification.priority) }}
                          </mat-chip>
                          <span class="notification-time">{{ getTimeAgo(notification.created_at) }}</span>
                        </div>
                      </div>

                      <p class="notification-message">{{ notification.message }}</p>

                      <div class="notification-footer" *ngIf="notification.related_name">
                        <mat-chip class="related-chip">
                          <mat-icon>link</mat-icon>
                          {{ notification.related_name }}
                        </mat-chip>
                      </div>
                    </div>

                    <div class="notification-actions">
                      <button mat-icon-button 
                              *ngIf="!notification.is_read"
                              (click)="markAsRead(notification.id)"
                              matTooltip="ทำเครื่องหมายว่าอ่านแล้ว">
                        <mat-icon>done</mat-icon>
                      </button>

                      <button mat-icon-button 
                              (click)="deleteNotification(notification.id)"
                              matTooltip="ลบการแจ้งเตือน"
                              color="warn">
                        <mat-icon>delete</mat-icon>
                      </button>
                    </div>
                  </div>
                </mat-card-content>
              </mat-card>
            </div>

            <!-- Pagination -->
            <mat-paginator *ngIf="totalNotifications > pageSize"
                          [length]="totalNotifications"
                          [pageSize]="pageSize"
                          [pageSizeOptions]="[10, 20, 50]"
                          (page)="onPageChange($event)"
                          showFirstLastButtons>
            </mat-paginator>
          </div>
        </mat-tab>

        <mat-tab label="ยังไม่อ่าน" [disabled]="unreadCount === 0">
          <div class="tab-content">
            <!-- Similar structure for unread notifications -->
          </div>
        </mat-tab>
      </mat-tab-group>
    </div>
  `,
  styleUrls: ['./notifications.component.scss']
})
export class NotificationsComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  notifications: Notification[] = [];
  statistics: NotificationStatistics | null = null;
  unreadCount = 0;
  loading = false;
  selectedTabIndex = 0;
  currentFilter = '';
  
  // Pagination
  currentPage = 1;
  pageSize = 20;
  totalNotifications = 0;

  constructor(
    private advancedNotificationService: AdvancedNotificationService,
    private notificationService: NotificationService
  ) {}

  ngOnInit(): void {
    this.initializeNotifications();
    this.loadStatistics();
    this.subscribeToNotifications();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initializeNotifications(): void {
    this.advancedNotificationService.initialize();
  }

  private subscribeToNotifications(): void {
    // Subscribe to notifications updates
    this.advancedNotificationService.notifications$
      .pipe(takeUntil(this.destroy$))
      .subscribe(notifications => {
        this.notifications = notifications;
        this.totalNotifications = notifications.length;
      });

    // Subscribe to unread count updates
    this.advancedNotificationService.unreadCount$
      .pipe(takeUntil(this.destroy$))
      .subscribe(count => {
        this.unreadCount = count;
      });
  }

  private loadStatistics(): void {
    this.advancedNotificationService.getStatistics(30).subscribe({
      next: (response) => {
        if (response.success) {
          this.statistics = response.data;
        }
      },
      error: (error) => {
        console.error('Error loading notification statistics:', error);
        this.notificationService.showError('เกิดข้อผิดพลาดในการโหลดสถิติการแจ้งเตือน');
      }
    });
  }

  loadNotifications(): void {
    this.loading = true;
    
    const options = {
      page: this.currentPage,
      limit: this.pageSize,
      type: this.currentFilter || undefined,
      unread_only: this.selectedTabIndex === 1
    };

    this.advancedNotificationService.getNotifications(options).subscribe({
      next: (response) => {
        this.loading = false;
        if (response.success) {
          this.notifications = response.data.notifications;
          this.totalNotifications = response.data.pagination?.total || this.notifications.length;
        }
      },
      error: (error) => {
        this.loading = false;
        console.error('Error loading notifications:', error);
        this.notificationService.showError('เกิดข้อผิดพลาดในการโหลดการแจ้งเตือน');
      }
    });
  }

  markAsRead(notificationId: number): void {
    this.advancedNotificationService.markAsRead(notificationId).subscribe({
      next: (response) => {
        if (response.success) {
          this.advancedNotificationService.markNotificationAsRead(notificationId);
          this.notificationService.showSuccess('ทำเครื่องหมายอ่านแล้วเรียบร้อย');
        }
      },
      error: (error) => {
        console.error('Error marking notification as read:', error);
        this.notificationService.showError('เกิดข้อผิดพลาดในการทำเครื่องหมาย');
      }
    });
  }

  markAllAsRead(): void {
    const type = this.currentFilter || undefined;
    
    this.advancedNotificationService.markAllAsRead(type).subscribe({
      next: (response) => {
        if (response.success) {
          this.advancedNotificationService.markAllNotificationsAsRead(type);
          this.notificationService.showSuccess(`ทำเครื่องหมายอ่านแล้ว ${response.data.marked_count} รายการ`);
          this.loadStatistics();
        }
      },
      error: (error) => {
        console.error('Error marking all notifications as read:', error);
        this.notificationService.showError('เกิดข้อผิดพลาดในการทำเครื่องหมายทั้งหมด');
      }
    });
  }

  deleteNotification(notificationId: number): void {
    if (confirm('คุณต้องการลบการแจ้งเตือนนี้หรือไม่?')) {
      this.advancedNotificationService.deleteNotification(notificationId).subscribe({
        next: (response) => {
          if (response.success) {
            this.advancedNotificationService.removeNotification(notificationId);
            this.notificationService.showSuccess('ลบการแจ้งเตือนเรียบร้อย');
            this.loadStatistics();
          }
        },
        error: (error) => {
          console.error('Error deleting notification:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการลบการแจ้งเตือน');
        }
      });
    }
  }

  filterByType(type: string): void {
    this.currentFilter = type;
    this.currentPage = 1;
    this.loadNotifications();
  }

  onTabChange(event: any): void {
    this.selectedTabIndex = event.index;
    this.currentPage = 1;
    this.loadNotifications();
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex + 1;
    this.pageSize = event.pageSize;
    this.loadNotifications();
  }

  // Helper methods
  getNotificationIcon(type: string): string {
    const icons: { [key: string]: string } = {
      'order': 'shopping_cart',
      'promotion': 'local_offer',
      'stock': 'inventory',
      'system': 'settings',
      'payment': 'payment',
      'review': 'star'
    };
    return icons[type] || 'notifications';
  }

  getNotificationIconClass(type: string): string {
    return `notification-icon-${type}`;
  }

  getPriorityLabel(priority: string): string {
    const labels: { [key: string]: string } = {
      'low': 'ต่ำ',
      'normal': 'ปกติ',
      'high': 'สูง',
      'urgent': 'ด่วน'
    };
    return labels[priority] || priority;
  }

  getTimeAgo(dateString: string): string {
    const now = new Date();
    const date = new Date(dateString);
    const diffMs = now.getTime() - date.getTime();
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
}
