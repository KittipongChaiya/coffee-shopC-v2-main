import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

import { DashboardComponent } from './dashboard.component';
import { AuthService } from '../../core/services/auth.service';
import { User } from '../../shared/models/user.model';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;
  let mockAuthService: jasmine.SpyObj<AuthService>;

  const mockUser: User = {
    id: '1',
    username: 'testuser',
    email: 'test@example.com',
    firstName: 'Test',
    lastName: 'User',
    role: 'admin',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  beforeEach(async () => {
    mockAuthService = jasmine.createSpyObj('AuthService', ['getCurrentUser', 'logout']);

    await TestBed.configureTestingModule({
      imports: [
        DashboardComponent,
        RouterTestingModule,
        NoopAnimationsModule
      ],
      providers: [
        { provide: AuthService, useValue: mockAuthService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    
    mockAuthService.getCurrentUser.and.returnValue(of(mockUser));
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize user data on init', () => {
    component.ngOnInit();
    expect(component.user).toEqual(mockUser);
  });

  it('should get user display name correctly', () => {
    component.user = mockUser;
    const displayName = component.getUserDisplayName();
    expect(displayName).toBe('Test User');
  });

  it('should get role display name correctly', () => {
    component.user = { ...mockUser, role: 'admin' };
    expect(component.getRoleDisplayName()).toBe('ผู้ดูแลระบบ');

    component.user = { ...mockUser, role: 'staff' };
    expect(component.getRoleDisplayName()).toBe('พนักงาน');

    component.user = { ...mockUser, role: 'customer' };
    expect(component.getRoleDisplayName()).toBe('ลูกค้า');
  });

  it('should handle logout', () => {
    mockAuthService.logout.and.returnValue(of({}));
    component.logout();
    expect(mockAuthService.logout).toHaveBeenCalled();
  });

  it('should show admin/staff specific menu items for admin user', () => {
    component.user = { ...mockUser, role: 'admin' };
    fixture.detectChanges();
    
    const compiled = fixture.nativeElement;
    expect(compiled.querySelector('[routerLink="/menu"]')).toBeTruthy();
    expect(compiled.querySelector('[routerLink="/customers"]')).toBeTruthy();
    expect(compiled.querySelector('[routerLink="/inventory"]')).toBeTruthy();
    expect(compiled.querySelector('[routerLink="/reports"]')).toBeTruthy();
  });

  it('should show staff specific menu items for staff user', () => {
    component.user = { ...mockUser, role: 'staff' };
    fixture.detectChanges();
    
    const compiled = fixture.nativeElement;
    expect(compiled.querySelector('[routerLink="/menu"]')).toBeTruthy();
    expect(compiled.querySelector('[routerLink="/customers"]')).toBeTruthy();
    expect(compiled.querySelector('[routerLink="/inventory"]')).toBeTruthy();
  });

  it('should show customer specific content for customer user', () => {
    component.user = { ...mockUser, role: 'customer' };
    component.customerProfile = { points: 150 };
    fixture.detectChanges();
    
    const compiled = fixture.nativeElement;
    expect(compiled.textContent).toContain('150');
    expect(compiled.textContent).toContain('แต้มสะสม');
  });

  it('should cleanup subscriptions on destroy', () => {
    spyOn(component['destroy$'], 'next');
    spyOn(component['destroy$'], 'complete');
    
    component.ngOnDestroy();
    
    expect(component['destroy$'].next).toHaveBeenCalled();
    expect(component['destroy$'].complete).toHaveBeenCalled();
  });

  it('should handle user without name gracefully', () => {
    component.user = { ...mockUser, firstName: '', lastName: '' };
    const displayName = component.getUserDisplayName();
    expect(displayName).toBe('testuser');
  });

  it('should handle unknown role gracefully', () => {
    component.user = { ...mockUser, role: 'unknown' as any };
    const roleDisplayName = component.getRoleDisplayName();
    expect(roleDisplayName).toBe('ผู้ใช้');
  });
});
