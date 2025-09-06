import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { BehaviorSubject, Observable, interval } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Notification {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: 'order' | 'promotion' | 'stock' | 'system' | 'payment' | 'review';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  is_read: boolean;
  is_sent: boolean;
  send_method: 'in_app' | 'email' | 'sms' | 'push';
  related_id?: number;
  related_type?: string;
  related_name?: string;
  scheduled_at?: string;
  sent_at?: string;
  read_at?: string;
  expires_at?: string;
  metadata?: any;
  created_at: string;
  updated_at: string;
}

export interface NotificationStatistics {
  total_notifications: number;
  read_notifications: number;
  unread_notifications: number;
  order_notifications: number;
  promotion_notifications: number;
  system_notifications: number;
  urgent_notifications: number;
}

export interface CreateNotificationRequest {
  user_id: number;
  title: string;
  message: string;
  type: string;
  priority?: string;
  related_id?: number;
  related_type?: string;
  scheduled_at?: string;
  metadata?: any;
}

export interface CreateFromTemplateRequest {
  template_name: string;
  user_id: number;
  variables?: any;
}

@Injectable({
  providedIn: 'root'
})
export class AdvancedNotificationService {
  private apiUrl = `${environment.apiUrl}/notifications`;
  private notificationsSubject = new BehaviorSubject<Notification[]>([]);
  private unreadCountSubject = new BehaviorSubject<number>(0);
  
  public notifications$ = this.notificationsSubject.asObservable();
  public unreadCount$ = this.unreadCountSubject.asObservable();

  constructor(private http: HttpClient) {
    // Poll for new notifications every 30 seconds
    interval(30000).subscribe(() => {
      this.refreshNotifications();
      this.refreshUnreadCount();
    });
  }

  // ดึงการแจ้งเตือนของผู้ใช้
  getNotifications(options: {
    page?: number;
    limit?: number;
    unread_only?: boolean;
    type?: string;
  } = {}): Observable<any> {
    let params = new HttpParams();
    
    if (options.page) params = params.set('page', options.page.toString());
    if (options.limit) params = params.set('limit', options.limit.toString());
    if (options.unread_only) params = params.set('unread_only', options.unread_only.toString());
    if (options.type) params = params.set('type', options.type);

    return this.http.get<any>(this.apiUrl, { params });
  }

  // รีเฟรชการแจ้งเตือนและอัปเดต BehaviorSubject
  refreshNotifications(): void {
    this.getNotifications({ limit: 50 }).subscribe({
      next: (response) => {
        if (response.success) {
          this.notificationsSubject.next(response.data.notifications);
        }
      },
      error: (error) => {
        console.error('Error refreshing notifications:', error);
      }
    });
  }

  // นับจำนวนการแจ้งเตือนที่ยังไม่อ่าน
  getUnreadCount(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/unread-count`);
  }

  // รีเฟรชจำนวนที่ยังไม่อ่านและอัปเดต BehaviorSubject
  refreshUnreadCount(): void {
    this.getUnreadCount().subscribe({
      next: (response) => {
        if (response.success) {
          this.unreadCountSubject.next(response.data.unread_count);
        }
      },
      error: (error) => {
        console.error('Error refreshing unread count:', error);
      }
    });
  }

  // ทำเครื่องหมายการแจ้งเตือนว่าอ่านแล้ว
  markAsRead(notificationId: number): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${notificationId}/read`, {});
  }

  // ทำเครื่องหมายการแจ้งเตือนทั้งหมดว่าอ่านแล้ว
  markAllAsRead(type?: string): Observable<any> {
    let params = new HttpParams();
    if (type) params = params.set('type', type);
    
    return this.http.put<any>(`${this.apiUrl}/mark-all-read`, {}, { params });
  }

  // ลบการแจ้งเตือน
  deleteNotification(notificationId: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${notificationId}`);
  }

  // สร้างการแจ้งเตือนใหม่ (สำหรับ Admin)
  createNotification(notification: CreateNotificationRequest): Observable<any> {
    return this.http.post<any>(this.apiUrl, notification);
  }

  // สร้างการแจ้งเตือนจาก Template (สำหรับ Admin)
  createFromTemplate(request: CreateFromTemplateRequest): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/from-template`, request);
  }

  // ดึงสถิติการแจ้งเตือน
  getStatistics(days: number = 30): Observable<any> {
    const params = new HttpParams().set('days', days.toString());
    return this.http.get<any>(`${this.apiUrl}/statistics`, { params });
  }

  // ดึงการแจ้งเตือนตาม ID
  getNotificationById(id: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/${id}`);
  }

  // อัปเดตการแจ้งเตือน (สำหรับ Admin)
  updateNotification(id: number, updateData: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${id}`, updateData);
  }

  // ดึงการแจ้งเตือนที่รอส่ง (สำหรับ Admin)
  getPendingNotifications(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/admin/pending`);
  }

  // ทำเครื่องหมายการแจ้งเตือนว่าส่งแล้ว (สำหรับ Admin)
  markAsSent(id: number): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${id}/sent`, {});
  }

  // ทำความสะอาดการแจ้งเตือนเก่า (สำหรับ Admin)
  cleanOldNotifications(): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/admin/cleanup`);
  }

  // Helper methods สำหรับการจัดการ local state
  addNotification(notification: Notification): void {
    const currentNotifications = this.notificationsSubject.value;
    this.notificationsSubject.next([notification, ...currentNotifications]);
    
    if (!notification.is_read) {
      this.unreadCountSubject.next(this.unreadCountSubject.value + 1);
    }
  }

  removeNotification(notificationId: number): void {
    const currentNotifications = this.notificationsSubject.value;
    const notification = currentNotifications.find(n => n.id === notificationId);
    
    if (notification && !notification.is_read) {
      this.unreadCountSubject.next(Math.max(0, this.unreadCountSubject.value - 1));
    }
    
    this.notificationsSubject.next(
      currentNotifications.filter(n => n.id !== notificationId)
    );
  }

  markNotificationAsRead(notificationId: number): void {
    const currentNotifications = this.notificationsSubject.value;
    const updatedNotifications = currentNotifications.map(notification => {
      if (notification.id === notificationId && !notification.is_read) {
        this.unreadCountSubject.next(Math.max(0, this.unreadCountSubject.value - 1));
        return { ...notification, is_read: true, read_at: new Date().toISOString() };
      }
      return notification;
    });
    
    this.notificationsSubject.next(updatedNotifications);
  }

  markAllNotificationsAsRead(type?: string): void {
    const currentNotifications = this.notificationsSubject.value;
    let unreadCount = 0;
    
    const updatedNotifications = currentNotifications.map(notification => {
      if (!notification.is_read && (!type || notification.type === type)) {
        unreadCount++;
        return { ...notification, is_read: true, read_at: new Date().toISOString() };
      }
      return notification;
    });
    
    this.notificationsSubject.next(updatedNotifications);
    this.unreadCountSubject.next(Math.max(0, this.unreadCountSubject.value - unreadCount));
  }

  // ฟิลเตอร์การแจ้งเตือนตามประเภท
  getNotificationsByType(type: string): Observable<Notification[]> {
    return new Observable(observer => {
      this.notifications$.subscribe(notifications => {
        observer.next(notifications.filter(n => n.type === type));
      });
    });
  }

  // ฟิลเตอร์การแจ้งเตือนตามความสำคัญ
  getNotificationsByPriority(priority: string): Observable<Notification[]> {
    return new Observable(observer => {
      this.notifications$.subscribe(notifications => {
        observer.next(notifications.filter(n => n.priority === priority));
      });
    });
  }

  // ดึงการแจ้งเตือนที่ยังไม่อ่าน
  getUnreadNotifications(): Observable<Notification[]> {
    return new Observable(observer => {
      this.notifications$.subscribe(notifications => {
        observer.next(notifications.filter(n => !n.is_read));
      });
    });
  }

  // เริ่มต้น service
  initialize(): void {
    this.refreshNotifications();
    this.refreshUnreadCount();
  }

  // หยุดการทำงาน service
  destroy(): void {
    this.notificationsSubject.complete();
    this.unreadCountSubject.complete();
  }
}
