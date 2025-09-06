import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

import { AppComponent } from './app.component';
import { LoadingService } from './core/services/loading.service';
import { AuthService } from './core/services/auth.service';
import { NotificationService } from './core/services/notification.service';

describe('AppComponent', () => {
  let component: AppComponent;
  let fixture: any;
  let mockLoadingService: jasmine.SpyObj<LoadingService>;
  let mockAuthService: jasmine.SpyObj<AuthService>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;

  beforeEach(async () => {
    mockLoadingService = jasmine.createSpyObj('LoadingService', [], {
      isLoading$: of(false)
    });
    mockAuthService = jasmine.createSpyObj('AuthService', ['initializeAuth', 'isAuthenticated', 'getCurrentUser']);
    mockNotificationService = jasmine.createSpyObj('NotificationService', ['showSuccess']);

    await TestBed.configureTestingModule({
      imports: [
        AppComponent,
        RouterTestingModule,
        NoopAnimationsModule
      ],
      providers: [
        { provide: LoadingService, useValue: mockLoadingService },
        { provide: AuthService, useValue: mockAuthService },
        { provide: NotificationService, useValue: mockNotificationService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AppComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have title', () => {
    expect(component.title).toEqual('Coffee Shop Management');
  });

  it('should initialize auth on init', () => {
    mockAuthService.isAuthenticated.and.returnValue(false);
    
    component.ngOnInit();
    
    expect(mockAuthService.initializeAuth).toHaveBeenCalled();
  });

  it('should show welcome notification for authenticated user', () => {
    const mockUser = {
      id: '1',
      username: 'testuser',
      firstName: 'Test',
      email: 'test@example.com'
    };
    
    mockAuthService.isAuthenticated.and.returnValue(true);
    mockAuthService.getCurrentUser.and.returnValue(mockUser);
    
    component.ngOnInit();
    
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ยินดีต้อนรับ, Test!');
  });

  it('should show username if firstName is not available', () => {
    const mockUser = {
      id: '1',
      username: 'testuser',
      firstName: '',
      email: 'test@example.com'
    };
    
    mockAuthService.isAuthenticated.and.returnValue(true);
    mockAuthService.getCurrentUser.and.returnValue(mockUser);
    
    component.ngOnInit();
    
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('ยินดีต้อนรับ, testuser!');
  });

  it('should not show notification if user is not authenticated', () => {
    mockAuthService.isAuthenticated.and.returnValue(false);
    
    component.ngOnInit();
    
    expect(mockNotificationService.showSuccess).not.toHaveBeenCalled();
  });

  it('should display loading overlay when loading', () => {
    mockLoadingService.isLoading$ = of(true);
    fixture.detectChanges();
    
    const loadingOverlay = fixture.nativeElement.querySelector('.loading-overlay');
    expect(loadingOverlay).toBeTruthy();
  });

  it('should hide loading overlay when not loading', () => {
    mockLoadingService.isLoading$ = of(false);
    fixture.detectChanges();
    
    const loadingOverlay = fixture.nativeElement.querySelector('.loading-overlay');
    expect(loadingOverlay).toBeFalsy();
  });
});
