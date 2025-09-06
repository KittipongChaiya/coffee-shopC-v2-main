import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { CustomerMenuComponent } from './customer-menu.component';
import { CategoryService } from '../../services/category.service';
import { ProductService } from '../../services/product.service';
import { CustomerMenuListComponent } from '../customer-menu-list/customer-menu-list.component';

describe('CustomerMenuComponent', () => {
  let component: CustomerMenuComponent;
  let fixture: ComponentFixture<CustomerMenuComponent>;
  let categoryService: jasmine.SpyObj<CategoryService>;
  let productService: jasmine.SpyObj<ProductService>;
  let router: jasmine.SpyObj<Router>;
  let activatedRoute: jasmine.SpyObj<ActivatedRoute>;

  const mockCategories = [
    { id: 1, name: 'Coffee', description: 'Coffee beverages', is_active: true },
    { id: 2, name: 'Tea', description: 'Tea beverages', is_active: true },
    { id: 3, name: 'Desserts', description: 'Sweet treats', is_active: true }
  ];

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
    const categoryServiceSpy = jasmine.createSpyObj('CategoryService', ['getCategories']);
    const productServiceSpy = jasmine.createSpyObj('ProductService', ['getProducts', 'getFeaturedProducts']);
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    const activatedRouteSpy = jasmine.createSpyObj('ActivatedRoute', [], {
      queryParams: of({}),
      snapshot: { queryParams: {} }
    });

    await TestBed.configureTestingModule({
      imports: [
        ReactiveFormsModule,
        CustomerMenuComponent,
        CustomerMenuListComponent
      ],
      providers: [
        { provide: CategoryService, useValue: categoryServiceSpy },
        { provide: ProductService, useValue: productServiceSpy },
        { provide: Router, useValue: routerSpy },
        { provide: ActivatedRoute, useValue: activatedRouteSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CustomerMenuComponent);
    component = fixture.componentInstance;
    categoryService = TestBed.inject(CategoryService) as jasmine.SpyObj<CategoryService>;
    productService = TestBed.inject(ProductService) as jasmine.SpyObj<ProductService>;
    router = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    activatedRoute = TestBed.inject(ActivatedRoute) as jasmine.SpyObj<ActivatedRoute>;

    // Setup default spy returns
    categoryService.getCategories.and.returnValue(of(mockCategories));
    productService.getProducts.and.returnValue(of(mockProducts));
    productService.getFeaturedProducts.and.returnValue(of(mockProducts.filter(p => p.is_featured)));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Component Initialization', () => {
    it('should load categories and products on init', () => {
      component.ngOnInit();

      expect(categoryService.getCategories).toHaveBeenCalled();
      expect(productService.getProducts).toHaveBeenCalled();
      expect(component.categories).toEqual(mockCategories);
      expect(component.allProducts).toEqual(mockProducts);
    });

    it('should initialize form controls', () => {
      component.ngOnInit();

      expect(component.searchForm).toBeDefined();
      expect(component.searchForm.get('searchTerm')).toBeDefined();
      expect(component.priceRangeForm).toBeDefined();
      expect(component.priceRangeForm.get('minPrice')).toBeDefined();
      expect(component.priceRangeForm.get('maxPrice')).toBeDefined();
    });

    it('should set initial filter and UI state', () => {
      component.ngOnInit();

      expect(component.selectedCategoryId).toBe(0);
      expect(component.showOnlyAvailable).toBe(true);
      expect(component.showOnlyFeatured).toBe(false);
      expect(component.viewMode).toBe('grid');
      expect(component.sortBy).toBe('name');
      expect(component.sortOrder).toBe('ASC');
    });

    it('should calculate statistics correctly', () => {
      component.ngOnInit();

      expect(component.statistics.totalProducts).toBe(2); // Only available products
      expect(component.statistics.featuredProducts).toBe(1);
      expect(component.statistics.totalCategories).toBe(3);
    });
  });

  describe('Search Functionality', () => {
    beforeEach(() => {
      component.ngOnInit();
      fixture.detectChanges();
    });

    it('should filter products by search term', () => {
      component.searchForm.patchValue({ searchTerm: 'latte' });
      component.onSearch();

      expect(component.filteredProducts.length).toBe(1);
      expect(component.filteredProducts[0].name).toBe('Latte');
    });

    it('should handle empty search term', () => {
      component.searchForm.patchValue({ searchTerm: '' });
      component.onSearch();

      expect(component.filteredProducts.length).toBe(2); // Available products
    });

    it('should search in product name and description', () => {
      component.searchForm.patchValue({ searchTerm: 'steamed milk' });
      component.onSearch();

      expect(component.filteredProducts.length).toBe(2); // Both Latte and Cappuccino
    });

    it('should be case insensitive', () => {
      component.searchForm.patchValue({ searchTerm: 'LATTE' });
      component.onSearch();

      expect(component.filteredProducts.length).toBe(1);
      expect(component.filteredProducts[0].name).toBe('Latte');
    });

    it('should clear search', () => {
      component.searchForm.patchValue({ searchTerm: 'latte' });
      component.onSearch();
      expect(component.filteredProducts.length).toBe(1);

      component.clearSearch();
      expect(component.searchForm.get('searchTerm')?.value).toBe('');
      expect(component.filteredProducts.length).toBe(2);
    });
  });

  describe('Category Filtering', () => {
    beforeEach(() => {
      component.ngOnInit();
      fixture.detectChanges();
    });

    it('should filter products by category', () => {
      component.selectCategory(1);

      expect(component.selectedCategoryId).toBe(1);
      expect(component.filteredProducts.length).toBe(2); // Coffee products
      expect(component.filteredProducts.every(p => p.category_id === 1)).toBe(true);
    });

    it('should show all products when category 0 is selected', () => {
      component.selectCategory(1);
      expect(component.filteredProducts.length).toBe(2);

      component.selectCategory(0);
      expect(component.selectedCategoryId).toBe(0);
      expect(component.filteredProducts.length).toBe(2); // All available products
    });

    it('should update URL query params when category changes', () => {
      component.selectCategory(1);

      expect(router.navigate).toHaveBeenCalledWith([], {
        queryParams: jasmine.objectContaining({ category: 1 }),
        queryParamsHandling: 'merge'
      });
    });
  });

  describe('Availability Filtering', () => {
    beforeEach(() => {
      component.ngOnInit();
      fixture.detectChanges();
    });

    it('should show only available products by default', () => {
      expect(component.showOnlyAvailable).toBe(true);
      expect(component.filteredProducts.length).toBe(2);
      expect(component.filteredProducts.every(p => p.is_available)).toBe(true);
    });

    it('should show all products when availability filter is disabled', () => {
      component.toggleAvailabilityFilter();

      expect(component.showOnlyAvailable).toBe(false);
      expect(component.filteredProducts.length).toBe(3); // Including unavailable
    });
  });

  describe('Featured Products Filtering', () => {
    beforeEach(() => {
      component.ngOnInit();
      fixture.detectChanges();
    });

    it('should show only featured products when enabled', () => {
      component.toggleFeaturedFilter();

      expect(component.showOnlyFeatured).toBe(true);
      expect(component.filteredProducts.length).toBe(1);
      expect(component.filteredProducts.every(p => p.is_featured)).toBe(true);
    });

    it('should show all products when featured filter is disabled', () => {
      component.toggleFeaturedFilter();
      expect(component.filteredProducts.length).toBe(1);

      component.toggleFeaturedFilter();
      expect(component.showOnlyFeatured).toBe(false);
      expect(component.filteredProducts.length).toBe(2);
    });
  });

  describe('Price Range Filtering', () => {
    beforeEach(() => {
      component.ngOnInit();
      fixture.detectChanges();
    });

    it('should filter products by price range', () => {
      component.priceRangeForm.patchValue({ minPrice: 100, maxPrice: 115 });
      component.onPriceRangeChange();

      expect(component.filteredProducts.length).toBe(1);
      expect(component.filteredProducts[0].name).toBe('Cappuccino');
    });

    it('should handle minimum price only', () => {
      component.priceRangeForm.patchValue({ minPrice: 115, maxPrice: null });
      component.onPriceRangeChange();

      expect(component.filteredProducts.length).toBe(1);
      expect(component.filteredProducts[0].name).toBe('Latte');
    });

    it('should handle maximum price only', () => {
      component.priceRangeForm.patchValue({ minPrice: null, maxPrice: 115 });
      component.onPriceRangeChange();

      expect(component.filteredProducts.length).toBe(1);
      expect(component.filteredProducts[0].name).toBe('Cappuccino');
    });
  });

  describe('Sorting', () => {
    beforeEach(() => {
      component.ngOnInit();
      fixture.detectChanges();
    });

    it('should sort products by name ascending', () => {
      component.sortProducts('name', 'ASC');

      expect(component.sortBy).toBe('name');
      expect(component.sortOrder).toBe('ASC');
      expect(component.filteredProducts[0].name).toBe('Cappuccino');
      expect(component.filteredProducts[1].name).toBe('Latte');
    });

    it('should sort products by name descending', () => {
      component.sortProducts('name', 'DESC');

      expect(component.sortBy).toBe('name');
      expect(component.sortOrder).toBe('DESC');
      expect(component.filteredProducts[0].name).toBe('Latte');
      expect(component.filteredProducts[1].name).toBe('Cappuccino');
    });

    it('should sort products by price ascending', () => {
      component.sortProducts('price', 'ASC');

      expect(component.filteredProducts[0].name).toBe('Cappuccino'); // 110.00
      expect(component.filteredProducts[1].name).toBe('Latte'); // 120.00
    });

    it('should sort products by price descending', () => {
      component.sortProducts('price', 'DESC');

      expect(component.filteredProducts[0].name).toBe('Latte'); // 120.00
      expect(component.filteredProducts[1].name).toBe('Cappuccino'); // 110.00
    });
  });

  describe('View Mode', () => {
    beforeEach(() => {
      component.ngOnInit();
      fixture.detectChanges();
    });

    it('should toggle between grid and list view', () => {
      expect(component.viewMode).toBe('grid');

      component.toggleViewMode();
      expect(component.viewMode).toBe('list');

      component.toggleViewMode();
      expect(component.viewMode).toBe('grid');
    });

    it('should save view mode to localStorage', () => {
      spyOn(localStorage, 'setItem');

      component.toggleViewMode();

      expect(localStorage.setItem).toHaveBeenCalledWith('menu_view_mode', 'list');
    });
  });

  describe('Mobile UI', () => {
    beforeEach(() => {
      component.ngOnInit();
      fixture.detectChanges();
    });

    it('should toggle mobile filter visibility', () => {
      expect(component.showMobileFilters).toBe(false);

      component.toggleMobileFilters();
      expect(component.showMobileFilters).toBe(true);

      component.toggleMobileFilters();
      expect(component.showMobileFilters).toBe(false);
    });

    it('should toggle mobile search visibility', () => {
      expect(component.showMobileSearch).toBe(false);

      component.toggleMobileSearch();
      expect(component.showMobileSearch).toBe(true);

      component.toggleMobileSearch();
      expect(component.showMobileSearch).toBe(false);
    });

    it('should show/hide FAB menu', () => {
      expect(component.showFabMenu).toBe(false);

      component.toggleFabMenu();
      expect(component.showFabMenu).toBe(true);

      component.toggleFabMenu();
      expect(component.showFabMenu).toBe(false);
    });
  });

  describe('Error Handling', () => {
    it('should handle category loading error', () => {
      categoryService.getCategories.and.returnValue(throwError(() => new Error('Category error')));

      component.ngOnInit();

      expect(component.loading).toBe(false);
      expect(component.error).toBe('Failed to load categories');
    });

    it('should handle product loading error', () => {
      productService.getProducts.and.returnValue(throwError(() => new Error('Product error')));

      component.ngOnInit();

      expect(component.loading).toBe(false);
      expect(component.error).toBe('Failed to load products');
    });

    it('should retry loading data', () => {
      component.error = 'Some error';
      categoryService.getCategories.calls.reset();
      productService.getProducts.calls.reset();

      component.retryLoading();

      expect(component.error).toBe('');
      expect(component.loading).toBe(true);
      expect(categoryService.getCategories).toHaveBeenCalled();
      expect(productService.getProducts).toHaveBeenCalled();
    });
  });

  describe('URL Query Parameters', () => {
    it('should initialize from URL query parameters', () => {
      const queryParams = {
        category: '1',
        search: 'latte',
        featured: 'true',
        sort: 'price',
        order: 'DESC',
        view: 'list'
      };

      activatedRoute.snapshot.queryParams = queryParams;
      Object.defineProperty(activatedRoute, 'queryParams', {
        value: of(queryParams)
      });

      component.ngOnInit();

      expect(component.selectedCategoryId).toBe(1);
      expect(component.searchForm.get('searchTerm')?.value).toBe('latte');
      expect(component.showOnlyFeatured).toBe(true);
      expect(component.sortBy).toBe('price');
      expect(component.sortOrder).toBe('DESC');
      expect(component.viewMode).toBe('list');
    });

    it('should update URL when filters change', () => {
      component.ngOnInit();
      fixture.detectChanges();

      component.searchForm.patchValue({ searchTerm: 'coffee' });
      component.onSearch();

      expect(router.navigate).toHaveBeenCalledWith([], {
        queryParams: jasmine.objectContaining({ search: 'coffee' }),
        queryParamsHandling: 'merge'
      });
    });
  });

  describe('Analytics Tracking', () => {
    beforeEach(() => {
      component.ngOnInit();
      fixture.detectChanges();
    });

    it('should track search queries', () => {
      spyOn(component, 'trackAnalytics');

      component.searchForm.patchValue({ searchTerm: 'latte' });
      component.onSearch();

      expect(component.trackAnalytics).toHaveBeenCalledWith('search', {
        query: 'latte',
        results: 1
      });
    });

    it('should track category selection', () => {
      spyOn(component, 'trackAnalytics');

      component.selectCategory(1);

      expect(component.trackAnalytics).toHaveBeenCalledWith('category_select', {
        category_id: 1,
        category_name: 'Coffee'
      });
    });

    it('should track filter usage', () => {
      spyOn(component, 'trackAnalytics');

      component.toggleFeaturedFilter();

      expect(component.trackAnalytics).toHaveBeenCalledWith('filter_toggle', {
        filter: 'featured',
        enabled: true
      });
    });
  });

  describe('Component Cleanup', () => {
    it('should unsubscribe on destroy', () => {
      component.ngOnInit();
      spyOn(component['destroy$'], 'next');
      spyOn(component['destroy$'], 'complete');

      component.ngOnDestroy();

      expect(component['destroy$'].next).toHaveBeenCalled();
      expect(component['destroy$'].complete).toHaveBeenCalled();
    });
  });
});
