import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialogModule } from '@angular/material/dialog';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { of, throwError } from 'rxjs';

import { PaymentsComponent } from './payments.component';
import { PaymentService } from '../../core/services/payment.service';
import { NotificationService } from '../../core/services/notification.service';

describe('PaymentsComponent', () => {
  let component: PaymentsComponent;
  let fixture: ComponentFixture<PaymentsComponent>;
  let mockPaymentService: jasmine.SpyObj<PaymentService>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;

  const mockTransaction = {
    id: 1,
    transaction_id: 'TXN_20240115_001',
    amount: 250.00,
    currency: 'THB',
    status: 'completed',
    payment_method: 'credit_card',
    customer_name: 'John Doe',
    order_id: 123,
    created_at: '2024-01-15T10:00:00Z',
    gateway_response: {
      gateway: 'stripe',
      reference_id: 'pi_1234567890'
    },
    refunded_at: null
  };

  const mockStatistics = {
    total_amount: 50000.00,
    completed_transactions: 45,
    pending_transactions: 5,
    failed_transactions: 2,
    refunded_amount: 1500.00
  };

  beforeEach(async () => {
    const paymentServiceSpy = jasmine.createSpyObj('PaymentService', [
      'getTransactions',
      'getPaymentStatistics',
      'refundTransaction',
      'updateTransactionStatus'
    ]);

    const notificationServiceSpy = jasmine.createSpyObj('NotificationService', [
      'showSuccess',
      'showError',
      'showInfo'
    ]);

    await TestBed.configureTestingModule({
      imports: [
        PaymentsComponent,
        NoopAnimationsModule,
        MatDialogModule,
        MatSnackBarModule
      ],
      providers: [
        { provide: PaymentService, useValue: paymentServiceSpy },
        { provide: NotificationService, useValue: notificationServiceSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PaymentsComponent);
    component = fixture.componentInstance;
    mockPaymentService = TestBed.inject(PaymentService) as jasmine.SpyObj<PaymentService>;
    mockNotificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;

    // Setup default mock responses
    mockPaymentService.getTransactions.and.returnValue(of({
      success: true,
      data: {
        transactions: [mockTransaction],
        pagination: { total: 1, page: 1, limit: 20 }
      }
    }));

    mockPaymentService.getPaymentStatistics.and.returnValue(of({
      success: true,
      data: mockStatistics
    }));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load transactions on init', () => {
    component.ngOnInit();
    
    expect(mockPaymentService.getTransactions).toHaveBeenCalled();
    expect(mockPaymentService.getPaymentStatistics).toHaveBeenCalled();
    expect(component.transactions).toEqual([mockTransaction]);
    expect(component.statistics).toEqual(mockStatistics);
  });

  it('should handle loading state correctly', () => {
    component.loadTransactions();
    
    expect(component.loading).toBe(true);
    
    // After the observable completes
    fixture.detectChanges();
    
    expect(component.loading).toBe(false);
  });

  it('should filter transactions when filter changes', () => {
    component.statusFilter = 'completed';
    component.onFilterChange();
    
    expect(mockPaymentService.getTransactions).toHaveBeenCalledWith(
      jasmine.objectContaining({
        status: 'completed',
        page: 1
      })
    );
  });

  it('should refund transaction with confirmation', () => {
    spyOn(window, 'confirm').and.returnValue(true);
    mockPaymentService.refundTransaction.and.returnValue(of({
      success: true,
      data: null
    }));

    component.refundTransaction(mockTransaction);
    
    expect(window.confirm).toHaveBeenCalledWith(`คุณต้องการคืนเงิน ${component.formatCurrency(mockTransaction.amount)} หรือไม่?`);
    expect(mockPaymentService.refundTransaction).toHaveBeenCalledWith(mockTransaction.id, mockTransaction.amount);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('คืนเงินเรียบร้อย');
  });

  it('should cancel transaction with confirmation', () => {
    spyOn(window, 'confirm').and.returnValue(true);
    mockPaymentService.updateTransactionStatus.and.returnValue(of({
      success: true,
      data: null
    }));

    component.cancelTransaction(mockTransaction);
    
    expect(window.confirm).toHaveBeenCalledWith('คุณต้องการยกเลิกธุรกรรมนี้หรือไม่?');
    expect(mockPaymentService.updateTransactionStatus).toHaveBeenCalledWith(mockTransaction.id, 'cancelled');
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ยกเลิกธุรกรรมเรียบร้อย');
  });

  it('should copy transaction ID to clipboard', async () => {
    const mockClipboard = {
      writeText: jasmine.createSpy('writeText').and.returnValue(Promise.resolve())
    };
    Object.defineProperty(navigator, 'clipboard', {
      value: mockClipboard,
      writable: true
    });

    await component.copyTransactionId(mockTransaction.transaction_id);
    
    expect(mockClipboard.writeText).toHaveBeenCalledWith(mockTransaction.transaction_id);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('คัดลอก Transaction ID เรียบร้อย');
  });

  it('should handle clipboard copy error', async () => {
    const mockClipboard = {
      writeText: jasmine.createSpy('writeText').and.returnValue(Promise.reject())
    };
    Object.defineProperty(navigator, 'clipboard', {
      value: mockClipboard,
      writable: true
    });

    await component.copyTransactionId(mockTransaction.transaction_id);
    
    expect(mockNotificationService.showError).toHaveBeenCalledWith('ไม่สามารถคัดลอกได้');
  });

  it('should determine refund availability correctly', () => {
    const completedTransaction = { ...mockTransaction, status: 'completed', refunded_at: null };
    const refundedTransaction = { ...mockTransaction, status: 'completed', refunded_at: '2024-01-16T10:00:00Z' };
    const pendingTransaction = { ...mockTransaction, status: 'pending' };
    
    expect(component.canRefund(completedTransaction)).toBe(true);
    expect(component.canRefund(refundedTransaction)).toBe(false);
    expect(component.canRefund(pendingTransaction)).toBe(false);
  });

  it('should determine cancel availability correctly', () => {
    const pendingTransaction = { ...mockTransaction, status: 'pending' };
    const completedTransaction = { ...mockTransaction, status: 'completed' };
    
    expect(component.canCancel(pendingTransaction)).toBe(true);
    expect(component.canCancel(completedTransaction)).toBe(false);
  });

  it('should format currency correctly', () => {
    expect(component.formatCurrency(1000)).toContain('1,000');
    expect(component.formatCurrency(1000)).toContain('฿');
  });

  it('should format date time correctly', () => {
    const dateString = '2024-01-15T10:30:00Z';
    const result = component.formatDateTime(dateString);
    
    expect(result).toContain('2024');
    expect(result).toContain('10:30');
  });

  it('should get correct status labels', () => {
    expect(component.getStatusLabel('pending')).toBe('รอดำเนินการ');
    expect(component.getStatusLabel('completed')).toBe('สำเร็จ');
    expect(component.getStatusLabel('failed')).toBe('ล้มเหลว');
    expect(component.getStatusLabel('refunded')).toBe('คืนเงินแล้ว');
    expect(component.getStatusLabel('cancelled')).toBe('ยกเลิก');
  });

  it('should get correct payment method labels', () => {
    expect(component.getPaymentMethodLabel('credit_card')).toBe('บัตรเครดิต');
    expect(component.getPaymentMethodLabel('bank_transfer')).toBe('โอนเงิน');
    expect(component.getPaymentMethodLabel('e_wallet')).toBe('กระเป๋าเงินอิเล็กทรอนิกส์');
    expect(component.getPaymentMethodLabel('cash')).toBe('เงินสด');
  });

  it('should handle payment service errors', () => {
    mockPaymentService.getTransactions.and.returnValue(
      throwError(() => new Error('Service error'))
    );

    component.loadTransactions();
    
    expect(component.loading).toBe(false);
    expect(mockNotificationService.showError).toHaveBeenCalledWith('เกิดข้อผิดพลาดในการโหลดธุรกรรม');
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
    expect(mockPaymentService.getTransactions).toHaveBeenCalledWith(
      jasmine.objectContaining({
        page: 2,
        limit: 50
      })
    );
  });

  it('should handle date filter changes', () => {
    component.startDate = new Date('2024-01-01');
    component.endDate = new Date('2024-01-31');
    component.onDateFilterChange();
    
    expect(mockPaymentService.getTransactions).toHaveBeenCalledWith(
      jasmine.objectContaining({
        start_date: '2024-01-01',
        end_date: '2024-01-31',
        page: 1
      })
    );
  });

  it('should debounce search input', (done) => {
    component.searchQuery = 'TXN_123';
    component.onSearchChange();
    
    // Should not call immediately
    expect(mockPaymentService.getTransactions).toHaveBeenCalledTimes(1); // from ngOnInit
    
    // Should call after debounce delay
    setTimeout(() => {
      expect(mockPaymentService.getTransactions).toHaveBeenCalledTimes(2);
      done();
    }, 600);
  });

  it('should cleanup subscriptions on destroy', () => {
    spyOn(component['destroy$'], 'next');
    spyOn(component['destroy$'], 'complete');

    component.ngOnDestroy();
    
    expect(component['destroy$'].next).toHaveBeenCalled();
    expect(component['destroy$'].complete).toHaveBeenCalled();
  });
});
