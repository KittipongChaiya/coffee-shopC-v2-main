import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { CustomerService, CustomerProfile, PointsBalance, PointTransaction, CustomerStatistics, BirthdayReward } from './customer.service';
import { environment } from '../../../environments/environment';

describe('CustomerService', () => {
  let service: CustomerService;
  let httpMock: HttpTestingController;
  const apiUrl = `${environment.apiUrl}/customers`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [CustomerService]
    });
    service = TestBed.inject(CustomerService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('getProfile', () => {
    it('should fetch customer profile', () => {
      const mockProfile: CustomerProfile = {
        id: 'profile123',
        user_id: 'user123',
        first_name: 'John',
        last_name: 'Doe',
        email: 'john@example.com',
        phone: '0812345678',
        date_of_birth: '1990-01-01',
        address: '123 Test St',
        points_balance: 150,
        membership_level: 'silver',
        total_orders: 5,
        total_spent: 2500,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      };

      service.getProfile().subscribe(response => {
        expect(response.success).toBe(true);
        expect(response.data).toEqual(mockProfile);
      });

      const req = httpMock.expectOne(`${apiUrl}/profile`);
      expect(req.request.method).toBe('GET');
      req.flush({ success: true, data: mockProfile });
    });

    it('should handle profile fetch error', () => {
      service.getProfile().subscribe({
        next: () => fail('Should have failed'),
        error: (error) => {
          expect(error.status).toBe(404);
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/profile`);
      req.flush({ success: false, message: 'Profile not found' }, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('updateProfile', () => {
    it('should update customer profile', () => {
      const updateData = {
        first_name: 'Jane',
        last_name: 'Smith',
        phone: '0887654321',
        address: '456 New St'
      };

      const mockUpdatedProfile: CustomerProfile = {
        id: 'profile123',
        user_id: 'user123',
        ...updateData,
        email: 'john@example.com',
        date_of_birth: '1990-01-01',
        points_balance: 150,
        membership_level: 'silver',
        total_orders: 5,
        total_spent: 2500,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-02T00:00:00Z'
      };

      service.updateProfile(updateData).subscribe(response => {
        expect(response.success).toBe(true);
        expect(response.data).toEqual(mockUpdatedProfile);
      });

      const req = httpMock.expectOne(`${apiUrl}/profile`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual(updateData);
      req.flush({ success: true, data: mockUpdatedProfile });
    });
  });

  describe('getPointsBalance', () => {
    it('should fetch points balance', () => {
      const mockBalance: PointsBalance = {
        current_balance: 150,
        total_earned: 500,
        total_redeemed: 350,
        pending_expiry: 50
      };

      service.getPointsBalance().subscribe(response => {
        expect(response.success).toBe(true);
        expect(response.data).toEqual(mockBalance);
      });

      const req = httpMock.expectOne(`${apiUrl}/points/balance`);
      expect(req.request.method).toBe('GET');
      req.flush({ success: true, data: mockBalance });
    });
  });

  describe('getPointsTransactions', () => {
    it('should fetch paginated point transactions', () => {
      const mockTransactions = {
        transactions: [
          {
            id: 'trans1',
            customer_id: 'user123',
            type: 'earned' as const,
            points: 50,
            description: 'Order purchase',
            order_id: 'order123',
            created_at: '2024-01-01T00:00:00Z'
          }
        ],
        pagination: {
          page: 1,
          limit: 10,
          total: 1,
          totalPages: 1
        }
      };

      service.getPointsTransactions(1, 10).subscribe(response => {
        expect(response.success).toBe(true);
        expect(response.data).toEqual(mockTransactions);
      });

      const req = httpMock.expectOne(`${apiUrl}/points/transactions?page=1&limit=10`);
      expect(req.request.method).toBe('GET');
      req.flush({ success: true, data: mockTransactions });
    });

    it('should include filter parameters', () => {
      service.getPointsTransactions(1, 10, 'earned', '2024-01-01', '2024-01-31').subscribe();

      const req = httpMock.expectOne(`${apiUrl}/points/transactions?page=1&limit=10&type=earned&start_date=2024-01-01&end_date=2024-01-31`);
      expect(req.request.method).toBe('GET');
      req.flush({ success: true, data: { transactions: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 } } });
    });
  });

  describe('getStatistics', () => {
    it('should fetch customer statistics', () => {
      const mockStats: CustomerStatistics = {
        total_orders: 10,
        total_spent: 5000,
        avg_order_value: 500,
        points_earned: 250,
        points_redeemed: 100,
        favorite_category: 'Coffee',
        last_order_date: '2024-01-15T10:30:00Z'
      };

      service.getStatistics().subscribe(response => {
        expect(response.success).toBe(true);
        expect(response.data).toEqual(mockStats);
      });

      const req = httpMock.expectOne(`${apiUrl}/statistics`);
      expect(req.request.method).toBe('GET');
      req.flush({ success: true, data: mockStats });
    });
  });

  describe('checkBirthdayReward', () => {
    it('should check birthday reward eligibility', () => {
      const mockReward: BirthdayReward = {
        eligible: true,
        claimed: false,
        points: 100,
        expires_at: '2024-12-31T23:59:59Z'
      };

      service.checkBirthdayReward().subscribe(response => {
        expect(response.success).toBe(true);
        expect(response.data).toEqual(mockReward);
      });

      const req = httpMock.expectOne(`${apiUrl}/birthday-reward/check`);
      expect(req.request.method).toBe('GET');
      req.flush({ success: true, data: mockReward });
    });
  });

  describe('claimBirthdayReward', () => {
    it('should claim birthday reward', () => {
      const mockResult = {
        success: true,
        points_awarded: 100,
        new_balance: 250
      };

      service.claimBirthdayReward().subscribe(response => {
        expect(response.success).toBe(true);
        expect(response.data).toEqual(mockResult);
      });

      const req = httpMock.expectOne(`${apiUrl}/birthday-reward/claim`);
      expect(req.request.method).toBe('POST');
      req.flush({ success: true, data: mockResult });
    });
  });

  describe('Admin Methods', () => {
    describe('getAllCustomers', () => {
      it('should fetch paginated customers list', () => {
        const mockCustomers = {
          customers: [
            {
              id: 'profile1',
              user_id: 'user1',
              first_name: 'John',
              last_name: 'Doe',
              email: 'john@example.com',
              phone: '0812345678',
              points_balance: 150,
              membership_level: 'silver',
              total_orders: 5,
              total_spent: 2500,
              created_at: '2024-01-01T00:00:00Z'
            }
          ],
          pagination: {
            page: 1,
            limit: 10,
            total: 1,
            totalPages: 1
          }
        };

        service.getAllCustomers({ page: 1, limit: 10 }).subscribe(response => {
          expect(response.success).toBe(true);
          expect(response.data).toEqual(mockCustomers);
        });

        const req = httpMock.expectOne(`${apiUrl}/admin/customers?page=1&limit=10`);
        expect(req.request.method).toBe('GET');
        req.flush({ success: true, data: mockCustomers });
      });

      it('should include filter parameters', () => {
        const filters = {
          page: 1,
          limit: 10,
          search: 'john',
          membership_level: 'silver',
          sort_by: 'created_at',
          sort_order: 'DESC' as const
        };

        service.getAllCustomers(filters).subscribe();

        const expectedUrl = `${apiUrl}/admin/customers?page=1&limit=10&search=john&membership_level=silver&sort_by=created_at&sort_order=DESC`;
        const req = httpMock.expectOne(expectedUrl);
        expect(req.request.method).toBe('GET');
        req.flush({ success: true, data: { customers: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 } } });
      });
    });

    describe('getTopCustomers', () => {
      it('should fetch top customers', () => {
        const mockTopCustomers = [
          {
            id: 'profile1',
            user_id: 'user1',
            first_name: 'VIP',
            last_name: 'Customer',
            email: 'vip@example.com',
            phone: '0812345678',
            points_balance: 1000,
            membership_level: 'platinum',
            total_orders: 50,
            total_spent: 25000,
            created_at: '2024-01-01T00:00:00Z'
          }
        ];

        service.getTopCustomers({ limit: 10, sort_by: 'points' }).subscribe(response => {
          expect(response.success).toBe(true);
          expect(response.data).toEqual(mockTopCustomers);
        });

        const req = httpMock.expectOne(`${apiUrl}/admin/customers/top?limit=10&sort_by=points`);
        expect(req.request.method).toBe('GET');
        req.flush({ success: true, data: mockTopCustomers });
      });
    });

    describe('awardBonusPoints', () => {
      it('should award bonus points to customer', () => {
        const bonusData = {
          points: 100,
          reason: 'Customer service compensation'
        };

        const mockResult = {
          success: true,
          points_awarded: 100,
          new_balance: 250,
          transaction_id: 'trans123'
        };

        service.awardBonusPoints('user123', bonusData).subscribe(response => {
          expect(response.success).toBe(true);
          expect(response.data).toEqual(mockResult);
        });

        const req = httpMock.expectOne(`${apiUrl}/admin/customers/user123/bonus-points`);
        expect(req.request.method).toBe('POST');
        expect(req.request.body).toEqual(bonusData);
        req.flush({ success: true, data: mockResult });
      });
    });
  });

  describe('Utility Methods', () => {
    describe('getMembershipLevelLabel', () => {
      it('should return correct membership level labels', () => {
        expect(service.getMembershipLevelLabel('bronze')).toBe('บรอนซ์');
        expect(service.getMembershipLevelLabel('silver')).toBe('เงิน');
        expect(service.getMembershipLevelLabel('gold')).toBe('ทอง');
        expect(service.getMembershipLevelLabel('platinum')).toBe('แพลทินัม');
        expect(service.getMembershipLevelLabel('unknown')).toBe('ไม่ระบุ');
      });
    });

    describe('getMembershipLevelColor', () => {
      it('should return correct membership level colors', () => {
        expect(service.getMembershipLevelColor('bronze')).toBe('#CD7F32');
        expect(service.getMembershipLevelColor('silver')).toBe('#C0C0C0');
        expect(service.getMembershipLevelColor('gold')).toBe('#FFD700');
        expect(service.getMembershipLevelColor('platinum')).toBe('#E5E4E2');
        expect(service.getMembershipLevelColor('unknown')).toBe('#6c757d');
      });
    });

    describe('formatPoints', () => {
      it('should format points correctly', () => {
        expect(service.formatPoints(1000)).toBe('1,000');
        expect(service.formatPoints(1234567)).toBe('1,234,567');
        expect(service.formatPoints(0)).toBe('0');
      });
    });

    describe('formatCurrency', () => {
      it('should format currency correctly', () => {
        expect(service.formatCurrency(1000)).toBe('฿1,000.00');
        expect(service.formatCurrency(1234.56)).toBe('฿1,234.56');
        expect(service.formatCurrency(0)).toBe('฿0.00');
      });
    });

    describe('calculateMembershipProgress', () => {
      it('should calculate membership progress correctly', () => {
        expect(service.calculateMembershipProgress('bronze', 2500)).toBe(50); // 2500/5000 * 100
        expect(service.calculateMembershipProgress('silver', 7500)).toBe(50); // 7500/15000 * 100
        expect(service.calculateMembershipProgress('gold', 25000)).toBe(50); // 25000/50000 * 100
        expect(service.calculateMembershipProgress('platinum', 100000)).toBe(100);
      });
    });

    describe('getNextMembershipLevel', () => {
      it('should return next membership level', () => {
        expect(service.getNextMembershipLevel('bronze')).toBe('silver');
        expect(service.getNextMembershipLevel('silver')).toBe('gold');
        expect(service.getNextMembershipLevel('gold')).toBe('platinum');
        expect(service.getNextMembershipLevel('platinum')).toBeNull();
      });
    });

    describe('getPointsToNextLevel', () => {
      it('should calculate points needed for next level', () => {
        expect(service.getPointsToNextLevel('bronze', 2500)).toBe(2500); // 5000 - 2500
        expect(service.getPointsToNextLevel('silver', 10000)).toBe(5000); // 15000 - 10000
        expect(service.getPointsToNextLevel('gold', 30000)).toBe(20000); // 50000 - 30000
        expect(service.getPointsToNextLevel('platinum', 100000)).toBe(0);
      });
    });
  });

  describe('State Management', () => {
    it('should update profile state when profile is updated', () => {
      const mockProfile: CustomerProfile = {
        id: 'profile123',
        user_id: 'user123',
        first_name: 'John',
        last_name: 'Doe',
        email: 'john@example.com',
        phone: '0812345678',
        date_of_birth: '1990-01-01',
        address: '123 Test St',
        points_balance: 150,
        membership_level: 'silver',
        total_orders: 5,
        total_spent: 2500,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      };

      // Subscribe to profile state
      let currentProfile: CustomerProfile | null = null;
      service.profile$.subscribe(profile => {
        currentProfile = profile;
      });

      // Update profile
      service.updateProfile({ first_name: 'Jane' }).subscribe();

      const req = httpMock.expectOne(`${apiUrl}/profile`);
      req.flush({ success: true, data: { ...mockProfile, first_name: 'Jane' } });

      expect(currentProfile?.first_name).toBe('Jane');
    });

    it('should update points balance state when balance is fetched', () => {
      const mockBalance: PointsBalance = {
        current_balance: 150,
        total_earned: 500,
        total_redeemed: 350,
        pending_expiry: 50
      };

      // Subscribe to balance state
      let currentBalance: PointsBalance | null = null;
      service.pointsBalance$.subscribe(balance => {
        currentBalance = balance;
      });

      // Fetch balance
      service.getPointsBalance().subscribe();

      const req = httpMock.expectOne(`${apiUrl}/points/balance`);
      req.flush({ success: true, data: mockBalance });

      expect(currentBalance).toEqual(mockBalance);
    });
  });

  describe('Error Handling', () => {
    it('should handle HTTP errors gracefully', () => {
      service.getProfile().subscribe({
        next: () => fail('Should have failed'),
        error: (error) => {
          expect(error.status).toBe(500);
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/profile`);
      req.flush('Server Error', { status: 500, statusText: 'Internal Server Error' });
    });

    it('should handle network errors', () => {
      service.getProfile().subscribe({
        next: () => fail('Should have failed'),
        error: (error) => {
          expect(error.name).toBe('HttpErrorResponse');
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/profile`);
      req.error(new ErrorEvent('Network error'));
    });
  });
});
