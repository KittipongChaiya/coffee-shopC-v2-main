const request = require('supertest');
const app = require('../../server');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');

describe('Upload API Integration Tests', () => {
  let adminToken, staffToken, customerToken;
  const testImagePath = path.join(__dirname, '../fixtures/test-image.jpg');
  const testLargeImagePath = path.join(__dirname, '../fixtures/test-large-image.jpg');
  const testInvalidFilePath = path.join(__dirname, '../fixtures/test-file.txt');

  beforeAll(async () => {
    // Create test tokens
    adminToken = jwt.sign(
      { id: 1, username: 'admin', role: 'admin' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
    
    staffToken = jwt.sign(
      { id: 2, username: 'staff', role: 'staff' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
    
    customerToken = jwt.sign(
      { id: 3, username: 'customer', role: 'customer' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    // Create test fixtures directory if it doesn't exist
    const fixturesDir = path.join(__dirname, '../fixtures');
    if (!fs.existsSync(fixturesDir)) {
      fs.mkdirSync(fixturesDir, { recursive: true });
    }

    // Create test image file (1x1 pixel JPEG)
    const testImageBuffer = Buffer.from([
      0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01,
      0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xFF, 0xDB, 0x00, 0x43,
      0x00, 0x08, 0x06, 0x06, 0x07, 0x06, 0x05, 0x08, 0x07, 0x07, 0x07, 0x09,
      0x09, 0x08, 0x0A, 0x0C, 0x14, 0x0D, 0x0C, 0x0B, 0x0B, 0x0C, 0x19, 0x12,
      0x13, 0x0F, 0x14, 0x1D, 0x1A, 0x1F, 0x1E, 0x1D, 0x1A, 0x1C, 0x1C, 0x20,
      0x24, 0x2E, 0x27, 0x20, 0x22, 0x2C, 0x23, 0x1C, 0x1C, 0x28, 0x37, 0x29,
      0x2C, 0x30, 0x31, 0x34, 0x34, 0x34, 0x1F, 0x27, 0x39, 0x3D, 0x38, 0x32,
      0x3C, 0x2E, 0x33, 0x34, 0x32, 0xFF, 0xC0, 0x00, 0x11, 0x08, 0x00, 0x01,
      0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
      0xFF, 0xC4, 0x00, 0x14, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x08, 0xFF, 0xC4,
      0x00, 0x14, 0x10, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0xFF, 0xDA, 0x00, 0x0C,
      0x03, 0x01, 0x00, 0x02, 0x11, 0x03, 0x11, 0x00, 0x3F, 0x00, 0x9F, 0xFF, 0xD9
    ]);
    
    if (!fs.existsSync(testImagePath)) {
      fs.writeFileSync(testImagePath, testImageBuffer);
    }

    // Create large test image (simulate large file)
    const largeImageBuffer = Buffer.alloc(6 * 1024 * 1024); // 6MB
    largeImageBuffer.fill(testImageBuffer);
    if (!fs.existsSync(testLargeImagePath)) {
      fs.writeFileSync(testLargeImagePath, largeImageBuffer);
    }

    // Create test text file
    if (!fs.existsSync(testInvalidFilePath)) {
      fs.writeFileSync(testInvalidFilePath, 'This is not an image file');
    }
  });

  afterAll(async () => {
    // Clean up test files
    const uploadsDir = path.join(__dirname, '../../uploads');
    if (fs.existsSync(uploadsDir)) {
      const files = fs.readdirSync(uploadsDir);
      files.forEach(file => {
        if (file.startsWith('test-')) {
          fs.unlinkSync(path.join(uploadsDir, file));
        }
      });
    }

    // Clean up fixtures
    [testImagePath, testLargeImagePath, testInvalidFilePath].forEach(filePath => {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    });
  });

  describe('POST /api/upload/image', () => {
    it('should upload image successfully with admin token', async () => {
      const response = await request(app)
        .post('/api/upload/image')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', testImagePath)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('filename');
      expect(response.body.data).toHaveProperty('originalName');
      expect(response.body.data).toHaveProperty('size');
      expect(response.body.data).toHaveProperty('url');
      expect(response.body.data.url).toContain('/uploads/');
      expect(response.body.message).toBe('Image uploaded successfully');

      // Verify file exists
      const uploadedFilePath = path.join(__dirname, '../../uploads', response.body.data.filename);
      expect(fs.existsSync(uploadedFilePath)).toBe(true);
    });

    it('should upload image successfully with staff token', async () => {
      const response = await request(app)
        .post('/api/upload/image')
        .set('Authorization', `Bearer ${staffToken}`)
        .attach('image', testImagePath)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('filename');
    });

    it('should return 403 for customer users', async () => {
      await request(app)
        .post('/api/upload/image')
        .set('Authorization', `Bearer ${customerToken}`)
        .attach('image', testImagePath)
        .expect(403);
    });

    it('should return 401 for unauthenticated requests', async () => {
      await request(app)
        .post('/api/upload/image')
        .attach('image', testImagePath)
        .expect(401);
    });

    it('should return 400 when no file is provided', async () => {
      const response = await request(app)
        .post('/api/upload/image')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('No file uploaded');
    });

    it('should return 400 for invalid file type', async () => {
      const response = await request(app)
        .post('/api/upload/image')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', testInvalidFilePath)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Invalid file type');
    });

    it('should return 400 for file too large', async () => {
      const response = await request(app)
        .post('/api/upload/image')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', testLargeImagePath)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('File too large');
    });

    it('should generate unique filenames for multiple uploads', async () => {
      const response1 = await request(app)
        .post('/api/upload/image')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', testImagePath)
        .expect(200);

      const response2 = await request(app)
        .post('/api/upload/image')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', testImagePath)
        .expect(200);

      expect(response1.body.data.filename).not.toBe(response2.body.data.filename);
    });

    it('should resize large images', async () => {
      // Create a larger valid image for testing resize functionality
      const largerImageBuffer = Buffer.alloc(2 * 1024 * 1024); // 2MB
      const testLargerImagePath = path.join(__dirname, '../fixtures/test-larger-image.jpg');
      
      // Use the same JPEG header but make it larger
      const jpegHeader = testImageBuffer.slice(0, 100);
      largerImageBuffer.fill(jpegHeader);
      fs.writeFileSync(testLargerImagePath, largerImageBuffer);

      const response = await request(app)
        .post('/api/upload/image')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', testLargerImagePath)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('resized');
      expect(response.body.data.resized).toBe(true);

      // Clean up
      fs.unlinkSync(testLargerImagePath);
    });
  });

  describe('POST /api/upload/multiple', () => {
    it('should upload multiple images successfully', async () => {
      const response = await request(app)
        .post('/api/upload/multiple')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('images', testImagePath)
        .attach('images', testImagePath)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body.data.length).toBe(2);
      
      response.body.data.forEach(file => {
        expect(file).toHaveProperty('filename');
        expect(file).toHaveProperty('url');
      });
    });

    it('should handle mixed valid and invalid files', async () => {
      const response = await request(app)
        .post('/api/upload/multiple')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('images', testImagePath)
        .attach('images', testInvalidFilePath)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.uploaded).toBeInstanceOf(Array);
      expect(response.body.data.errors).toBeInstanceOf(Array);
      expect(response.body.data.uploaded.length).toBe(1);
      expect(response.body.data.errors.length).toBe(1);
    });

    it('should return 400 when no files are provided', async () => {
      const response = await request(app)
        .post('/api/upload/multiple')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('No files uploaded');
    });

    it('should limit number of files', async () => {
      const response = await request(app)
        .post('/api/upload/multiple')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('images', testImagePath)
        .attach('images', testImagePath)
        .attach('images', testImagePath)
        .attach('images', testImagePath)
        .attach('images', testImagePath)
        .attach('images', testImagePath) // 6 files, limit is usually 5
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Too many files');
    });
  });

  describe('DELETE /api/upload/:filename', () => {
    let testFilename;

    beforeEach(async () => {
      // Upload a file to delete
      const uploadResponse = await request(app)
        .post('/api/upload/image')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', testImagePath);
      
      testFilename = uploadResponse.body.data.filename;
    });

    it('should delete uploaded file with admin token', async () => {
      const response = await request(app)
        .delete(`/api/upload/${testFilename}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('File deleted successfully');

      // Verify file is deleted
      const filePath = path.join(__dirname, '../../uploads', testFilename);
      expect(fs.existsSync(filePath)).toBe(false);
    });

    it('should delete uploaded file with staff token', async () => {
      const response = await request(app)
        .delete(`/api/upload/${testFilename}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
    });

    it('should return 403 for customer users', async () => {
      await request(app)
        .delete(`/api/upload/${testFilename}`)
        .set('Authorization', `Bearer ${customerToken}`)
        .expect(403);
    });

    it('should return 404 for non-existent file', async () => {
      const response = await request(app)
        .delete('/api/upload/non-existent-file.jpg')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('File not found');
    });

    it('should validate filename format', async () => {
      const response = await request(app)
        .delete('/api/upload/../../../etc/passwd')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Invalid filename');
    });
  });

  describe('GET /api/upload/list', () => {
    beforeAll(async () => {
      // Upload some test files
      await request(app)
        .post('/api/upload/image')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', testImagePath);
      
      await request(app)
        .post('/api/upload/image')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', testImagePath);
    });

    it('should list uploaded files for admin', async () => {
      const response = await request(app)
        .get('/api/upload/list')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body.data.length).toBeGreaterThan(0);
      
      response.body.data.forEach(file => {
        expect(file).toHaveProperty('filename');
        expect(file).toHaveProperty('size');
        expect(file).toHaveProperty('uploadDate');
        expect(file).toHaveProperty('url');
      });
    });

    it('should list uploaded files for staff', async () => {
      const response = await request(app)
        .get('/api/upload/list')
        .set('Authorization', `Bearer ${staffToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('should return 403 for customer users', async () => {
      await request(app)
        .get('/api/upload/list')
        .set('Authorization', `Bearer ${customerToken}`)
        .expect(403);
    });

    it('should support pagination', async () => {
      const response = await request(app)
        .get('/api/upload/list?page=1&limit=5')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body.pagination).toHaveProperty('page');
      expect(response.body.pagination).toHaveProperty('limit');
      expect(response.body.pagination).toHaveProperty('total');
    });

    it('should filter by file type', async () => {
      const response = await request(app)
        .get('/api/upload/list?type=image')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.forEach(file => {
        expect(file.filename).toMatch(/\.(jpg|jpeg|png|gif|webp)$/i);
      });
    });
  });

  describe('GET /uploads/:filename', () => {
    let testFilename;

    beforeAll(async () => {
      // Upload a file to serve
      const uploadResponse = await request(app)
        .post('/api/upload/image')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', testImagePath);
      
      testFilename = uploadResponse.body.data.filename;
    });

    it('should serve uploaded files', async () => {
      const response = await request(app)
        .get(`/uploads/${testFilename}`)
        .expect(200);

      expect(response.headers['content-type']).toMatch(/image/);
      expect(response.body).toBeInstanceOf(Buffer);
    });

    it('should return 404 for non-existent files', async () => {
      await request(app)
        .get('/uploads/non-existent-file.jpg')
        .expect(404);
    });

    it('should set proper cache headers', async () => {
      const response = await request(app)
        .get(`/uploads/${testFilename}`)
        .expect(200);

      expect(response.headers).toHaveProperty('cache-control');
      expect(response.headers['cache-control']).toContain('max-age');
    });
  });
});
