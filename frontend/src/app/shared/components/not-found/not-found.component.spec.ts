import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

import { NotFoundComponent } from './not-found.component';

describe('NotFoundComponent', () => {
  let component: NotFoundComponent;
  let fixture: any;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        NotFoundComponent,
        RouterTestingModule,
        NoopAnimationsModule
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(NotFoundComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should display 404 error message', () => {
    const compiled = fixture.nativeElement;
    expect(compiled.querySelector('h1').textContent).toContain('404');
    expect(compiled.querySelector('h2').textContent).toContain('ไม่พบหน้าที่ต้องการ');
  });

  it('should have home button with correct router link', () => {
    const compiled = fixture.nativeElement;
    const homeButton = compiled.querySelector('button[routerLink="/dashboard"]');
    expect(homeButton).toBeTruthy();
    expect(homeButton.textContent.trim()).toContain('กลับหน้าหลัก');
  });

  it('should have back button', () => {
    const compiled = fixture.nativeElement;
    const backButton = compiled.querySelector('button[ng-reflect-router-link]');
    expect(backButton).toBeTruthy();
  });

  it('should call goBack method when back button is clicked', () => {
    spyOn(component, 'goBack');
    const compiled = fixture.nativeElement;
    const backButton = compiled.querySelector('button:not([routerLink])');
    
    backButton.click();
    
    expect(component.goBack).toHaveBeenCalled();
  });

  it('should call window.history.back when goBack is called', () => {
    spyOn(window.history, 'back');
    
    component.goBack();
    
    expect(window.history.back).toHaveBeenCalled();
  });

  it('should display error icon', () => {
    const compiled = fixture.nativeElement;
    const icon = compiled.querySelector('mat-icon.not-found-icon');
    expect(icon).toBeTruthy();
    expect(icon.textContent).toContain('error_outline');
  });
});
