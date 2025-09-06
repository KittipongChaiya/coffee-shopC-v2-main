import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

import { LandingComponent } from './landing.component';

describe('LandingComponent', () => {
  let component: LandingComponent;
  let fixture: ComponentFixture<LandingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        LandingComponent,
        RouterTestingModule,
        NoopAnimationsModule
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LandingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render landing page content', () => {
    const compiled = fixture.nativeElement;
    expect(compiled.querySelector('.hero-title')?.textContent).toContain('ระบบจัดการร้านกาแฟ');
  });

  it('should have navigation buttons', () => {
    const compiled = fixture.nativeElement;
    const loginButton = compiled.querySelector('[routerLink="/auth/login"]');
    const registerButton = compiled.querySelector('[routerLink="/auth/register"]');
    
    expect(loginButton).toBeTruthy();
    expect(registerButton).toBeTruthy();
  });

  it('should display feature cards', () => {
    const compiled = fixture.nativeElement;
    const featureCards = compiled.querySelectorAll('.feature-card');
    
    expect(featureCards.length).toBe(6);
  });

  it('should have scroll to features functionality', () => {
    spyOn(component, 'scrollToFeatures');
    const compiled = fixture.nativeElement;
    const learnMoreButton = compiled.querySelector('.learn-more-btn');
    
    learnMoreButton?.click();
    expect(component.scrollToFeatures).toHaveBeenCalled();
  });

  it('should scroll to features section when scrollToFeatures is called', () => {
    const featuresSection = fixture.nativeElement.querySelector('#featuresSection');
    spyOn(featuresSection, 'scrollIntoView');
    
    component.scrollToFeatures();
    
    expect(featuresSection.scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'start'
    });
  });

  it('should display footer content', () => {
    const compiled = fixture.nativeElement;
    const footer = compiled.querySelector('.landing-footer');
    
    expect(footer).toBeTruthy();
    expect(footer.textContent).toContain('Coffee Shop Management');
    expect(footer.textContent).toContain('2024');
  });
});
