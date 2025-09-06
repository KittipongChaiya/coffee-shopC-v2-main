import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { DebugElement } from '@angular/core';
import { CustomerMenuListComponent } from './customer-menu-list.component';

describe('CustomerMenuListComponent', () => {
  let component: CustomerMenuListComponent;
  let fixture: ComponentFixture<CustomerMenuListComponent>;

  const mockProducts = [
    {
      id: 1,
      category_id: 1,
      name: 'Latte',
      description: 'Rich coffee with steamed milk',
      price: '120.00',
      image_url: 'latte.jpg',
      is_available: true,
      is_featured: true,
      preparation_time: 5,
      calories: 150,
      allergens: ['milk'],
      tags: ['hot', 'coffee'],
      category_name: 'Coffee'
    },
    {
      id: 2,
      category_id: 1,
      name: 'Cappuccino',
      description: 'Espresso with steamed milk foam',
      price: '110.00',
      image_url: 'cappuccino.jpg',
      is_available: true,
      is_featured: false,
      preparation_time: 4,
      calories: 120,
      allergens: ['milk'],
      tags: ['hot', 'coffee'],
      category_name: 'Coffee'
    },
    {
      id: 3,
      category_id: 2,
      name: 'Green Tea',
      description: 'Fresh green tea',
      price: '80.00',
      image_url: 'green-tea.jpg',
      is_available: false,
      is_featured: false,
      preparation_time: 3,
      calories: 0,
      allergens: [],
      tags: ['hot', 'tea'],
      category_name: 'Tea'
    }
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CustomerMenuListComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(CustomerMenuListComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Component Initialization', () => {
    it('should initialize with default values', () => {
      expect(component.products).toEqual([]);
      expect(component.viewMode).toBe('grid');
      expect(component.loading).toBe(false);
      expect(component.currentPage).toBe(1);
      expect(component.itemsPerPage).toBe(12);
      expect(component.showPagination).toBe(true);
    });

    it('should set products input', () => {
      component.products = mockProducts;
      fixture.detectChanges();

      expect(component.products).toEqual(mockProducts);
      expect(component.paginatedProducts.length).toBeGreaterThan(0);
    });

    it('should calculate pagination correctly', () => {
      component.products = mockProducts;
      component.itemsPerPage = 2;
      component.ngOnChanges();

      expect(component.totalPages).toBe(2); // 3 products / 2 per page = 2 pages
      expect(component.paginatedProducts.length).toBe(2); // First page has 2 items
    });
  });

  describe('View Mode', () => {
    beforeEach(() => {
      component.products = mockProducts;
      fixture.detectChanges();
    });

    it('should display products in grid view by default', () => {
      const gridContainer = fixture.debugElement.query(By.css('.products-grid'));
      const listContainer = fixture.debugElement.query(By.css('.products-list'));

      expect(gridContainer).toBeTruthy();
      expect(listContainer).toBeFalsy();
    });

    it('should switch to list view', () => {
      component.viewMode = 'list';
      fixture.detectChanges();

      const gridContainer = fixture.debugElement.query(By.css('.products-grid'));
      const listContainer = fixture.debugElement.query(By.css('.products-list'));

      expect(gridContainer).toBeFalsy();
      expect(listContainer).toBeTruthy();
    });

    it('should emit view mode change', () => {
      spyOn(component.viewModeChange, 'emit');

      component.toggleViewMode();

      expect(component.viewModeChange.emit).toHaveBeenCalledWith('list');
    });
  });

  describe('Product Display', () => {
    beforeEach(() => {
      component.products = mockProducts;
      fixture.detectChanges();
    });

    it('should display product cards', () => {
      const productCards = fixture.debugElement.queryAll(By.css('.product-card'));
      expect(productCards.length).toBe(3);
    });

    it('should display product information correctly', () => {
      const firstProductCard = fixture.debugElement.query(By.css('.product-card'));
      const productName = firstProductCard.query(By.css('.product-name'));
      const productPrice = firstProductCard.query(By.css('.product-price'));
      const productDescription = firstProductCard.query(By.css('.product-description'));

      expect(productName.nativeElement.textContent.trim()).toBe('Latte');
      expect(productPrice.nativeElement.textContent).toContain('120.00');
      expect(productDescription.nativeElement.textContent.trim()).toBe('Rich coffee with steamed milk');
    });

    it('should display product image with correct src', () => {
      const firstProductCard = fixture.debugElement.query(By.css('.product-card'));
      const productImage = firstProductCard.query(By.css('.product-image img'));

      expect(productImage.nativeElement.src).toContain('latte.jpg');
      expect(productImage.nativeElement.alt).toBe('Latte');
    });

    it('should show featured badge for featured products', () => {
      const firstProductCard = fixture.debugElement.query(By.css('.product-card'));
      const featuredBadge = firstProductCard.query(By.css('.featured-badge'));

      expect(featuredBadge).toBeTruthy();
    });

    it('should show unavailable badge for unavailable products', () => {
      const productCards = fixture.debugElement.queryAll(By.css('.product-card'));
      const unavailableCard = productCards[2]; // Green Tea is unavailable
      const unavailableBadge = unavailableCard.query(By.css('.unavailable-badge'));

      expect(unavailableBadge).toBeTruthy();
    });

    it('should display allergen information', () => {
      const firstProductCard = fixture.debugElement.query(By.css('.product-card'));
      const allergenInfo = firstProductCard.query(By.css('.allergen-info'));

      expect(allergenInfo).toBeTruthy();
      expect(allergenInfo.nativeElement.textContent).toContain('milk');
    });

    it('should display preparation time', () => {
      const firstProductCard = fixture.debugElement.query(By.css('.product-card'));
      const prepTime = firstProductCard.query(By.css('.prep-time'));

      expect(prepTime).toBeTruthy();
      expect(prepTime.nativeElement.textContent).toContain('5');
    });

    it('should display calorie information', () => {
      const firstProductCard = fixture.debugElement.query(By.css('.product-card'));
      const calories = firstProductCard.query(By.css('.calories'));

      expect(calories).toBeTruthy();
      expect(calories.nativeElement.textContent).toContain('150');
    });
  });

  describe('Product Actions', () => {
    beforeEach(() => {
      component.products = mockProducts;
      fixture.detectChanges();
    });

    it('should emit product view event', () => {
      spyOn(component.productView, 'emit');

      component.onProductView(mockProducts[0]);

      expect(component.productView.emit).toHaveBeenCalledWith(mockProducts[0]);
    });

    it('should emit add to cart event', () => {
      spyOn(component.addToCart, 'emit');

      component.onAddToCart(mockProducts[0]);

      expect(component.addToCart.emit).toHaveBeenCalledWith(mockProducts[0]);
    });

    it('should handle view product button click', () => {
      spyOn(component, 'onProductView');
      const firstProductCard = fixture.debugElement.query(By.css('.product-card'));
      const viewButton = firstProductCard.query(By.css('.view-product-btn'));

      viewButton.nativeElement.click();

      expect(component.onProductView).toHaveBeenCalledWith(mockProducts[0]);
    });

    it('should handle add to cart button click', () => {
      spyOn(component, 'onAddToCart');
      const firstProductCard = fixture.debugElement.query(By.css('.product-card'));
      const addToCartButton = firstProductCard.query(By.css('.add-to-cart-btn'));

      addToCartButton.nativeElement.click();

      expect(component.onAddToCart).toHaveBeenCalledWith(mockProducts[0]);
    });

    it('should disable add to cart for unavailable products', () => {
      const productCards = fixture.debugElement.queryAll(By.css('.product-card'));
      const unavailableCard = productCards[2]; // Green Tea is unavailable
      const addToCartButton = unavailableCard.query(By.css('.add-to-cart-btn'));

      expect(addToCartButton.nativeElement.disabled).toBe(true);
    });
  });

  describe('Pagination', () => {
    beforeEach(() => {
      component.products = Array(25).fill(null).map((_, i) => ({
        ...mockProducts[0],
        id: i + 1,
        name: `Product ${i + 1}`
      }));
      component.itemsPerPage = 10;
      fixture.detectChanges();
    });

    it('should calculate total pages correctly', () => {
      expect(component.totalPages).toBe(3); // 25 products / 10 per page = 3 pages
    });

    it('should display pagination controls', () => {
      const pagination = fixture.debugElement.query(By.css('.pagination'));
      expect(pagination).toBeTruthy();
    });

    it('should navigate to next page', () => {
      component.goToPage(2);
      fixture.detectChanges();

      expect(component.currentPage).toBe(2);
      expect(component.paginatedProducts.length).toBe(10);
    });

    it('should navigate to previous page', () => {
      component.currentPage = 2;
      component.goToPage(1);
      fixture.detectChanges();

      expect(component.currentPage).toBe(1);
    });

    it('should not navigate beyond valid page range', () => {
      component.goToPage(0);
      expect(component.currentPage).toBe(1);

      component.goToPage(10);
      expect(component.currentPage).toBe(3); // Max page
    });

    it('should emit page change event', () => {
      spyOn(component.pageChange, 'emit');

      component.goToPage(2);

      expect(component.pageChange.emit).toHaveBeenCalledWith(2);
    });

    it('should update pagination when products change', () => {
      component.products = mockProducts.slice(0, 2);
      component.ngOnChanges();

      expect(component.totalPages).toBe(1);
      expect(component.currentPage).toBe(1);
    });
  });

  describe('Loading State', () => {
    it('should display loading spinner when loading', () => {
      component.loading = true;
      fixture.detectChanges();

      const loadingSpinner = fixture.debugElement.query(By.css('.loading-spinner'));
      expect(loadingSpinner).toBeTruthy();
    });

    it('should hide products when loading', () => {
      component.products = mockProducts;
      component.loading = true;
      fixture.detectChanges();

      const productCards = fixture.debugElement.queryAll(By.css('.product-card'));
      expect(productCards.length).toBe(0);
    });

    it('should show loading overlay', () => {
      component.loading = true;
      fixture.detectChanges();

      const loadingOverlay = fixture.debugElement.query(By.css('.loading-overlay'));
      expect(loadingOverlay).toBeTruthy();
    });
  });

  describe('Empty State', () => {
    it('should display empty state when no products', () => {
      component.products = [];
      component.loading = false;
      fixture.detectChanges();

      const emptyState = fixture.debugElement.query(By.css('.empty-state'));
      expect(emptyState).toBeTruthy();
    });

    it('should display appropriate empty message', () => {
      component.products = [];
      component.loading = false;
      fixture.detectChanges();

      const emptyMessage = fixture.debugElement.query(By.css('.empty-message'));
      expect(emptyMessage.nativeElement.textContent).toContain('No products found');
    });

    it('should not display empty state when loading', () => {
      component.products = [];
      component.loading = true;
      fixture.detectChanges();

      const emptyState = fixture.debugElement.query(By.css('.empty-state'));
      expect(emptyState).toBeFalsy();
    });
  });

  describe('Accessibility', () => {
    beforeEach(() => {
      component.products = mockProducts;
      fixture.detectChanges();
    });

    it('should have proper ARIA labels', () => {
      const productCards = fixture.debugElement.queryAll(By.css('.product-card'));
      const firstCard = productCards[0];

      expect(firstCard.nativeElement.getAttribute('role')).toBe('article');
      expect(firstCard.nativeElement.getAttribute('aria-label')).toContain('Latte');
    });

    it('should have keyboard navigation support', () => {
      const firstProductCard = fixture.debugElement.query(By.css('.product-card'));
      expect(firstProductCard.nativeElement.tabIndex).toBe(0);
    });

    it('should have proper button labels', () => {
      const firstProductCard = fixture.debugElement.query(By.css('.product-card'));
      const viewButton = firstProductCard.query(By.css('.view-product-btn'));
      const addToCartButton = firstProductCard.query(By.css('.add-to-cart-btn'));

      expect(viewButton.nativeElement.getAttribute('aria-label')).toContain('View Latte details');
      expect(addToCartButton.nativeElement.getAttribute('aria-label')).toContain('Add Latte to cart');
    });

    it('should announce loading state to screen readers', () => {
      component.loading = true;
      fixture.detectChanges();

      const loadingAnnouncement = fixture.debugElement.query(By.css('[aria-live="polite"]'));
      expect(loadingAnnouncement).toBeTruthy();
    });
  });

  describe('Responsive Design', () => {
    beforeEach(() => {
      component.products = mockProducts;
      fixture.detectChanges();
    });

    it('should adjust grid columns for mobile', () => {
      // Simulate mobile viewport
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 480
      });

      component.updateGridColumns();
      fixture.detectChanges();

      const gridContainer = fixture.debugElement.query(By.css('.products-grid'));
      expect(gridContainer.nativeElement.style.gridTemplateColumns).toContain('1fr');
    });

    it('should adjust grid columns for tablet', () => {
      // Simulate tablet viewport
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 768
      });

      component.updateGridColumns();
      fixture.detectChanges();

      const gridContainer = fixture.debugElement.query(By.css('.products-grid'));
      expect(gridContainer.nativeElement.style.gridTemplateColumns).toContain('repeat(2, 1fr)');
    });

    it('should adjust grid columns for desktop', () => {
      // Simulate desktop viewport
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 1200
      });

      component.updateGridColumns();
      fixture.detectChanges();

      const gridContainer = fixture.debugElement.query(By.css('.products-grid'));
      expect(gridContainer.nativeElement.style.gridTemplateColumns).toContain('repeat(3, 1fr)');
    });
  });

  describe('Performance', () => {
    it('should use trackBy function for product list', () => {
      const trackByResult = component.trackByProductId(0, mockProducts[0]);
      expect(trackByResult).toBe(mockProducts[0].id);
    });

    it('should handle large product lists efficiently', () => {
      const largeProductList = Array(1000).fill(null).map((_, i) => ({
        ...mockProducts[0],
        id: i + 1,
        name: `Product ${i + 1}`
      }));

      const startTime = performance.now();
      component.products = largeProductList;
      component.ngOnChanges();
      const endTime = performance.now();

      expect(endTime - startTime).toBeLessThan(100); // Should complete within 100ms
    });
  });

  describe('Animation', () => {
    beforeEach(() => {
      component.products = mockProducts;
      fixture.detectChanges();
    });

    it('should trigger enter animation for new products', () => {
      spyOn(component, 'onProductEnter');

      // Add new product
      component.products = [...mockProducts, {
        ...mockProducts[0],
        id: 4,
        name: 'New Product'
      }];
      component.ngOnChanges();
      fixture.detectChanges();

      // Animation should be triggered
      expect(component.onProductEnter).toHaveBeenCalled();
    });

    it('should have stagger animation for product cards', () => {
      const productCards = fixture.debugElement.queryAll(By.css('.product-card'));
      
      productCards.forEach((card, index) => {
        const animationDelay = card.nativeElement.style.animationDelay;
        expect(animationDelay).toBe(`${index * 0.1}s`);
      });
    });
  });
});
