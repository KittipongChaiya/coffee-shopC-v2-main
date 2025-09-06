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
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { Subject, takeUntil } from 'rxjs';
import { PaymentService, PaymentTransaction, PaymentStatistics } from '../../core/services/payment.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-payments',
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
    MatPaginatorModule,
    MatDialogModule,
    MatTooltipModule,
    MatDatepickerModule,
    MatNativeDateModule
  ],
  templateUrl: './payments.component.html',
  styleUrls: ['./payments.component.scss']
})
export class PaymentsComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  transactions: PaymentTransaction[] = [];
  statistics: PaymentStatistics | null = null;
  loading = false;
  
  // Filters
  statusFilter = '';
  methodFilter = '';
  startDate: Date | null = null;
  endDate: Date | null = null;
  searchQuery = '';
  
  // Pagination
  currentPage = 1;
  pageSize = 20;
  totalTransactions = 0;

  constructor(
    private paymentService: PaymentService,
    private notificationService: NotificationService,
    private dialog: MatDialog,
    private fb: FormBuilder
  ) {}

  ngOnInit(): void {
    this.loadTransactions();
    this.loadStatistics();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadTransactions(): void {
    this.loading = true;
    
    const options = {
      page: this.currentPage,
      limit: this.pageSize,
      status: this.statusFilter || undefined,
      payment_method: this.methodFilter || undefined,
      start_date: this.startDate?.toISOString().split('T')[0] || undefined,
      end_date: this.endDate?.toISOString().split('T')[0] || undefined,
      search: this.searchQuery || undefined
    };

    this.paymentService.getTransactions(options).subscribe({
      next: (response) => {
        this.loading = false;
        if (response.success) {
          this.transactions = response.data.transactions;
          this.totalTransactions = response.data.pagination?.total || this.transactions.length;
        }
      },
      error: (error) => {
        this.loading = false;
        console.error('Error loading transactions:', error);
        this.notificationService.showError('เกิดข้อผิดพลาดในการโหลดธุรกรรม');
      }
    });
  }

  loadStatistics(): void {
    this.paymentService.getPaymentStatistics().subscribe({
      next: (response) => {
        if (response.success) {
          this.statistics = response.data;
        }
      },
      error: (error) => {
        console.error('Error loading payment statistics:', error);
      }
    });
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.loadTransactions();
  }

  onDateFilterChange(): void {
    this.currentPage = 1;
    this.loadTransactions();
  }

  onSearchChange(): void {
    // Debounce search
    setTimeout(() => {
      this.currentPage = 1;
      this.loadTransactions();
    }, 500);
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex + 1;
    this.pageSize = event.pageSize;
    this.loadTransactions();
  }

  openCreatePaymentDialog(): void {
    // Open create payment link dialog
    // Implementation would go here
  }

  viewTransactionDetails(transaction: PaymentTransaction): void {
    // Open transaction details dialog
    // Implementation would go here
  }

  refundTransaction(transaction: PaymentTransaction): void {
    if (confirm(`คุณต้องการคืนเงิน ${this.formatCurrency(transaction.amount)} หรือไม่?`)) {
      this.paymentService.refundTransaction(transaction.id, transaction.amount).subscribe({
        next: (response) => {
          if (response.success) {
            this.notificationService.showSuccess('คืนเงินเรียบร้อย');
            this.loadTransactions();
            this.loadStatistics();
          }
        },
        error: (error) => {
          console.error('Error refunding transaction:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการคืนเงิน');
        }
      });
    }
  }

  cancelTransaction(transaction: PaymentTransaction): void {
    if (confirm('คุณต้องการยกเลิกธุรกรรมนี้หรือไม่?')) {
      this.paymentService.updateTransactionStatus(transaction.id, 'cancelled').subscribe({
        next: (response) => {
          if (response.success) {
            this.notificationService.showSuccess('ยกเลิกธุรกรรมเรียบร้อย');
            this.loadTransactions();
            this.loadStatistics();
          }
        },
        error: (error) => {
          console.error('Error cancelling transaction:', error);
          this.notificationService.showError('เกิดข้อผิดพลาดในการยกเลิกธุรกรรม');
        }
      });
    }
  }

  copyTransactionId(transactionId: string): void {
    navigator.clipboard.writeText(transactionId).then(() => {
      this.notificationService.showSuccess('คัดลอก Transaction ID เรียบร้อย');
    }).catch(() => {
      this.notificationService.showError('ไม่สามารถคัดลอกได้');
    });
  }

  // Helper methods
  canRefund(transaction: PaymentTransaction): boolean {
    return transaction.status === 'completed' && !transaction.refunded_at;
  }

  canCancel(transaction: PaymentTransaction): boolean {
    return transaction.status === 'pending';
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB'
    }).format(amount);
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
      'completed': 'สำเร็จ',
      'failed': 'ล้มเหลว',
      'refunded': 'คืนเงินแล้ว',
      'cancelled': 'ยกเลิก'
    };
    return labels[status] || status;
  }

  getPaymentMethodLabel(method: string): string {
    const labels: { [key: string]: string } = {
      'credit_card': 'บัตรเครดิต',
      'bank_transfer': 'โอนเงิน',
      'e_wallet': 'กระเป๋าเงินอิเล็กทรอนิกส์',
      'cash': 'เงินสด'
    };
    return labels[method] || method;
  }
}
