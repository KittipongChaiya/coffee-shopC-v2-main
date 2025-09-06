import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';

import { CategoryService } from './services/category.service';
import { ProductService } from './services/product.service';
import { UploadService } from './services/upload.service';
import { CustomerMenuComponent } from './components/customer-menu/customer-menu.component';
import { CustomerMenuListComponent } from './components/customer-menu-list/customer-menu-list.component';
import { environment } from '../../../environments/environment';

// Mock components for routing
@Component({ template: '' })
class MockProductManagementComponent { }

@Component({ template: '' })
class MockCategoryManagementComponent { }

describe('Menu Management Integration Tests', () => {
  let categoryService: CategoryService;
  let productService: ProductService;
  let uploadService: UploadService;
  let httpMock: HttpTestingController;
  let router: Router;
  let location: Location;

  const mockCategories = [
    {
      id: 1,
      name: 'Coffee',
      description: 'Coffee beverages',
      image_url: 'coffee.jpg',
      is_active: true,
      sort_order: 1
    },
    {
      id: 2,
      name: 'Tea',
      description: 'Tea beverages',
      image_url: 'tea.jpg',
      is_active: true,
      sort_order: 2
    }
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
    }
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule.withRoutes([
          { path: 'menu/customer', component: CustomerMenuComponent },
          { path: 'menu/products', component: MockProductManagementComponent },
          { path: 'menu/categories', component: MockCategoryManagementComponent }
        ]),
        CustomerMenuComponent,
        CustomerMenuListComponent
      ],
      providers: [
        CategoryService,
        ProductService,
        UploadService
      ]
    }).compileComponents();

    categoryService = TestBed.inject(CategoryService);
    productService = TestBed.inject(ProductService);
    uploadService = TestBed.inject(UploadService);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    location = TestBed.inject(Location);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('Complete Menu Browsing Flow', () => {
    it('should load categories and products for customer menu', async () => {
      const fixture = TestBed.createComponent(CustomerMenuComponent);
      const component = fixture.componentInstance;

      // Navigate to customer menu
      await router.navigate(['/menu/customer']);
      expect(location.path()).toBe('/menu/customer');

      // Initialize component
      component.ngOnInit();
      fixture.detectChanges();

      // Expect API calls for categories and products
      const categoryReq = httpMock.expectOne(`${environment.apiUrl}/categories`);
      expect(categoryReq.request.method).toBe('GET');
      categoryReq.flush({
        success: true,
        data: mockCategories,
        message: 'Categories retrieved successfully'
      });

      const productReq = httpMock.expectOne(`${environment.apiUrl}/products`);
      expect(productReq.request.method).toBe('GET');
      productReq.flush({
        success: true,
        data: mockProducts,
        message: 'Products retrieved successfully'
      });

      // Verify data is loaded
      expect(component.categories).toEqual(mockCategories);
      expect(component.allProducts).toEqual(mockProducts);
      expect(component.filteredProducts.length).toBe(2);
    });

    it('should filter products by category', async () => {
      const fixture = TestBed.createComponent(CustomerMenuComponent);
      const component = fixture.componentInstance;

      // Setup initial data
      component.categories = mockCategories;
      component.allProducts = mockProducts;
      component.ngOnInit();
      fixture.detectChanges();

      // Select coffee category
      component.selectCategory(1);
      fixture.detectChanges();

      // Verify filtering
      expect(component.selectedCategoryId).toBe(1);
      expect(component.filteredProducts.every(p => p.category_id === 1)).toBe(true);
      expect(component.filteredProducts.length).toBe(2);
    });

    it('should search products and update results', async () => {
      const fixture = TestBed.createComponent(CustomerMenuComponent);
      const component = fixture.componentInstance;

      // Setup initial data
      component.categories = mockCategories;
      component.allProducts = mockProducts;
      component.ngOnInit();
      fixture.detectChanges();

      // Perform search
      component.searchForm.patchValue({ searchTerm: 'latte' });
      component.onSearch();
      fixture.detectChanges();

      // Verify search results
      expect(component.filteredProducts.length).toBe(1);
      expect(component.filteredProducts[0].name).toBe('Latte');
    });

    it('should handle product actions (view and add to cart)', async () => {
      const fixture = TestBed.createComponent(CustomerMenuComponent);
      const component = fixture.componentInstance;
      const listComponent = fixture.debugElement.query(
        sel => sel.componentInstance instanceof CustomerMenuListComponent
      )?.componentInstance as CustomerMenuListComponent;

      // Setup data
      component.categories = mockCategories;
      component.allProducts = mockProducts;
      listComponent.products = mockProducts;
      fixture.detectChanges();

      // Spy on event emissions
      spyOn(component, 'onProductView');
      spyOn(component, 'onAddToCart');

      // Trigger product view
      listComponent.onProductView(mockProducts[0]);
      expect(component.onProductView).toHaveBeenCalledWith(mockProducts[0]);

      // Trigger add to cart
      listComponent.onAddToCart(mockProducts[0]);
      expect(component.onAddToCart).toHaveBeenCalledWith(mockProducts[0]);
    });
  });

  describe('Category Management Integration', () => {
    it('should create new category and refresh list', async () => {
      const newCategory = {
        name: 'Desserts',
        description: 'Sweet treats',
        image_url: 'desserts.jpg'
      };

      const createdCategory = {
        id: 3,
        ...newCategory,
        is_active: true,
        sort_order: 3
      };

      // Create category
      categoryService.createCategory(newCategory).subscribe(category => {
        expect(category).toEqual(createdCategory);
      });

      const createReq = httpMock.expectOne(`${environment.apiUrl}/categories`);
      expect(createReq.request.method).toBe('POST');
      expect(createReq.request.body).toEqual(newCategory);
      createReq.flush({
        success: true,
        data: createdCategory,
        message: 'Category created successfully'
      });

      // Verify cache is cleared and new request is made
      categoryService.getCategories().subscribe(categories => {
        expect(categories.length).toBe(3);
        expect(categories.find(c => c.id === 3)).toEqual(createdCategory);
      });

      const listReq = httpMock.expectOne(`${environment.apiUrl}/categories`);
      listReq.flush({
        success: true,
        data: [...mockCategories, createdCategory]
      });
    });

    it('should update category and reflect changes', async () => {
      const updateData = {
        name: 'Premium Coffee',
        description: 'Premium coffee beverages'
      };

      const updatedCategory = {
        ...mockCategories[0],
        ...updateData
      };

      categoryService.updateCategory(1, updateData).subscribe(category => {
        expect(category.name).toBe('Premium Coffee');
      });

      const updateReq = httpMock.expectOne(`${environment.apiUrl}/categories/1`);
      expect(updateReq.request.method).toBe('PUT');
      expect(updateReq.request.body).toEqual(updateData);
      updateReq.flush({
        success: true,
        data: updatedCategory,
        message: 'Category updated successfully'
      });
    });

    it('should delete category and update list', async () => {
      categoryService.deleteCategory(1).subscribe(result => {
        expect(result).toBe(true);
      });

      const deleteReq = httpMock.expectOne(`${environment.apiUrl}/categories/1`);
      expect(deleteReq.request.method).toBe('DELETE');
      deleteReq.flush({
        success: true,
        message: 'Category deleted successfully'
      });
    });

    it('should reorder categories', async () => {
      const reorderData = [
        { id: 2, sort_order: 1 },
        { id: 1, sort_order: 2 }
      ];

      categoryService.reorderCategories(reorderData).subscribe(result => {
        expect(result).toBe(true);
      });

      const reorderReq = httpMock.expectOne(`${environment.apiUrl}/categories/reorder`);
      expect(reorderReq.request.method).toBe('POST');
      expect(reorderReq.request.body).toEqual({ categories: reorderData });
      reorderReq.flush({
        success: true,
        message: 'Categories reordered successfully'
      });
    });
  });

  describe('Product Management Integration', () => {
    it('should create new product with image upload', async () => {
      const mockFile = new File(['test'], 'product.jpg', { type: 'image/jpeg' });
      const uploadedImage = {
        filename: 'product-123.jpg',
        url: '/uploads/product-123.jpg'
      };

      const newProduct = {
        category_id: 1,
        name: 'Mocha',
        description: 'Chocolate coffee',
        price: 140.00,
        image_url: uploadedImage.url,
        preparation_time: 6,
        calories: 200,
        allergens: ['milk'],
        tags: ['hot', 'coffee', 'chocolate']
      };

      // First upload image
      uploadService.uploadImage(mockFile).subscribe(result => {
        expect(result).toEqual(uploadedImage);
      });

      const uploadReq = httpMock.expectOne(`${environment.apiUrl}/upload/image`);
      expect(uploadReq.request.method).toBe('POST');
      uploadReq.flush({
        success: true,
        data: uploadedImage,
        message: 'Image uploaded successfully'
      });

      // Then create product
      productService.createProduct(newProduct).subscribe(product => {
        expect(product.name).toBe('Mocha');
        expect(product.image_url).toBe(uploadedImage.url);
      });

      const createReq = httpMock.expectOne(`${environment.apiUrl}/products`);
      expect(createReq.request.method).toBe('POST');
      expect(createReq.request.body).toEqual(newProduct);
      createReq.flush({
        success: true,
        data: { id: 3, ...newProduct, is_available: true },
        message: 'Product created successfully'
      });
    });

    it('should update product and refresh display', async () => {
      const updateData = {
        name: 'Premium Latte',
        price: 150.00,
        is_featured: true
      };

      const updatedProduct = {
        ...mockProducts[0],
        ...updateData
      };

      productService.updateProduct(1, updateData).subscribe(product => {
        expect(product.name).toBe('Premium Latte');
        expect(product.price).toBe('150.00');
      });

      const updateReq = httpMock.expectOne(`${environment.apiUrl}/products/1`);
      expect(updateReq.request.method).toBe('PUT');
      expect(updateReq.request.body).toEqual(updateData);
      updateReq.flush({
        success: true,
        data: updatedProduct,
        message: 'Product updated successfully'
      });
    });

    it('should filter products by multiple criteria', async () => {
      const filters = {
        category_id: 1,
        is_featured: true,
        search: 'latte',
        sort_by: 'price',
        sort_order: 'DESC'
      };

      productService.getProducts(filters).subscribe(products => {
        expect(products.length).toBe(1);
        expect(products[0].name).toBe('Latte');
      });

      const filterReq = httpMock.expectOne(
        `${environment.apiUrl}/products?category_id=1&is_featured=true&search=latte&sort_by=price&sort_order=DESC`
      );
      expect(filterReq.request.method).toBe('GET');
      filterReq.flush({
        success: true,
        data: [mockProducts[0]],
        message: 'Products retrieved successfully'
      });
    });

    it('should get product statistics', async () => {
      const mockStats = {
        total_products: 25,
        available_products: 20,
        featured_products: 5,
        avg_price: 125.50
      };

      productService.getProductStatistics().subscribe(stats => {
        expect(stats).toEqual(mockStats);
      });

      const statsReq = httpMock.expectOne(`${environment.apiUrl}/products/statistics`);
      expect(statsReq.request.method).toBe('GET');
      statsReq.flush({
        success: true,
        data: mockStats,
        message: 'Statistics retrieved successfully'
      });
    });
  });

  describe('Image Upload Integration', () => {
    it('should upload single image with progress tracking', async () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const uploadResult = {
        filename: 'test-123.jpg',
        originalName: 'test.jpg',
        size: 1024,
        url: '/uploads/test-123.jpg'
      };

      let progressValues: number[] = [];
      uploadService.getUploadProgress().subscribe(progress => {
        progressValues.push(progress);
      });

      uploadService.uploadImage(mockFile).subscribe(result => {
        expect(result).toEqual(uploadResult);
      });

      const uploadReq = httpMock.expectOne(`${environment.apiUrl}/upload/image`);
      expect(uploadReq.request.method).toBe('POST');

      // Simulate progress events
      uploadReq.event({ type: 1, loaded: 512, total: 1024 }); // 50%
      uploadReq.event({ type: 1, loaded: 1024, total: 1024 }); // 100%

      uploadReq.flush({
        success: true,
        data: uploadResult,
        message: 'Image uploaded successfully'
      });

      expect(progressValues).toContain(50);
      expect(progressValues).toContain(100);
    });

    it('should upload multiple images with error handling', async () => {
      const mockFiles = [
        new File(['test1'], 'test1.jpg', { type: 'image/jpeg' }),
        new File(['test2'], 'test2.txt', { type: 'text/plain' })
      ];

      const uploadResult = {
        uploaded: [
          { filename: 'test1-123.jpg', url: '/uploads/test1-123.jpg' }
        ],
        errors: [
          { file: 'test2.txt', error: 'Invalid file type' }
        ]
      };

      uploadService.uploadMultipleImages(mockFiles).subscribe(result => {
        expect(result.uploaded.length).toBe(1);
        expect(result.errors.length).toBe(1);
      });

      const uploadReq = httpMock.expectOne(`${environment.apiUrl}/upload/multiple`);
      expect(uploadReq.request.method).toBe('POST');
      uploadReq.flush({
        success: true,
        data: uploadResult,
        message: 'Partial upload completed'
      });
    });

    it('should delete uploaded image', async () => {
      const filename = 'test-123.jpg';

      uploadService.deleteImage(filename).subscribe(result => {
        expect(result).toBe(true);
      });

      const deleteReq = httpMock.expectOne(`${environment.apiUrl}/upload/${filename}`);
      expect(deleteReq.request.method).toBe('DELETE');
      deleteReq.flush({
        success: true,
        message: 'File deleted successfully'
      });
    });
  });

  describe('Error Handling Integration', () => {
    it('should handle network errors gracefully', async () => {
      const fixture = TestBed.createComponent(CustomerMenuComponent);
      const component = fixture.componentInstance;

      component.ngOnInit();

      // Simulate network error for categories
      const categoryReq = httpMock.expectOne(`${environment.apiUrl}/categories`);
      categoryReq.error(new ErrorEvent('Network error'));

      expect(component.error).toBe('Failed to load categories');
      expect(component.loading).toBe(false);
    });

    it('should retry failed requests', async () => {
      const fixture = TestBed.createComponent(CustomerMenuComponent);
      const component = fixture.componentInstance;

      // Initial failed request
      component.ngOnInit();
      const failedReq = httpMock.expectOne(`${environment.apiUrl}/categories`);
      failedReq.error(new ErrorEvent('Network error'));

      expect(component.error).toBeTruthy();

      // Retry
      component.retryLoading();
      const retryReq = httpMock.expectOne(`${environment.apiUrl}/categories`);
      retryReq.flush({
        success: true,
        data: mockCategories,
        message: 'Categories retrieved successfully'
      });

      const productReq = httpMock.expectOne(`${environment.apiUrl}/products`);
      productReq.flush({
        success: true,
        data: mockProducts,
        message: 'Products retrieved successfully'
      });

      expect(component.error).toBe('');
      expect(component.categories).toEqual(mockCategories);
    });

    it('should handle validation errors in forms', async () => {
      const invalidProduct = {
        category_id: 1,
        name: '', // Invalid empty name
        price: -10 // Invalid negative price
      };

      productService.createProduct(invalidProduct).subscribe({
        next: () => fail('should have failed'),
        error: (error) => {
          expect(error.status).toBe(400);
        }
      });

      const createReq = httpMock.expectOne(`${environment.apiUrl}/products`);
      createReq.flush({
        success: false,
        message: 'Validation failed',
        errors: [
          { msg: 'Name is required', param: 'name' },
          { msg: 'Price must be greater than 0', param: 'price' }
        ]
      }, { status: 400, statusText: 'Bad Request' });
    });
  });

  describe('Performance and Caching', () => {
    it('should cache category data and avoid duplicate requests', async () => {
      // First request
      categoryService.getCategories().subscribe();
      const firstReq = httpMock.expectOne(`${environment.apiUrl}/categories`);
      firstReq.flush({
        success: true,
        data: mockCategories
      });

      // Second request should use cache
      categoryService.getCategories().subscribe(categories => {
        expect(categories).toEqual(mockCategories);
      });

      // No additional HTTP request should be made
      httpMock.expectNone(`${environment.apiUrl}/categories`);
    });

    it('should clear cache after data modifications', async () => {
      // Populate cache
      categoryService.getCategories().subscribe();
      const listReq = httpMock.expectOne(`${environment.apiUrl}/categories`);
      listReq.flush({ success: true, data: mockCategories });

      // Modify data (create category)
      categoryService.createCategory({ name: 'New Category' }).subscribe();
      const createReq = httpMock.expectOne(`${environment.apiUrl}/categories`);
      createReq.flush({
        success: true,
        data: { id: 3, name: 'New Category', is_active: true }
      });

      // Next request should make new HTTP call (cache cleared)
      categoryService.getCategories().subscribe();
      const refreshReq = httpMock.expectOne(`${environment.apiUrl}/categories`);
      refreshReq.flush({ success: true, data: [...mockCategories, { id: 3, name: 'New Category' }] });
    });
  });
});
