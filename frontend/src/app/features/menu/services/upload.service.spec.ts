import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { UploadService } from './upload.service';
import { environment } from '../../../../environments/environment';

describe('UploadService', () => {
  let service: UploadService;
  let httpMock: HttpTestingController;
  const apiUrl = `${environment.apiUrl}/upload`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [UploadService]
    });
    service = TestBed.inject(UploadService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('uploadImage', () => {
    it('should upload single image successfully', () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const mockResponse = {
        success: true,
        data: {
          filename: 'test-123.jpg',
          originalName: 'test.jpg',
          size: 1024,
          url: '/uploads/test-123.jpg'
        },
        message: 'Image uploaded successfully'
      };

      service.uploadImage(mockFile).subscribe(response => {
        expect(response).toEqual(mockResponse.data);
      });

      const req = httpMock.expectOne(`${apiUrl}/image`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toBeInstanceOf(FormData);
      
      const formData = req.request.body as FormData;
      expect(formData.get('image')).toBe(mockFile);
      
      req.flush(mockResponse);
    });

    it('should handle upload errors', () => {
      const mockFile = new File(['test'], 'test.txt', { type: 'text/plain' });
      const errorResponse = {
        success: false,
        message: 'Invalid file type. Only images are allowed.'
      };

      service.uploadImage(mockFile).subscribe({
        next: () => fail('should have failed with invalid file type'),
        error: (error) => {
          expect(error.status).toBe(400);
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/image`);
      req.flush(errorResponse, { status: 400, statusText: 'Bad Request' });
    });

    it('should handle file size limit error', () => {
      const mockFile = new File(['x'.repeat(6 * 1024 * 1024)], 'large.jpg', { type: 'image/jpeg' });
      const errorResponse = {
        success: false,
        message: 'File too large. Maximum size is 5MB.'
      };

      service.uploadImage(mockFile).subscribe({
        next: () => fail('should have failed with file too large'),
        error: (error) => {
          expect(error.status).toBe(400);
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/image`);
      req.flush(errorResponse, { status: 400, statusText: 'Bad Request' });
    });

    it('should track upload progress', () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const progressEvents: number[] = [];

      service.uploadImage(mockFile).subscribe({
        next: (response) => {
          // Final response
        }
      });

      service.getUploadProgress().subscribe(progress => {
        progressEvents.push(progress);
      });

      const req = httpMock.expectOne(`${apiUrl}/image`);
      
      // Simulate progress events
      req.event({ type: 1, loaded: 512, total: 1024 }); // 50%
      req.event({ type: 1, loaded: 1024, total: 1024 }); // 100%
      
      req.flush({
        success: true,
        data: { filename: 'test.jpg', url: '/uploads/test.jpg' }
      });

      expect(progressEvents).toContain(50);
      expect(progressEvents).toContain(100);
    });
  });

  describe('uploadMultipleImages', () => {
    it('should upload multiple images successfully', () => {
      const mockFiles = [
        new File(['test1'], 'test1.jpg', { type: 'image/jpeg' }),
        new File(['test2'], 'test2.jpg', { type: 'image/jpeg' })
      ];
      const mockResponse = {
        success: true,
        data: {
          uploaded: [
            { filename: 'test1-123.jpg', url: '/uploads/test1-123.jpg' },
            { filename: 'test2-456.jpg', url: '/uploads/test2-456.jpg' }
          ],
          errors: []
        },
        message: 'Images uploaded successfully'
      };

      service.uploadMultipleImages(mockFiles).subscribe(response => {
        expect(response).toEqual(mockResponse.data);
        expect(response.uploaded.length).toBe(2);
        expect(response.errors.length).toBe(0);
      });

      const req = httpMock.expectOne(`${apiUrl}/multiple`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toBeInstanceOf(FormData);
      
      const formData = req.request.body as FormData;
      expect(formData.getAll('images').length).toBe(2);
      
      req.flush(mockResponse);
    });

    it('should handle mixed success and error results', () => {
      const mockFiles = [
        new File(['test1'], 'test1.jpg', { type: 'image/jpeg' }),
        new File(['test2'], 'test2.txt', { type: 'text/plain' })
      ];
      const mockResponse = {
        success: true,
        data: {
          uploaded: [
            { filename: 'test1-123.jpg', url: '/uploads/test1-123.jpg' }
          ],
          errors: [
            { file: 'test2.txt', error: 'Invalid file type' }
          ]
        },
        message: 'Partial upload completed'
      };

      service.uploadMultipleImages(mockFiles).subscribe(response => {
        expect(response.uploaded.length).toBe(1);
        expect(response.errors.length).toBe(1);
        expect(response.errors[0].error).toBe('Invalid file type');
      });

      const req = httpMock.expectOne(`${apiUrl}/multiple`);
      req.flush(mockResponse);
    });

    it('should handle file limit exceeded', () => {
      const mockFiles = Array(10).fill(null).map((_, i) => 
        new File(['test'], `test${i}.jpg`, { type: 'image/jpeg' })
      );
      const errorResponse = {
        success: false,
        message: 'Too many files. Maximum 5 files allowed.'
      };

      service.uploadMultipleImages(mockFiles).subscribe({
        next: () => fail('should have failed with too many files'),
        error: (error) => {
          expect(error.status).toBe(400);
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/multiple`);
      req.flush(errorResponse, { status: 400, statusText: 'Bad Request' });
    });
  });

  describe('deleteImage', () => {
    it('should delete image successfully', () => {
      const filename = 'test-123.jpg';
      const mockResponse = {
        success: true,
        message: 'File deleted successfully'
      };

      service.deleteImage(filename).subscribe(result => {
        expect(result).toBe(true);
      });

      const req = httpMock.expectOne(`${apiUrl}/${filename}`);
      expect(req.request.method).toBe('DELETE');
      req.flush(mockResponse);
    });

    it('should handle file not found error', () => {
      const filename = 'non-existent.jpg';
      const errorResponse = {
        success: false,
        message: 'File not found'
      };

      service.deleteImage(filename).subscribe({
        next: () => fail('should have failed with file not found'),
        error: (error) => {
          expect(error.status).toBe(404);
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/${filename}`);
      req.flush(errorResponse, { status: 404, statusText: 'Not Found' });
    });

    it('should validate filename format', () => {
      const invalidFilename = '../../../etc/passwd';

      service.deleteImage(invalidFilename).subscribe({
        next: () => fail('should have failed with invalid filename'),
        error: (error) => {
          expect(error.message).toContain('Invalid filename');
        }
      });

      // No HTTP request should be made for invalid filename
      httpMock.expectNone(`${apiUrl}/${invalidFilename}`);
    });
  });

  describe('getUploadedFiles', () => {
    it('should return list of uploaded files', () => {
      const mockResponse = {
        success: true,
        data: [
          {
            filename: 'test1.jpg',
            size: 1024,
            uploadDate: '2024-01-01T00:00:00Z',
            url: '/uploads/test1.jpg'
          },
          {
            filename: 'test2.jpg',
            size: 2048,
            uploadDate: '2024-01-02T00:00:00Z',
            url: '/uploads/test2.jpg'
          }
        ],
        pagination: {
          page: 1,
          limit: 10,
          total: 2
        }
      };

      service.getUploadedFiles().subscribe(response => {
        expect(response.data.length).toBe(2);
        expect(response.pagination.total).toBe(2);
      });

      const req = httpMock.expectOne(`${apiUrl}/list`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should support pagination parameters', () => {
      const page = 2;
      const limit = 5;
      const mockResponse = {
        success: true,
        data: [],
        pagination: { page, limit, total: 0 }
      };

      service.getUploadedFiles(page, limit).subscribe();

      const req = httpMock.expectOne(`${apiUrl}/list?page=${page}&limit=${limit}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });

    it('should filter by file type', () => {
      const type = 'image';
      const mockResponse = {
        success: true,
        data: [],
        pagination: { page: 1, limit: 10, total: 0 }
      };

      service.getUploadedFiles(1, 10, type).subscribe();

      const req = httpMock.expectOne(`${apiUrl}/list?page=1&limit=10&type=${type}`);
      expect(req.request.method).toBe('GET');
      req.flush(mockResponse);
    });
  });

  describe('validateFile', () => {
    it('should validate image file types', () => {
      const validFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const result = service.validateFile(validFile);
      
      expect(result.isValid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    it('should reject non-image files', () => {
      const invalidFile = new File(['test'], 'test.txt', { type: 'text/plain' });
      const result = service.validateFile(invalidFile);
      
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Invalid file type. Only images are allowed.');
    });

    it('should reject files that are too large', () => {
      const largeFile = new File(['x'.repeat(6 * 1024 * 1024)], 'large.jpg', { type: 'image/jpeg' });
      Object.defineProperty(largeFile, 'size', { value: 6 * 1024 * 1024 });
      
      const result = service.validateFile(largeFile);
      
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('File size exceeds 5MB limit.');
    });

    it('should validate multiple criteria', () => {
      const invalidFile = new File(['x'.repeat(6 * 1024 * 1024)], 'large.txt', { type: 'text/plain' });
      Object.defineProperty(invalidFile, 'size', { value: 6 * 1024 * 1024 });
      
      const result = service.validateFile(invalidFile);
      
      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBe(2);
      expect(result.errors).toContain('Invalid file type. Only images are allowed.');
      expect(result.errors).toContain('File size exceeds 5MB limit.');
    });

    it('should validate file name length', () => {
      const longNameFile = new File(['test'], 'a'.repeat(256) + '.jpg', { type: 'image/jpeg' });
      const result = service.validateFile(longNameFile);
      
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Filename is too long. Maximum 255 characters.');
    });
  });

  describe('getImageUrl', () => {
    it('should return full image URL', () => {
      const filename = 'test.jpg';
      const expectedUrl = `${environment.apiUrl}/uploads/${filename}`;
      
      const url = service.getImageUrl(filename);
      
      expect(url).toBe(expectedUrl);
    });

    it('should handle empty filename', () => {
      const url = service.getImageUrl('');
      
      expect(url).toBe('');
    });

    it('should handle null filename', () => {
      const url = service.getImageUrl(null as any);
      
      expect(url).toBe('');
    });
  });

  describe('resizeImage', () => {
    it('should resize image using canvas', (done) => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const maxWidth = 800;
      const maxHeight = 600;
      const quality = 0.8;

      // Mock canvas and context
      const mockCanvas = document.createElement('canvas');
      const mockContext = mockCanvas.getContext('2d');
      spyOn(document, 'createElement').and.returnValue(mockCanvas);
      spyOn(mockCanvas, 'getContext').and.returnValue(mockContext);
      spyOn(mockCanvas, 'toBlob').and.callFake((callback) => {
        const resizedBlob = new Blob(['resized'], { type: 'image/jpeg' });
        callback!(resizedBlob);
      });

      service.resizeImage(mockFile, maxWidth, maxHeight, quality).subscribe(resizedFile => {
        expect(resizedFile).toBeInstanceOf(File);
        expect(resizedFile.type).toBe('image/jpeg');
        done();
      });
    });

    it('should handle resize errors', (done) => {
      const mockFile = new File(['invalid'], 'test.jpg', { type: 'image/jpeg' });

      service.resizeImage(mockFile, 800, 600).subscribe({
        next: () => fail('should have failed with resize error'),
        error: (error) => {
          expect(error).toBeDefined();
          done();
        }
      });
    });
  });

  describe('error handling', () => {
    it('should handle network errors', () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });

      service.uploadImage(mockFile).subscribe({
        next: () => fail('should have failed with network error'),
        error: (error) => {
          expect(error.name).toBe('HttpErrorResponse');
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/image`);
      req.error(new ErrorEvent('Network error'));
    });

    it('should handle server errors', () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const errorResponse = {
        success: false,
        message: 'Internal server error'
      };

      service.uploadImage(mockFile).subscribe({
        next: () => fail('should have failed with server error'),
        error: (error) => {
          expect(error.status).toBe(500);
        }
      });

      const req = httpMock.expectOne(`${apiUrl}/image`);
      req.flush(errorResponse, { status: 500, statusText: 'Internal Server Error' });
    });
  });

  describe('upload progress tracking', () => {
    it('should reset progress after upload completion', () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      let finalProgress = -1;

      service.getUploadProgress().subscribe(progress => {
        finalProgress = progress;
      });

      service.uploadImage(mockFile).subscribe();

      const req = httpMock.expectOne(`${apiUrl}/image`);
      req.flush({
        success: true,
        data: { filename: 'test.jpg', url: '/uploads/test.jpg' }
      });

      expect(finalProgress).toBe(0); // Reset to 0 after completion
    });

    it('should handle upload cancellation', () => {
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      
      const subscription = service.uploadImage(mockFile).subscribe();
      subscription.unsubscribe(); // Cancel upload

      const req = httpMock.expectOne(`${apiUrl}/image`);
      // Request should be cancelled
      expect(req.cancelled).toBe(true);
    });
  });
});
