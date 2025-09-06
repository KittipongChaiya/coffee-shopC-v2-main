import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

import { UnauthorizedComponent } from './unauthorized.component';
import { AuthService } from '../../../core/services/auth.service';

describe('UnauthorizedComponent', () => {
  let component: UnauthorizedComponent;
  let fixture: any;
  let mockAuthService: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    mockAuthService = jasmine.createSpyObj('AuthService', ['logout']);

    await TestBed.configureTestingModule({
      imports: [
        UnauthorizedComponent,
        RouterTestingModule,
        NoopAnimationsModule
      ],
      providers: [
        { provide: AuthService, useValue: mockAuthService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(UnauthorizedComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should display 403 error message', () => {
    const compiled = fixture.nativeElement;
    expect(compiled.querySelector('h1').textContent).toContain('403');
    expect(compiled.querySelector('h2').textContent).toContain('ไม่มีสิทธิ์เข้าถึง');
  });

  it('should have home button with correct router link', () => {
    const compiled = fixture.nativeElement;
    const homeButton = compiled.querySelector('button[routerLink="/dashboard"]');
    expect(homeButton).toBeTruthy();
    expect(homeButton.textContent.trim()).toContain('กลับหน้าหลัก');
  });

  it('should have logout button', () => {
    const compiled = fixture.nativeElement;
    const logoutButton = compiled.querySelector('button[color="warn"]');
    expect(logoutButton).toBeTruthy();
    expect(logoutButton.textContent.trim()).toContain('ออกจากระบบ');
  });

  it('should call logout method when logout button is clicked', () => {
    const compiled = fixture.nativeElement;
    const logoutButton = compiled.querySelector('button[color="warn"]');
    
    logoutButton.click();
    
    expect(mockAuthService.logout).toHaveBeenCalled();
  });

  it('should call authService.logout when logout is called', () => {
    component.logout();
    
    expect(mockAuthService.logout).toHaveBeenCalled();
  });

  it('should display block icon', () => {
    const compiled = fixture.nativeElement;
    const icon = compiled.querySelector('mat-icon.unauthorized-icon');
    expect(icon).toBeTruthy();
    expect(icon.textContent).toContain('block');
  });

  it('should display appropriate error message', () => {
    const compiled = fixture.nativeElement;
    const message = compiled.querySelector('p');
    expect(message.textContent).toContain('ขออภัย คุณไม่มีสิทธิ์ในการเข้าถึงหน้านี้');
  });
});
