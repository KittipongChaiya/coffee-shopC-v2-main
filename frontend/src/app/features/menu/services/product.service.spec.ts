import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ProductService } from './product.service';
import { environment } from '../../../../environments/environment';

describe('ProductService', () => {
  let service: ProductService;
  let httpMock: HttpTestingController;
  const apiUrl = `${environment.apiUrl}/products`;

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
      sort_order: 1,
      category_name: 'Coffee',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z'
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
      sort_order: 2,
      category_name: 'Coffee',
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z'
    }
  ];

  const mockProduct = mockProducts[0];

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ProductService]
    });
    service = TestBed.inject(ProductService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getProducts', () => {
    it('should return products from API', () => {
      const mockResponse = {
        success: true,
        data: mockProducts,
        message: 'Products retrieved successfully'
      };

      service.getProducts().subscribe(products => {
        expect(products).toEqual(mockProducts);
      });

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should filter products by category', () => {
      const filters = { category_id: 1 };
      const mockResponse = {
        success: true,
        data: mockProducts,
        message: 'Products retrieved successfully'
      };

      service.getProducts(filters).subscribe(products => {
        expect(products).toEqual(mockProducts);
      });

      const req = httpMock.expectOne(`${apiUrl}?category_id=1`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should filter featured products', () => {
      const filters = { is_featured: true };
      const featuredProducts = mockProducts.filter(p => p.is_featured);
      const mockResponse = {
        success: true,
        data: featuredProducts,
        message: 'Products retrieved successfully'
      };

      service.getProducts(filters).subscribe(products => {
        expect(products).toEqual(featuredProducts);
      });

      const req = httpMock.expectOne(`${apiUrl}?is_featured=true`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should search products', () => {
      const filters = { search: 'latte' };
      const searchResults = mockProducts.filter(p => 
        p.name.toLowerCase().includes('latte')
      );
      const mockResponse = {
        success: true,
        data: searchResults,
        message: 'Products retrieved successfully'
      };

      service.getProducts(filters).subscribe(products => {
        expect(products).toEqual(searchResults);
      });

      const req = httpMock.expectOne(`${apiUrl}?search=latte`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should sort products', () => {
      const filters = { sort_by: 'price', sort_order: 'ASC' };
      const mockResponse = {
        success: true,
        data: mockProducts,
        message: 'Products retrieved successfully'
      };

      service.getProducts(filters).subscribe(products => {
        expect(products).toEqual(mockProducts);
      });

      const req = httpMock.expectOne(`${apiUrl}?sort_by=price&sort_order=ASC`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should handle multiple filters', () => {
      const filters = {
        category_id: 1,
        is_featured: true,
        search: 'coffee',
        sort_by: 'name',
        sort_order: 'DESC'
      };

      service.getProducts(filters).subscribe();

      const req = httpMock.expectOne(
        `${apiUrl}?category_id=1&is_featured=true&search=coffee&sort_by=name&sort_order=DESC`
      );
      expect(req.request.method).toBe('GET');
      req.flush({ success: true, data: mockProducts });
    });

    it('should handle API errors', () => {
      service.getProducts().subscribe({
        next: () => fail('should have failed with server error'),
        error: (error) => {
          expect(error.status).toBe(500);
        }
      });

      const req = httpMock.expectOne(apiUrl);
      req.flush({ message: 'Server error' }, { status: 500, statusText: 'Server Error' });
    });
  });

  describe('getProductById', () => {
    it('should return product by id', () => {
      const mockResponse = {
        success: true,
        data: mockProduct,
        message: 'Product retrieved successfully'
      };

      service.getProductById(1).subscribe(product => {
        expect(product).toEqual(mockProduct);
      });

      const req = httpMock.expectOne(`${apiUrl}/1`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should handle 404 error for non-existent product', () => {
      const errorResponse = {
        success: false,
        message: 'Product not found'
      };

      service.getProductById(999).subscribe({
        next: () => fail('should have failed with 404 error'),
        error: (error) => {
          expect(error.status).toBe(404);
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/999`);
      req.flush(errorResponse, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('createProduct', () => {
    it('should create new product', () => {
      const newProductData = {
        category_id: 1,
        name: 'New Latte',
        description: 'New delicious latte',
        price: 125.00,
        image_url: 'new-latte.jpg',
        preparation_time: 6,
        calories: 160,
        allergens: ['milk'],
        tags: ['hot', 'coffee', 'new']
      };

      const mockResponse = {
        success: true,
        data: { id: 3, ...newProductData, is_available: true },
        message: 'Product created successfully'
      };

      service.createProduct(newProductData).subscribe(product => {
        expect(product.name).toBe(newProductData.name);
        expect(product.id).toBe(3);
      });

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(newProductData);
      req.flush(mockResponse);
    });

    it('should handle validation errors', () => {
      const invalidProductData = {
        category_id: 1,
        name: '', // Invalid empty name
        price: -10 // Invalid negative price
      };

      const errorResponse = {
        success: false,
        message: 'Validation failed',
        errors: [
          { msg: 'Name is required', param: 'name' },
          { msg: 'Price must be greater than 0', param: 'price' }
        ]
      };

      service.createProduct(invalidProductData).subscribe({
        next: () => fail('should have failed with validation error'),
        error: (error) => {
          expect(error.status).toBe(400);
        }
      });

      const req = httpMock.expectOne(apiUrl);
      req.flush(errorResponse, { status: 400, statusText: 'Bad Request' });
    });
  });

  describe('updateProduct', () => {
    it('should update existing product', () => {
      const updateData = {
        name: 'Updated Latte',
        description: 'Updated description',
        price: 130.00
      };

      const mockResponse = {
        success: true,
        data: { ...mockProduct, ...updateData },
        message: 'Product updated successfully'
      };

      service.updateProduct(1, updateData).subscribe(product => {
        expect(product.name).toBe(updateData.name);
        expect(product.description).toBe(updateData.description);
      });

      const req = httpMock.expectOne(`${apiUrl}/1`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual(updateData);
      req.flush(mockResponse);
    });

    it('should handle 404 error for non-existent product', () => {
      const updateData = { name: 'Updated Name' };
      const errorResponse = {
        success: false,
        message: 'Product not found'
      };

      service.updateProduct(999, updateData).subscribe({
        next: () => fail('should have failed with 404 error'),
        error: (error) => {
          expect(error.status).toBe(404);
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/999`);
      req.flush(errorResponse, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('deleteProduct', () => {
    it('should soft delete product by default', () => {
      const mockResponse = {
        success: true,
        message: 'Product deleted successfully'
      };

      service.deleteProduct(1).subscribe(result => {
        expect(result).toBe(true);
      });

      const req = httpMock.expectOne(`${apiUrl}/1`);
      expect(req.request.method).toBe('DELETE');
      req.flush(mockResponse);
    });

    it('should hard delete product when specified', () => {
      const mockResponse = {
        success: true,
        message: 'Product deleted successfully'
      };

      service.deleteProduct(1, true).subscribe(result => {
        expect(result).toBe(true);
      });

      const req = httpMock.expectOne(`${apiUrl}/1?hard=true`);
      expect(req.request.method).toBe('DELETE');
      req.flush(mockResponse);
    });
  });

  describe('getProductStatistics', () => {
    it('should return product statistics', () => {
      const mockStats = {
        total_products: 25,
        available_products: 20,
        featured_products: 5,
        avg_price: 125.50
      };

      const mockResponse = {
        success: true,
        data: mockStats,
        message: 'Statistics retrieved successfully'
      };

      service.getProductStatistics().subscribe(stats => {
        expect(stats).toEqual(mockStats);
      });

      const req = httpMock.expectOne(`${apiUrl}/statistics`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('reorderProducts', () => {
    it('should reorder products', () => {
      const reorderData = [
        { id: 1, sort_order: 2 },
        { id: 2, sort_order: 1 }
      ];

      const mockResponse = {
        success: true,
        message: 'Products reordered successfully'
      };

      service.reorderProducts(reorderData).subscribe(result => {
        expect(result).toBe(true);
      });

      const req = httpMock.expectOne(`${apiUrl}/reorder`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ products: reorderData });
      req.flush(mockResponse);
    });
  });

  describe('getProductsByCategory', () => {
    it('should return products by category', () => {
      const categoryProducts = mockProducts.filter(p => p.category_id === 1);
      const mockResponse = {
        success: true,
        data: categoryProducts,
        message: 'Products retrieved successfully'
      };

      service.getProductsByCategory(1).subscribe(products => {
        expect(products).toEqual(categoryProducts);
      });

      const req = httpMock.expectOne(`${environment.apiUrl}/categories/1/products`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should handle invalid category id', () => {
      const errorResponse = {
        success: false,
        message: 'Category not found'
      };

      service.getProductsByCategory(999).subscribe({
        next: () => fail('should have failed with 404 error'),
        error: (error) => {
          expect(error.status).toBe(404);
        }
      });

      const req = httpMock.expectOne(`${environment.apiUrl}/categories/999/products`);
      req.flush(errorResponse, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('searchProducts', () => {
    it('should search products with debouncing', (done) => {
      const searchTerm = 'latte';
      const searchResults = mockProducts.filter(p => 
        p.name.toLowerCase().includes(searchTerm)
      );
      const mockResponse = {
        success: true,
        data: searchResults,
        message: 'Products retrieved successfully'
      };

      service.searchProducts(searchTerm).subscribe(products => {
        expect(products).toEqual(searchResults);
        done();
      });

      // Wait for debounce
      setTimeout(() => {
        const req = httpMock.expectOne(`${apiUrl}?search=${searchTerm}`);
        expect(req.request.method).toBe('GET');
        req.flush(mockResponse);
      }, 300);
    });

    it('should cancel previous search requests', () => {
      service.searchProducts('lat').subscribe();
      service.searchProducts('latte').subscribe();

      // Only the last search should make a request
      setTimeout(() => {
        const req = httpMock.expectOne(`${apiUrl}?search=latte`);
        req.flush({ success: true, data: mockProducts });
      }, 300);
    });
  });

  describe('getFeaturedProducts', () => {
    it('should return featured products', () => {
      const featuredProducts = mockProducts.filter(p => p.is_featured);
      const mockResponse = {
        success: true,
        data: featuredProducts,
        message: 'Featured products retrieved successfully'
      };

      service.getFeaturedProducts().subscribe(products => {
        expect(products).toEqual(featuredProducts);
      });

      const req = httpMock.expectOne(`${apiUrl}?is_featured=true`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should limit featured products when specified', () => {
      const limit = 3;
      const featuredProducts = mockProducts.filter(p => p.is_featured).slice(0, limit);
      const mockResponse = {
        success: true,
        data: featuredProducts,
        message: 'Featured products retrieved successfully'
      };

      service.getFeaturedProducts(limit).subscribe(products => {
        expect(products).toEqual(featuredProducts);
      });

      const req = httpMock.expectOne(`${apiUrl}?is_featured=true&limit=${limit}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('error handling', () => {
    it('should handle network errors', () => {
      service.getProducts().subscribe({
        next: () => fail('should have failed with network error'),
        error: (error) => {
          expect(error.name).toBe('HttpErrorResponse');
        }
      });

      const req = httpMock.expectOne(apiUrl);
      req.error(new ErrorEvent('Network error'));
    });

    it('should handle timeout errors', () => {
      service.getProducts().subscribe({
        next: () => fail('should have failed with timeout error'),
        error: (error) => {
          expect(error.status).toBe(0);
        }
      });

      const req = httpMock.expectOne(apiUrl);
      req.error(new ErrorEvent('Timeout'), { status: 0 });
    });
  });

  describe('caching', () => {
    it('should cache product lists', () => {
      const mockResponse = {
        success: true,
        data: mockProducts,
        message: 'Products retrieved successfully'
      };

      // First request
      service.getProducts().subscribe();
      const req1 = httpMock.expectOne(apiUrl);
      req1.flush(mockResponse);

      // Second request with same parameters should use cache
      service.getProducts().subscribe(products => {
        expect(products).toEqual(mockProducts);
      });

      // No additional HTTP request should be made
      httpMock.expectNone(apiUrl);
    });

    it('should clear cache when products are modified', () => {
      const mockResponse = {
        success: true,
        data: mockProducts,
        message: 'Products retrieved successfully'
      };

      // Populate cache
      service.getProducts().subscribe();
      const req1 = httpMock.expectOne(apiUrl);
      req1.flush(mockResponse);

      // Create product (should clear cache)
      service.createProduct({ category_id: 1, name: 'New Product', price: 100 }).subscribe();
      const req2 = httpMock.expectOne(apiUrl);
      req2.flush({ success: true, data: { id: 3, name: 'New Product' } });

      // Next getProducts call should make new HTTP request
      service.getProducts().subscribe();
      const req3 = httpMock.expectOne(apiUrl);
      req3.flush(mockResponse);
    });
  });
});
