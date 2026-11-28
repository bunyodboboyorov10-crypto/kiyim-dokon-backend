# STYLESTORE — Multi-Branch Fashion E-commerce & Retail Management System

STYLESTORE is a robust enterprise backend and database architecture built for multi-branch retail and e-commerce fashion stores.

---

## 🛠 Tech Stack
- **Runtime & Framework:** Node.js & Express.js (TypeScript)
- **Database:** MongoDB with Mongoose ODM
- **Authentication & Security:** JWT (Access + Refresh tokens), bcryptjs, Helmet, CORS, Zod schema validation
- **File Uploads:** Multer with Cloudinary integration & local fallback

---

## 📂 Architecture & Directory Structure
```
/backend
├── src/
│   ├── config/             # DB, Environment variables, Cloudinary
│   ├── models/             # Mongoose Schemas (User, Product, Category, Branch, Inventory, Order, InventoryLog, Discount, Review)
│   ├── middlewares/        # Auth, RBAC, Error Handler, Zod Validator, Multer
│   ├── controllers/        # Express Route Controllers
│   ├── routes/             # REST API Endpoints
│   ├── services/           # InventoryService, OrderService, DiscountService
│   ├── utils/              # Seed script, ApiResponse, Token helpers, Slug generator
│   ├── app.ts              # Express App setup & middleware pipeline
│   └── server.ts           # Server bootstrap & database connection
├── uploads/                # Local file storage fallback
├── .env.example            # Environment variables blueprint
├── package.json
└── tsconfig.json
```

---

## 🛡 Roles & Access Control (RBAC)
| Role | Capabilities | Scoped To |
|---|---|---|
| `super_admin` | Full system control: branches, staff, products, categories, all orders, global reports | All Branches |
| `branch_admin` | Manage branch inventory, view branch orders, update branch order statuses, branch sales | Assigned `branchId` |
| `warehouse_manager` | Manage stock-in, stock-out, stock transfers, view inventory logs and low-stock alerts | Assigned `branchId` |
| `customer` | Browse catalog, place orders, view personal order history, add reviews, manage favorites | Self only |

---

## ⚡ Critical Business Logic & Concurrency Control
1. **Atomic Inventory & Race Condition Prevention:**
   - Order reservation uses atomic `findOneAndUpdate` with MongoDB `$expr: { $gte: [{ $subtract: ['$stock', '$reservedStock'] }, quantity] }`.
   - Prevents overselling when two shoppers checkout the last stock simultaneously.
   - If any item in a multi-item cart fails to reserve, automatic rollback releases any prior reserved items.
2. **Order Lifecycle Automation:**
   - **Order Created (`pending`):** Server verifies product prices and active discounts. Increases `reservedStock` atomically; creates `order_reserved` in `InventoryLog`.
   - **Order Confirmed (`confirmed`):** Atomically deducts both `stock` and `reservedStock` (`$inc: { stock: -qty, reservedStock: -qty }`), increments `soldCount`, and creates `order_confirmed` in `InventoryLog`.
   - **Order Cancelled (`cancelled`):** If pending, releases `reservedStock`. If already confirmed, restores `stock` and adjusts `soldCount`. Creates `order_cancelled` in `InventoryLog`.

---

## 🚀 Getting Started

### 1. Install Dependencies
```bash
cd backend
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env`:
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/stylestore
JWT_ACCESS_SECRET=stylestore_super_secret_access_jwt_key_2026
JWT_REFRESH_SECRET=stylestore_super_secret_refresh_jwt_key_2026
JWT_ACCESS_EXPIRES_IN=1h
JWT_REFRESH_EXPIRES_IN=7d
CORS_ORIGIN=*

# Cloudinary (Optional - falls back to local uploads/ if blank)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

### 3. Seed Realistic Database
Seeds 1 Super Admin, 2 Branches, 2 Branch Admins, 1 Warehouse Manager, 1 Customer, 5 Categories, 12 Fashion Products, and complete Inventory:
```bash
npm run seed
```

#### Default Credentials:
- **Super Admin:** `admin@stylestore.uz` / `Password123!`
- **Chilonzor Admin:** `chilonzor.admin@stylestore.uz` / `Password123!`
- **Yunusobod Admin:** `yunusobod.admin@stylestore.uz` / `Password123!`
- **Warehouse Manager:** `warehouse.manager@stylestore.uz` / `Password123!`
- **Customer:** `customer@gmail.com` / `Password123!`

### 4. Run Development Server
```bash
npm run dev
```
Server runs at `http://localhost:5000`.

---

## 📡 API Reference Overview

### 🔐 Authentication (`/api/auth`)
- `POST /api/auth/register` — Register customer or staff
- `POST /api/auth/login` — Login & receive JWT tokens
- `POST /api/auth/refresh-token` — Refresh access token
- `GET /api/auth/me` — Get current user profile
- `PATCH /api/auth/me` — Update current user profile

### 👗 Products (`/api/products`)
- `GET /api/products` — Filter products (`search`, `category`, `gender`, `season`, `brand`, `minPrice`, `maxPrice`, `page`, `limit`)
- `GET /api/products/:identifier` — Get product by slug or ID with branch inventory
- `POST /api/products` — Create product (*admin*)
- `PUT /api/products/:id` — Update product (*admin*)
- `DELETE /api/products/:id` — Soft-delete product (*super_admin*)
- `POST /api/products/:id/reviews` — Add review (1-5 rating, comment)
- `GET /api/products/:id/reviews` — Get product reviews

### 🗂 Categories (`/api/categories`)
- `GET /api/categories` — List active categories
- `POST /api/categories` — Create category (*super_admin*)
- `PUT /api/categories/:id` — Update category (*super_admin*)
- `DELETE /api/categories/:id` — Deactivate category (*super_admin*)

### 🏢 Branches (`/api/branches`)
- `GET /api/branches` — List all active branches
- `GET /api/branches/:id` — Branch details
- `POST /api/branches` — Add branch (*super_admin*)
- `PUT /api/branches/:id` — Update branch (*super_admin*)
- `DELETE /api/branches/:id` — Deactivate branch (*super_admin*)

### 📦 Inventory & Stock Control (`/api/inventory`)
- `GET /api/inventory` — List inventory with branch filtering and lowStockOnly filter
- `GET /api/inventory/low-stock` — Items at or below low stock threshold
- `GET /api/inventory/logs` — Complete audit trail of stock changes
- `POST /api/inventory/adjust` — Stock In / Stock Out / Manual Adjustment
- `POST /api/inventory/transfer` — Transfer stock between branches

### 🛒 Orders (`/api/orders`)
- `POST /api/orders` — Place order with atomic stock reservation
- `GET /api/orders/my` — Customer's order history
- `GET /api/orders/:id` — Order details
- `GET /api/orders` — Staff order list with branch scoping & status filters
- `PATCH /api/orders/:id/status` — Advance status (`confirmed`, `processing`, `shipped`, `delivered`, `cancelled`)
- `POST /api/orders/:id/cancel` — Cancel order and release/restore inventory

### 👥 Customers (`/api/customers`)
- `GET /api/customers` — Customer list (*admin*)
- `GET /api/customers/:id` — Customer profile and purchase history (*admin*)
- `POST /api/customers/favorites/toggle` — Toggle favorite item
- `GET /api/customers/favorites` — Get favorite items

### 🏷 Discounts & Promotions (`/api/discounts`)
- `GET /api/discounts` — List promotions
- `POST /api/discounts` — Create percentage or fixed discount (*super_admin*)
- `PUT /api/discounts/:id` — Edit discount (*super_admin*)
- `DELETE /api/discounts/:id` — Delete discount (*super_admin*)

### 📊 Reports & Analytics (`/api/reports`)
- `GET /api/reports/overview` — Revenue, order status breakdowns, low stock count
- `GET /api/reports/sales-by-branch` — Comparative sales across branches (*super_admin*)
- `GET /api/reports/top-products` — Top selling products by volume

### 🖼 File Uploads (`/api/uploads`)
- `POST /api/uploads/single` — Upload single image (Cloudinary or local static storage)
- `POST /api/uploads/multiple` — Upload up to 5 images
