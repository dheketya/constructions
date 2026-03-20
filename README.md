# Construction Materials Store Management System

A full-stack web application for managing a construction materials retail store, featuring inventory management, point-of-sale, supplier/procurement management, and business analytics.

## Tech Stack

- **Frontend**: React + Vite, Tailwind CSS, Zustand, React Query, Recharts
- **Backend**: Node.js + Express, Prisma ORM, JWT Authentication
- **Database**: PostgreSQL

## Prerequisites

- Node.js 18+
- PostgreSQL 14+

## Setup

### 1. Database

Create a PostgreSQL database:

```sql
CREATE DATABASE construction_store;
```

### 2. Backend Setup

```bash
cd server

# Install dependencies
npm install

# Configure environment
# Edit .env and set your DATABASE_URL
# DATABASE_URL="postgresql://postgres:yourpassword@localhost:5432/construction_store"

# Push schema to database
npx prisma db push

# Seed with sample data
npm run db:seed

# Start server
npm run dev
```

### 3. Frontend Setup

```bash
cd client

# Install dependencies
npm install

# Start dev server
npm run dev
```

### 4. Access

- Frontend: http://localhost:3000
- API: http://localhost:5000

### Default Login Credentials

| Role      | Email               | Password     |
|-----------|---------------------|--------------|
| Admin     | admin@store.com     | admin123     |
| Cashier   | cashier@store.com   | cashier123   |
| Warehouse | warehouse@store.com | warehouse123 |

## Modules

### Inventory Management
- Product catalog with categories, SKU/barcode
- **Flexible Unit Conversion Engine**: sell nails by piece, bundle, or kg from same stock
- Batch receiving with traceability
- Stock adjustments with reason codes
- Low stock alerts and reorder triggers
- Full stock movement history

### Point of Sale (POS)
- Fast product search by name/SKU/barcode
- Multi-unit selling with auto stock deduction
- Walk-in and registered customer sales
- Line item and order-level discounts
- Multiple payment methods (Cash, GCash, Bank Transfer, Credit)
- Invoice generation

### Supplier & Purchase Management
- Supplier directory with payment terms
- Purchase order creation and tracking
- Partial delivery recording
- Automatic stock increase on goods receipt
- Accounts payable tracking

### Reports & Analytics
- Dashboard with daily overview
- Sales reports by date/product/category/cashier
- Profit & loss analysis
- Best sellers and slow movers
- Stock movement reports
- Supplier spend analysis

## User Roles

| Role      | Access                                                    |
|-----------|-----------------------------------------------------------|
| Admin     | Full access to all modules                                |
| Cashier   | POS, sales, customers, product viewing                    |
| Warehouse | Inventory receiving, stock adjustments, purchase orders   |

## API Endpoints

- `POST /api/auth/login` - Login
- `POST /api/auth/register` - Register user
- `GET /api/products` - List products
- `POST /api/sales` - Create sale
- `GET /api/reports/dashboard` - Dashboard data
- See route files for complete API documentation
