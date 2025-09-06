import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { CategoryService } from './category.service';
import { environment } from '../../../../environments/environment';

describe('CategoryService', () => {
  let service: CategoryService;
  let httpMock: HttpTestingController;
  const apiUrl = `${environment.apiUrl}/categories`;

  const mockCategories = [
    {
      id: 1,
      name: 'Coffee',
      description: 'Coffee beverages',
      image_url: 'coffee.jpg',
      is_active: true,
      sort_order: 1,
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z'
    },
    {
      id: 2,
      name: 'Tea',
      description: 'Tea beverages',
      image_url: 'tea.jpg',
      is_active: true,
      sort_order: 2,
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z'
    }
  ];

  const mockCategory = mockCategories[0];

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [CategoryService]
    });
    service = TestBed.inject(CategoryService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getCategories', () => {
    it('should return categories from API', () => {
      const mockResponse = {
        success: true,
        data: mockCategories,
        message: 'Categories retrieved successfully'
      };

      service.getCategories().subscribe(categories => {
        expect(categories).toEqual(mockCategories);
      });

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should include inactive categories when specified', () => {
      const mockResponse = {
        success: true,
        data: mockCategories,
        message: 'Categories retrieved successfully'
      };

      service.getCategories(true).subscribe(categories => {
        expect(categories).toEqual(mockCategories);
      });

      const req = httpMock.expectOne(`${apiUrl}?include_inactive=true`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should handle API errors', () => {
      const errorMessage = 'Server error';

      service.getCategories().subscribe({
        next: () => fail('should have failed with server error'),
        error: (error) => {
          expect(error.status).toBe(500);
        }
      });

      const req = httpMock.expectOne(apiUrl);
      req.flush({ message: errorMessage }, { status: 500, statusText: 'Server Error' });
    });

    it('should cache categories after first request', () => {
      const mockResponse = {
        success: true,
        data: mockCategories,
        message: 'Categories retrieved successfully'
      };

      // First request
      service.getCategories().subscribe();
      const req1 = httpMock.expectOne(apiUrl);
      req1.flush(mockResponse);

      // Second request should use cache
      service.getCategories().subscribe(categories => {
        expect(categories).toEqual(mockCategories);
      });

      // No additional HTTP request should be made
      httpMock.expectNone(apiUrl);
    });
  });

  describe('getCategoryById', () => {
    it('should return category by id', () => {
      const mockResponse = {
        success: true,
        data: mockCategory,
        message: 'Category retrieved successfully'
      };

      service.getCategoryById(1).subscribe(category => {
        expect(category).toEqual(mockCategory);
      });

      const req = httpMock.expectOne(`${apiUrl}/1`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should handle 404 error for non-existent category', () => {
      const errorResponse = {
        success: false,
        message: 'Category not found'
      };

      service.getCategoryById(999).subscribe({
        next: () => fail('should have failed with 404 error'),
        error: (error) => {
          expect(error.status).toBe(404);
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/999`);
      req.flush(errorResponse, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('createCategory', () => {
    it('should create new category', () => {
      const newCategoryData = {
        name: 'New Category',
        description: 'New category description',
        image_url: 'new-category.jpg'
      };

      const mockResponse = {
        success: true,
        data: { id: 3, ...newCategoryData, is_active: true },
        message: 'Category created successfully'
      };

      service.createCategory(newCategoryData).subscribe(category => {
        expect(category.name).toBe(newCategoryData.name);
        expect(category.id).toBe(3);
      });

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(newCategoryData);
      req.flush(mockResponse);
    });

    it('should handle validation errors', () => {
      const invalidCategoryData = {
        name: '', // Invalid empty name
        description: 'Test description'
      };

      const errorResponse = {
        success: false,
        message: 'Validation failed',
        errors: [{ msg: 'Name is required', param: 'name' }]
      };

      service.createCategory(invalidCategoryData).subscribe({
        next: () => fail('should have failed with validation error'),
        error: (error) => {
          expect(error.status).toBe(400);
        }
      });

      const req = httpMock.expectOne(apiUrl);
      req.flush(errorResponse, { status: 400, statusText: 'Bad Request' });
    });

    it('should clear cache after creating category', () => {
      const newCategoryData = {
        name: 'New Category',
        description: 'New category description'
      };

      const mockResponse = {
        success: true,
        data: { id: 3, ...newCategoryData, is_active: true },
        message: 'Category created successfully'
      };

      // First, populate cache
      service.getCategories().subscribe();
      const req1 = httpMock.expectOne(apiUrl);
      req1.flush({ success: true, data: mockCategories });

      // Create category
      service.createCategory(newCategoryData).subscribe();
      const req2 = httpMock.expectOne(apiUrl);
      req2.flush(mockResponse);

      // Next getCategories call should make new HTTP request (cache cleared)
      service.getCategories().subscribe();
      const req3 = httpMock.expectOne(apiUrl);
      req3.flush({ success: true, data: [...mockCategories, mockResponse.data] });
    });
  });

  describe('updateCategory', () => {
    it('should update existing category', () => {
      const updateData = {
        name: 'Updated Coffee',
        description: 'Updated coffee description'
      };

      const mockResponse = {
        success: true,
        data: { ...mockCategory, ...updateData },
        message: 'Category updated successfully'
      };

      service.updateCategory(1, updateData).subscribe(category => {
        expect(category.name).toBe(updateData.name);
        expect(category.description).toBe(updateData.description);
      });

      const req = httpMock.expectOne(`${apiUrl}/1`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual(updateData);
      req.flush(mockResponse);
    });

    it('should handle 404 error for non-existent category', () => {
      const updateData = { name: 'Updated Name' };
      const errorResponse = {
        success: false,
        message: 'Category not found'
      };

      service.updateCategory(999, updateData).subscribe({
        next: () => fail('should have failed with 404 error'),
        error: (error) => {
          expect(error.status).toBe(404);
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/999`);
      req.flush(errorResponse, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('deleteCategory', () => {
    it('should soft delete category by default', () => {
      const mockResponse = {
        success: true,
        message: 'Category deleted successfully'
      };

      service.deleteCategory(1).subscribe(result => {
        expect(result).toBe(true);
      });

      const req = httpMock.expectOne(`${apiUrl}/1`);
      expect(req.request.method).toBe('DELETE');
      req.flush(mockResponse);
    });

    it('should hard delete category when specified', () => {
      const mockResponse = {
        success: true,
        message: 'Category deleted successfully'
      };

      service.deleteCategory(1, true).subscribe(result => {
        expect(result).toBe(true);
      });

      const req = httpMock.expectOne(`${apiUrl}/1?hard=true`);
      expect(req.request.method).toBe('DELETE');
      req.flush(mockResponse);
    });

    it('should handle 404 error for non-existent category', () => {
      const errorResponse = {
        success: false,
        message: 'Category not found'
      };

      service.deleteCategory(999).subscribe({
        next: () => fail('should have failed with 404 error'),
        error: (error) => {
          expect(error.status).toBe(404);
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/999`);
      req.flush(errorResponse, { status: 404, statusText: 'Not Found' });
    });
  });

  describe('getCategoryWithProducts', () => {
    it('should return category with product count', () => {
      const mockCategoryWithProducts = {
        ...mockCategory,
        product_count: 5
      };

      const mockResponse = {
        success: true,
        data: mockCategoryWithProducts,
        message: 'Category with products retrieved successfully'
      };

      service.getCategoryWithProducts(1).subscribe(category => {
        expect(category).toEqual(mockCategoryWithProducts);
        expect(category.product_count).toBe(5);
      });

      const req = httpMock.expectOne(`${apiUrl}/1/products`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('reorderCategories', () => {
    it('should reorder categories', () => {
      const reorderData = [
        { id: 1, sort_order: 2 },
        { id: 2, sort_order: 1 }
      ];

      const mockResponse = {
        success: true,
        message: 'Categories reordered successfully'
      };

      service.reorderCategories(reorderData).subscribe(result => {
        expect(result).toBe(true);
      });

      const req = httpMock.expectOne(`${apiUrl}/reorder`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ categories: reorderData });
      req.flush(mockResponse);
    });

    it('should clear cache after reordering', () => {
      const reorderData = [{ id: 1, sort_order: 1 }];
      const mockResponse = {
        success: true,
        message: 'Categories reordered successfully'
      };

      // Populate cache first
      service.getCategories().subscribe();
      const req1 = httpMock.expectOne(apiUrl);
      req1.flush({ success: true, data: mockCategories });

      // Reorder categories
      service.reorderCategories(reorderData).subscribe();
      const req2 = httpMock.expectOne(`${apiUrl}/reorder`);
      req2.flush(mockResponse);

      // Next getCategories call should make new HTTP request
      service.getCategories().subscribe();
      const req3 = httpMock.expectOne(apiUrl);
      req3.flush({ success: true, data: mockCategories });
    });
  });

  describe('cache management', () => {
    it('should clear cache manually', () => {
      // Populate cache
      service.getCategories().subscribe();
      const req1 = httpMock.expectOne(apiUrl);
      req1.flush({ success: true, data: mockCategories });

      // Clear cache
      service.clearCache();

      // Next request should make HTTP call
      service.getCategories().subscribe();
      const req2 = httpMock.expectOne(apiUrl);
      req2.flush({ success: true, data: mockCategories });
    });

    it('should refresh cache', () => {
      const updatedCategories = [
        { ...mockCategories[0], name: 'Updated Coffee' },
        mockCategories[1]
      ];

      service.refreshCategories().subscribe(categories => {
        expect(categories).toEqual(updatedCategories);
      });

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('GET');
      req.flush({ success: true, data: updatedCategories });
    });
  });
});
