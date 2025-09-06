# แผนพัฒนาระบบจัดการร้านกาแฟ (Coffee Shop Management System)

## Phase 1: Authentication & Basic UI (Week 1-2)

### 1.1 Database Schema (PostgreSQL)
```sql
-- Users table
users:
- id (SERIAL PRIMARY KEY)
- username (VARCHAR(50) UNIQUE NOT NULL)
- email (VARCHAR(100) UNIQUE NOT NULL)
- password (VARCHAR(255) NOT NULL) -- hashed
- first_name (VARCHAR(50))
- last_name (VARCHAR(50))
- phone (VARCHAR(20))
- role (ENUM: 'admin', 'staff', 'customer')
- is_active (BOOLEAN DEFAULT true)
- created_at (TIMESTAMP DEFAULT NOW())
- updated_at (TIMESTAMP DEFAULT NOW())

-- Customer_profiles table (สำหรับลูกค้า)
customer_profiles:
- id (SERIAL PRIMARY KEY)
- user_id (INTEGER REFERENCES users(id))
- date_of_birth (DATE)
- points (INTEGER DEFAULT 0)
- membership_level (ENUM: 'bronze', 'silver', 'gold')
- created_at (TIMESTAMP DEFAULT NOW())
```

### 1.2 Backend Structure (Node.js + Express)
```
backend/
├── server.js
├── config/
│   ├── database.js
│   └── auth.js
├── controllers/
│   └── authController.js
├── middleware/
│   ├── auth.js
│   └── validation.js
├── models/
│   ├── User.js
│   └── CustomerProfile.js
├── routes/
│   └── auth.js
└── utils/
    ├── jwt.js
    └── bcrypt.js
```

### 1.3 Frontend Structure (Angular)
```
src/app/
├── core/
│   ├── guards/
│   │   └── auth.guard.ts
│   ├── interceptors/
│   │   └── auth.interceptor.ts
│   └── services/
│       └── auth.service.ts
├── shared/
│   ├── components/
│   │   ├── header/
│   │   ├── sidebar/
│   │   └── loading/
│   └── models/
│       └── user.model.ts
├── features/
│   ├── auth/
│   │   ├── login/
│   │   ├── register/
│   │   └── auth.module.ts
│   └── dashboard/
│       └── dashboard.component.ts
└── app-routing.module.ts
```

### 1.4 หน้าที่ต้องสร้าง (Phase 1)
1. **Landing Page**
   - Hero section แสดงแบรนด์ร้านกาแฟ
   - เมนูหลัก (เมนูกาแฟ, โปรโมชั่น, เกี่ยวกับเรา)
   - ปุ่ม Login/Register

2. **Login Page**
   - Form: email/username, password
   - Remember me checkbox
   - Forgot password link
   - Register link

3. **Register Page**
   - Form: username, email, password, confirm password, first_name, last_name, phone
   - Terms & conditions checkbox
   - Login link

4. **Dashboard Layout**
   - Header with user info และ logout
   - Sidebar navigation (จะเพิ่มเติมใน phase ต่อไป)
   - Main content area

---

## Phase 2: Menu Management (Week 3-4)

### 2.1 Database Schema เพิ่มเติม
```sql
-- Categories table
categories:
- id (SERIAL PRIMARY KEY)
- name (VARCHAR(100) NOT NULL)
- description (TEXT)
- is_active (BOOLEAN DEFAULT true)
- created_at (TIMESTAMP DEFAULT NOW())

-- Products table
products:
- id (SERIAL PRIMARY KEY)
- category_id (INTEGER REFERENCES categories(id))
- name (VARCHAR(100) NOT NULL)
- description (TEXT)
- price (DECIMAL(10,2) NOT NULL)
- image_url (VARCHAR(255))
- is_available (BOOLEAN DEFAULT true)
- created_at (TIMESTAMP DEFAULT NOW())
- updated_at (TIMESTAMP DEFAULT NOW())
```

### 2.2 Features
- CRUD การจัดการหมวดหมู่สินค้า
- CRUD การจัดการเมนูกาแฟ
- อัพโลดรูปภาพสินค้า
- หน้าแสดงเมนูสำหรับลูกค้า

---

## Phase 3: Order System (Week 5-6)

### 3.1 Database Schema เพิ่มเติม
```sql
-- Orders table
orders:
- id (SERIAL PRIMARY KEY)
- customer_id (INTEGER REFERENCES users(id))
- order_number (VARCHAR(20) UNIQUE)
- total_amount (DECIMAL(10,2))
- status (ENUM: 'pending', 'preparing', 'ready', 'completed', 'cancelled')
- order_type (ENUM: 'dine_in', 'takeaway', 'delivery')
- created_at (TIMESTAMP DEFAULT NOW())

-- Order_items table
order_items:
- id (SERIAL PRIMARY KEY)
- order_id (INTEGER REFERENCES orders(id))
- product_id (INTEGER REFERENCES products(id))
- quantity (INTEGER NOT NULL)
- price (DECIMAL(10,2) NOT NULL)
- notes (TEXT)
```

### 3.2 Features
- ระบบตะกร้าสินค้า
- สั่งซื้อและชำระเงิน
- ติดตามสถานะออเดอร์
- หน้าจัดการออเดอร์สำหรับพนักงาน

---

## Phase 4: Customer Management & Loyalty (Week 7-8)

### 4.1 Database Schema เพิ่มเติม
```sql
-- Point_transactions table
point_transactions:
- id (SERIAL PRIMARY KEY)
- customer_id (INTEGER REFERENCES users(id))
- order_id (INTEGER REFERENCES orders(id))
- points (INTEGER)
- transaction_type (ENUM: 'earn', 'redeem')
- description (TEXT)
- created_at (TIMESTAMP DEFAULT NOW())

-- Promotions table
promotions:
- id (SERIAL PRIMARY KEY)
- name (VARCHAR(100))
- description (TEXT)
- discount_type (ENUM: 'percentage', 'fixed', 'points')
- discount_value (DECIMAL(10,2))
- min_order_amount (DECIMAL(10,2))
- start_date (DATE)
- end_date (DATE)
- is_active (BOOLEAN DEFAULT true)
```

### 4.2 Features
- ระบบสะสมแต้ม
- ระบบโปรโมชั่นและส่วนลด
- หน้าโปรไฟล์ลูกค้า
- ประวัติการสั่งซื้อ

---

## Phase 5: Inventory & Reports (Week 9-10)

### 5.1 Database Schema เพิ่มเติม
```sql
-- Inventory table
inventory:
- id (SERIAL PRIMARY KEY)
- product_id (INTEGER REFERENCES products(id))
- stock_quantity (INTEGER DEFAULT 0)
- min_stock_level (INTEGER DEFAULT 0)
- cost_per_unit (DECIMAL(10,2))
- last_updated (TIMESTAMP DEFAULT NOW())

-- Sales_reports table (สำหรับ cache รายงาน)
sales_reports:
- id (SERIAL PRIMARY KEY)
- report_date (DATE)
- total_orders (INTEGER)
- total_revenue (DECIMAL(10,2))
- best_selling_product_id (INTEGER)
- created_at (TIMESTAMP DEFAULT NOW())
```

### 5.2 Features
- จัดการสต็อกสินค้า
- รายงานยอดขายรายวัน/เดือน
- รายงานสินค้าขายดี
- แจ้งเตือนสต็อกเหลือน้อย

---

## Phase 6: Advanced Features (Week 11-12)

### 6.1 Features เพิ่มเติม
- ระบบแจ้งเตือน (Notifications)
- Export รายงานเป็น PDF/Excel
- ระบบ Reviews และ Ratings
- Integration กับ Payment Gateway
- Mobile responsive optimization

---

## เทคโนโลยีที่ใช้
- **Frontend**: Angular 17+, Angular Material/PrimeNG
- **Backend**: Node.js, Express.js, JWT Authentication
- **Database**: PostgreSQL
- **Others**: Multer (file upload), bcrypt (password hashing), Nodemailer (email)