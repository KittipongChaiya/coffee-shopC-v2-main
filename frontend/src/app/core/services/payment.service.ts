import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface PaymentTransaction {
  id: number;
  order_id: number;
  transaction_id: string;
  payment_method: 'credit_card' | 'debit_card' | 'bank_transfer' | 'e_wallet' | 'cash' | 'points';
  payment_provider?: string;
  amount: number;
  currency: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled' | 'refunded';
  gateway_response?: any;
  fee_amount: number;
  net_amount: number;
  processed_at?: string;
  refunded_at?: string;
  refund_amount: number;
  failure_reason?: string;
  order_number?: string;
  customer_email?: string;
  created_at: string;
  updated_at: string;
}

export interface PaymentStatistics {
  total_transactions: number;
  successful_transactions: number;
  failed_transactions: number;
  refunded_transactions: number;
  success_rate: number;
  total_revenue: number;
  total_fees: number;
  total_net_revenue: number;
  avg_transaction_amount: number;
  payment_methods: {
    credit_card: number;
    e_wallet: number;
    bank_transfer: number;
    cash: number;
  };
}

export interface CreateTransactionRequest {
  order_id: number;
  transaction_id: string;
  payment_method: string;
  payment_provider?: string;
  amount: number;
  currency?: string;
  fee_amount?: number;
  gateway_response?: any;
}

export interface UpdateStatusRequest {
  status: string;
  gateway_response?: any;
  failure_reason?: string;
}

export interface ProcessRefundRequest {
  refund_amount: number;
  reason?: string;
}

export interface CreatePaymentLinkRequest {
  order_id: number;
  amount: number;
  payment_method: string;
  return_url?: string;
  cancel_url?: string;
}

export interface PaymentLinkResponse {
  transaction_id: string;
  payment_link: string;
  expires_at: string;
}

export interface PaymentStatusResponse {
  transaction_id: string;
  status: string;
  amount: number;
  payment_method: string;
  processed_at?: string;
  failure_reason?: string;
}

@Injectable({
  providedIn: 'root'
})
export class PaymentService {
  private apiUrl = `${environment.apiUrl}/payments`;

  constructor(private http: HttpClient) {}

  // สร้างลิงก์การชำระเงิน
  createPaymentLink(request: CreatePaymentLinkRequest): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/create-link`, request);
  }

  // ตรวจสอบสถานะการชำระเงิน
  checkPaymentStatus(transactionId: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/status/${transactionId}`);
  }

  // สร้างธุรกรรมการชำระเงินใหม่ (Admin/Staff)
  createTransaction(transaction: CreateTransactionRequest): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/transactions`, transaction);
  }

  // อัปเดตสถานะการชำระเงิน (Admin/Staff)
  updateTransactionStatus(transactionId: string, updateData: UpdateStatusRequest): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/transactions/${transactionId}/status`, updateData);
  }

  // ดึงธุรกรรมตาม Order ID (Admin/Staff)
  getTransactionsByOrderId(orderId: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/transactions/order/${orderId}`);
  }

  // ดึงธุรกรรมตาม Transaction ID (Admin/Staff)
  getTransactionByTransactionId(transactionId: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/transactions/${transactionId}`);
  }

  // ดึงธุรกรรมตาม ID (Admin/Staff)
  getTransactionById(id: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/transactions/id/${id}`);
  }

  // ประมวลผลการคืนเงิน (Admin/Staff)
  processRefund(transactionId: string, refundData: ProcessRefundRequest): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/transactions/${transactionId}/refund`, refundData);
  }

  // ตรวจสอบสถานะการชำระเงินจาก Gateway (Admin/Staff)
  verifyWithGateway(transactionId: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/transactions/${transactionId}/verify`, {});
  }

  // ดึงรายงานการชำระเงิน (Admin/Staff)
  getPaymentReport(options: {
    start_date: string;
    end_date: string;
    payment_method?: string;
    status?: string;
  }): Observable<any> {
    let params = new HttpParams()
      .set('start_date', options.start_date)
      .set('end_date', options.end_date);
    
    if (options.payment_method) params = params.set('payment_method', options.payment_method);
    if (options.status) params = params.set('status', options.status);

    return this.http.get<any>(`${this.apiUrl}/reports/payment-report`, { params });
  }

  // ดึงสถิติการชำระเงิน (Admin/Staff)
  getPaymentStatistics(days: number = 30): Observable<any> {
    const params = new HttpParams().set('days', days.toString());
    return this.http.get<any>(`${this.apiUrl}/reports/statistics`, { params });
  }

  // ดึงธุรกรรมที่ล้มเหลว (Admin/Staff)
  getFailedTransactions(options: {
    page?: number;
    limit?: number;
  } = {}): Observable<any> {
    let params = new HttpParams();
    
    if (options.page) params = params.set('page', options.page.toString());
    if (options.limit) params = params.set('limit', options.limit.toString());

    return this.http.get<any>(`${this.apiUrl}/reports/failed-transactions`, { params });
  }

  // ดึงธุรกรรมที่รอดำเนินการ (Admin/Staff)
  getPendingTransactions(limit: number = 50): Observable<any> {
    const params = new HttpParams().set('limit', limit.toString());
    return this.http.get<any>(`${this.apiUrl}/reports/pending-transactions`, { params });
  }

  // Helper methods สำหรับการจัดการข้อมูล
  getPaymentMethodDisplayName(method: string): string {
    const methodNames: { [key: string]: string } = {
      'credit_card': 'บัตรเครดิต',
      'debit_card': 'บัตรเดบิต',
      'bank_transfer': 'โอนเงินผ่านธนาคาร',
      'e_wallet': 'กระเป๋าเงินอิเล็กทรอนิกส์',
      'cash': 'เงินสด',
      'points': 'แต้มสะสม'
    };
    return methodNames[method] || method;
  }

  getStatusDisplayName(status: string): string {
    const statusNames: { [key: string]: string } = {
      'pending': 'รอดำเนินการ',
      'processing': 'กำลังประมวลผล',
      'completed': 'สำเร็จ',
      'failed': 'ล้มเหลว',
      'cancelled': 'ยกเลิก',
      'refunded': 'คืนเงินแล้ว'
    };
    return statusNames[status] || status;
  }

  getStatusColor(status: string): string {
    const statusColors: { [key: string]: string } = {
      'pending': 'orange',
      'processing': 'blue',
      'completed': 'green',
      'failed': 'red',
      'cancelled': 'gray',
      'refunded': 'purple'
    };
    return statusColors[status] || 'gray';
  }

  isSuccessfulTransaction(transaction: PaymentTransaction): boolean {
    return transaction.status === 'completed';
  }

  isFailedTransaction(transaction: PaymentTransaction): boolean {
    return transaction.status === 'failed';
  }

  isPendingTransaction(transaction: PaymentTransaction): boolean {
    return ['pending', 'processing'].includes(transaction.status);
  }

  canRefund(transaction: PaymentTransaction): boolean {
    return transaction.status === 'completed' && transaction.refund_amount === 0;
  }

  canRetry(transaction: PaymentTransaction): boolean {
    return transaction.status === 'failed';
  }

  formatAmount(amount: number, currency: string = 'THB'): string {
    const currencySymbols: { [key: string]: string } = {
      'THB': '฿',
      'USD': '$',
      'EUR': '€'
    };
    
    const symbol = currencySymbols[currency] || currency;
    return `${symbol}${amount.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  calculateSuccessRate(statistics: PaymentStatistics): number {
    if (statistics.total_transactions === 0) return 0;
    return Math.round((statistics.successful_transactions / statistics.total_transactions) * 100);
  }

  calculateFailureRate(statistics: PaymentStatistics): number {
    if (statistics.total_transactions === 0) return 0;
    return Math.round((statistics.failed_transactions / statistics.total_transactions) * 100);
  }

  getTransactionAge(createdAt: string): string {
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

  // สร้าง QR Code สำหรับการชำระเงิน (mock implementation)
  generateQRCode(transactionId: string, amount: number): string {
    // ในการใช้งานจริงจะต้องเชื่อมต่อกับ QR Code generator
    return `data:image/svg+xml;base64,${btoa(`<svg>QR Code for ${transactionId}</svg>`)}`;
  }

  // ตรวจสอบความถูกต้องของข้อมูลบัตรเครดิต
  validateCreditCard(cardNumber: string): { isValid: boolean; cardType?: string } {
    // Basic credit card validation (Luhn algorithm)
    const cleanNumber = cardNumber.replace(/\D/g, '');
    
    if (cleanNumber.length < 13 || cleanNumber.length > 19) {
      return { isValid: false };
    }

    let sum = 0;
    let isEven = false;
    
    for (let i = cleanNumber.length - 1; i >= 0; i--) {
      let digit = parseInt(cleanNumber.charAt(i), 10);
      
      if (isEven) {
        digit *= 2;
        if (digit > 9) {
          digit -= 9;
        }
      }
      
      sum += digit;
      isEven = !isEven;
    }
    
    const isValid = sum % 10 === 0;
    let cardType = 'Unknown';
    
    if (isValid) {
      if (cleanNumber.startsWith('4')) {
        cardType = 'Visa';
      } else if (cleanNumber.startsWith('5') || cleanNumber.startsWith('2')) {
        cardType = 'Mastercard';
      } else if (cleanNumber.startsWith('3')) {
        cardType = 'American Express';
      }
    }
    
    return { isValid, cardType };
  }

  // ฟอร์แมตหมายเลขบัตรเครดิต
  formatCardNumber(cardNumber: string): string {
    const cleanNumber = cardNumber.replace(/\D/g, '');
    return cleanNumber.replace(/(.{4})/g, '$1 ').trim();
  }

  // ซ่อนหมายเลขบัตรเครดิต
  maskCardNumber(cardNumber: string): string {
    const cleanNumber = cardNumber.replace(/\D/g, '');
    if (cleanNumber.length < 4) return cardNumber;
    
    const lastFour = cleanNumber.slice(-4);
    const masked = '*'.repeat(cleanNumber.length - 4);
    return this.formatCardNumber(masked + lastFour);
  }
}
