# ☕ Coffee Shop Management System

ระบบจัดการร้านกาแฟแบบครบวงจร พัฒนาด้วย **Angular 17+** และ **Node.js + Express.js** พร้อมฟีเจอร์ POS, การจัดการลูกค้า, สต็อกสินค้า และระบบรายงานขั้นสูง

[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![Angular](https://img.shields.io/badge/Angular-17+-red.svg)](https://angular.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15+-blue.svg)](https://postgresql.org/)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## 🚀 คุณสมบัติหลัก

### Phase 1: Authentication & Basic UI ✅
- ✅ ระบบเข้าสู่ระบบและสมัครสมาชิก
- ✅ JWT Authentication พร้อม Refresh Token
- ✅ ระบบจัดการผู้ใช้ (Admin, Staff, Customer)
- ✅ Landing Page และ Dashboard
- ✅ ลืมรหัสผ่านและรีเซ็ตรหัสผ่าน
- ✅ Role-based Access Control

### Phase 2: Menu Management ✅
- ✅ จัดการหมวดหมู่สินค้า (CRUD)
- ✅ จัดการเมนูกาแฟและเครื่องดื่ม
- ✅ อัพโลดและจัดการรูปภาพสินค้า
- ✅ หน้าแสดงเมนูสำหรับลูกค้า
- ✅ ระบบค้นหาและกรองสินค้า

### Phase 3: Order System ✅
- ✅ ระบบตะกร้าสินค้าแบบ Real-time
- ✅ สั่งซื้อและชำระเงิน
- ✅ ติดตามสถานะออเดอร์
- ✅ จัดการออเดอร์สำหรับพนักงาน
- ✅ ระบบคิวและการแจ้งเตือน

### Phase 4: Customer Management & Loyalty ✅
- ✅ ระบบสะสมแต้ม (Earn/Redeem/Expire)
- ✅ ระบบโปรโมชั่นและส่วนลด
- ✅ หน้าโปรไฟล์ลูกค้า
- ✅ ประวัติการสั่งซื้อ
- ✅ Birthday Rewards และ Membership Levels

### Phase 5: Inventory & Reports ✅
- ✅ จัดการสต็อกสินค้า (CRUD, Stock Levels)
- ✅ รายงานยอดขายรายวัน/เดือน/ปี
- ✅ รายงานสินค้าขายดี และ Category Revenue
- ✅ แจ้งเตือนสต็อกเหลือน้อยและวันหมดอายุ
- ✅ Dashboard Analytics พร้อม Charts
- ✅ ติดตามการเคลื่อนไหวสต็อก

### Phase 6: Advanced Features ✅
- ✅ ระบบแจ้งเตือน (Push Notifications)
- ✅ Export รายงานเป็น PDF/Excel
- ✅ ระบบ Reviews และ Ratings
- ✅ Integration กับ Payment Gateway
- ✅ Mobile Responsive และ PWA Ready

## 🛠️ เทคโนโลยีที่ใช้

### Frontend
- **Angular 17+** - Framework หลัก
- **Angular Material** - UI Components
- **TypeScript** - Programming Language
- **SCSS** - Styling
- **RxJS** - Reactive Programming

### Backend
- **Node.js** - Runtime Environment
- **Express.js** - Web Framework
- **PostgreSQL** - Database
- **JWT** - Authentication
- **bcryptjs** - Password Hashing
- **Multer** - File Upload
- **Nodemailer** - Email Service

### DevOps & Deployment
- **Vercel** - Frontend Hosting
- **Heroku/Railway** - Backend Hosting
- **PostgreSQL Cloud** - Database Hosting

## 📋 ข้อกำหนดระบบ

### สำหรับการพัฒนา
- Node.js >= 18.0.0
- npm >= 9.0.0
- PostgreSQL >= 13
- Angular CLI >= 17.0.0

### สำหรับการใช้งาน
- เบราว์เซอร์ที่รองรับ ES2022
- JavaScript เปิดใช้งาน
- อินเทอร์เน็ตสำหรับการเชื่อมต่อ API

## 🚀 การติดตั้งและใช้งาน

### 1. Clone Repository
\`\`\`bash
git clone <repository-url>
cd coffee-shopC-v2-main
\`\`\`

### 2. ติดตั้ง Dependencies
\`\`\`bash
# Install root dependencies
npm install

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
\`\`\`

### 3. ตั้งค่า Environment Variables

#### Backend (.env)
\`\`\`bash
cp backend/.env.example backend/.env
\`\`\`

แก้ไขไฟล์ \`backend/.env\`:
\`\`\`env
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=coffee_shop_db
DB_USER=postgres
DB_PASSWORD=your_password

# JWT Configuration
JWT_SECRET=your_super_secret_jwt_key_here
JWT_EXPIRES_IN=7d

# Server Configuration
PORT=3000
NODE_ENV=development
\`\`\`

#### Frontend Environment
แก้ไขไฟล์ \`frontend/src/environments/environment.ts\` ตามต้องการ

### 4. ตั้งค่าฐานข้อมูล

#### สร้างฐานข้อมูล PostgreSQL
```sql
CREATE DATABASE coffee_shop_db;
```

#### รัน Migration
```bash
cd backend
npm run migrate
```

#### Seed ข้อมูลตัวอย่าง (ไม่บังคับ)
```bash
npm run seed
```

### 5. เริ่มใช้งาน

#### Development Mode
```bash
# เริ่ม Backend และ Frontend พร้อมกัน
npm run dev

# หรือเริ่มแยกกัน

# Backend (Port 3000)
cd backend
npm run dev

# Frontend (Port 4200)
cd frontend
npm start
\`\`\`

#### Production Build
\`\`\`bash
npm run build
npm start
\`\`\`

## 🌐 การเข้าถึงระบบ

- **Frontend**: http://localhost:4200
- **Backend API**: http://localhost:3000
- **API Health Check**: http://localhost:3000/api/health

## 👥 บทบาทผู้ใช้

### Admin (ผู้ดูแลระบบ)
- จัดการผู้ใช้ทั้งหมด
- ดูรายงานและสถิติ
- จัดการเมนูและสินค้า
- จัดการคำสั่งซื้อ
- จัดการสต็อกและคลังสินค้า

### Staff (พนักงาน)
- จัดการคำสั่งซื้อ
- จัดการเมนูและสินค้า
- ดูข้อมูลลูกค้า
- จัดการสต็อกสินค้า

### Customer (ลูกค้า)
- สั่งซื้อสินค้า
- ดูประวัติการสั่งซื้อ
- จัดการโปรไฟล์
- สะสมแต้มและใช้โปรโมชั่น

## 🔧 API Documentation

### Authentication Endpoints
- \`POST /api/auth/register\` - สมัครสมาชิก
- \`POST /api/auth/login\` - เข้าสู่ระบบ
- \`POST /api/auth/refresh-token\` - รีเฟรช Token
- \`GET /api/auth/profile\` - ดูโปรไฟล์
- \`PUT /api/auth/profile\` - แก้ไขโปรไฟล์
- \`PUT /api/auth/change-password\` - เปลี่ยนรหัสผ่าน
- \`POST /api/auth/request-password-reset\` - ขอรีเซ็ตรหัสผ่าน
- \`POST /api/auth/reset-password\` - รีเซ็ตรหัสผ่าน

### ตัวอย่างการใช้งาน API

#### การเข้าสู่ระบบ
\`\`\`javascript
const response = await fetch('/api/auth/login', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    email: 'user@example.com',
    password: 'password123'
  })
});

const data = await response.json();
console.log(data.data.tokens.accessToken);
\`\`\`

## 🧪 การทดสอบ

### Backend Tests
\`\`\`bash
cd backend
npm test
npm run test:watch
\`\`\`

### Frontend Tests
\`\`\`bash
cd frontend
ng test
ng test --code-coverage
\`\`\`

## 📦 การ Deploy

### Frontend (Vercel)
1. เชื่อมต่อ Repository กับ Vercel
2. ตั้งค่า Build Command: \`cd frontend && npm install && ng build\`
3. ตั้งค่า Output Directory: \`frontend/dist/coffee-shop-frontend\`
4. ตั้งค่า Environment Variables

### Backend (Railway/Heroku)
1. เชื่อมต่อ Repository
2. ตั้งค่า Environment Variables
3. ตั้งค่า Start Command: \`cd backend && npm start\`

## 🤝 การมีส่วนร่วม

1. Fork Repository
2. สร้าง Feature Branch (\`git checkout -b feature/AmazingFeature\`)
3. Commit การเปลี่ยนแปลง (\`git commit -m 'Add some AmazingFeature'\`)
4. Push ไปยัง Branch (\`git push origin feature/AmazingFeature\`)
5. เปิด Pull Request

## 📝 License

โปรเจกต์นี้ใช้ MIT License - ดูรายละเอียดในไฟล์ [LICENSE](LICENSE)

## 📞 ติดต่อ

- **Project Link**: [GitHub Repository](https://github.com/KittipongChaiya/coffee-shopC-v2-main)
- **Email**: kittipongforwork1@gmail.com

## 🙏 ขอบคุณ

- [Angular](https://angular.io/)
- [Angular Material](https://material.angular.io/)
- [Node.js](https://nodejs.org/)
- [Express.js](https://expressjs.com/)
- [PostgreSQL](https://www.postgresql.org/)

---

**Coffee Shop Management System** - พัฒนาด้วย ❤️ Kittipong Chaiya

