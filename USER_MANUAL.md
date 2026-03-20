# Construction Materials Store - User Manual

## Table of Contents
1. [Getting Started](#getting-started)
2. [Dashboard](#dashboard)
3. [Products Management](#products-management)
4. [Inventory Management](#inventory-management)
5. [Point of Sale (POS)](#point-of-sale-pos)
6. [Sales History](#sales-history)
7. [Customers](#customers)
8. [Suppliers](#suppliers)
9. [Purchase Orders](#purchase-orders)
10. [Reports](#reports)
11. [User Management](#user-management)

---

## Getting Started

### Login
1. Open your browser and navigate to `http://localhost:3000`
2. Enter your email and password
3. Click **Sign In**

### Default Accounts

| Role      | Email               | Password    | Access Level |
|-----------|---------------------|-------------|--------------|
| Admin     | admin@store.com     | admin123    | Full access  |
| Cashier   | cashier@store.com   | cashier123  | POS, Sales, Customers, Products (view) |
| Warehouse | warehouse@store.com | warehouse123| Inventory, Purchase Orders, Products (view) |

### Role Permissions

| Feature           | Admin | Cashier | Warehouse |
|-------------------|-------|---------|-----------|
| Dashboard         | Yes   | Yes     | Yes       |
| Products (view)   | Yes   | Yes     | Yes       |
| Products (edit)   | Yes   | No      | No        |
| Inventory         | Yes   | No      | Yes       |
| Point of Sale     | Yes   | Yes     | No        |
| Sales History     | Yes   | Yes     | No        |
| Customers         | Yes   | Yes     | No        |
| Suppliers         | Yes   | No      | No        |
| Purchase Orders   | Yes   | No      | Yes       |
| Reports           | Yes   | No      | No        |
| User Management   | Yes   | No      | No        |

---

## Dashboard

The Dashboard provides a real-time overview of your store operations.

### Stat Cards
- **Today's Sales** - Total revenue for today in USD
- **Today's Transactions** - Number of sales transactions today
- **Low Stock Alerts** - Count of products below reorder level (highlighted in yellow when > 0)
- **Total Products** - Total number of active products

### Top Products Chart
- Bar chart showing the top 5 products by revenue this month

### Recent Sales
- List of the 5 most recent sales with invoice number, customer, total, and time

### Low Stock Table
- Products where current stock is at or below the reorder level
- **Red badge** = Out of Stock (0 qty)
- **Yellow badge** = Low Stock (below reorder level)

> The dashboard auto-refreshes every 60 seconds.

---

## Products Management

**Access**: All roles can view | Admin can add/edit/delete

### Viewing Products
1. Navigate to **Products** from the sidebar
2. Use the **search bar** to find products by name, SKU, or barcode
3. Use the **category filter** dropdown to filter by category
4. Products with stock below reorder level are shown in red text

### Adding a Product (Admin)
1. Click **Add Product** button
2. Fill in required fields:
   - **Name** - Product name
   - **SKU** - Unique stock keeping unit code
   - **Base Unit** - The smallest unit of measurement (e.g., piece, kg, meter)
   - **Category** - Product category
   - **Cost Price ($)** - Purchase cost per base unit
   - **Sell Price ($)** - Selling price per base unit
3. Optional fields:
   - **Barcode** - Product barcode (must be unique)
   - **Description** - Product description
   - **Reorder Level** - Minimum stock quantity before reorder alert
   - **Location** - Warehouse shelf/aisle location
4. **Unit Conversions** (optional but recommended):
   - Click **Add Unit** to define alternative selling units
   - Example: If base unit is "kg", add "sack (40kg)" with factor 40 and sell price $55
   - The **factor** means how many base units equal 1 of this unit
5. Click **Save**

### Unit Conversion Examples

| Product        | Base Unit | Conversion Unit     | Factor | Meaning                    |
|----------------|-----------|---------------------|--------|----------------------------|
| Common Nail    | kg        | bundle (100 pcs)    | 0.5    | 1 bundle = 0.5 kg          |
| Portland Cement| bag       | pallet (10 bags)    | 10     | 1 pallet = 10 bags         |
| Washed Sand    | kg        | sako (sack ~40kg)   | 40     | 1 sack = 40 kg             |
| THHN Wire      | meter     | roll (150m)         | 150    | 1 roll = 150 meters        |

### Editing a Product (Admin)
1. Click the **Edit** icon on the product row
2. Modify the desired fields
3. Click **Save**

### Deleting a Product (Admin)
1. Click the **Delete** icon on the product row
2. Confirm the deletion
> Products are soft-deleted (set to inactive), not permanently removed.

---

## Inventory Management

**Access**: Admin, Warehouse

### Tab 1: Stock Levels
- View current stock quantities for all products
- Toggle **Low Stock Only** to filter products below reorder level
- Click any product row to view its **movement history** (all receipts and adjustments over time)
- Status indicators:
  - **Green "In Stock"** - Stock above reorder level
  - **Yellow "Low Stock"** - Stock at or below reorder level
  - **Red "Out of Stock"** - Zero stock

### Tab 2: Receive Stock
Use this to manually receive stock (outside of Purchase Orders).

1. Select a **Product** from the dropdown
2. Enter **Quantity Received** (in base unit)
3. Enter **Unit Cost** per base unit
4. Optionally enter a **Batch Reference** (e.g., delivery receipt number)
5. Click **Receive Stock**

> Stock quantity is automatically increased. A stock batch record is created for tracking.

### Tab 3: Adjustments
Use this for stock corrections, damage write-offs, or shrinkage.

1. Select a **Product**
2. Enter **Quantity Change** (positive to add, negative to deduct)
3. Select a **Reason**: DAMAGE, CORRECTION, SHRINKAGE, RETURN, or OTHER
4. Add optional **Notes** explaining the adjustment
5. Click **Submit Adjustment**

> The "after adjustment" preview shows what the new stock level will be.

---

## Point of Sale (POS)

**Access**: Admin, Cashier

### Making a Sale

#### Step 1: Add Products to Cart
1. Use the **search bar** (auto-focused) to find products by name or SKU
2. Click a product card to add it to the cart
3. Clicking the same product again increases the quantity

#### Step 2: Configure Cart Items
For each item in the cart, you can:
- **Change Unit** - Select from base unit or any configured unit conversion (e.g., sell by "sack" instead of "kg")
- **Adjust Quantity** - Use +/- buttons or type directly
- **Edit Unit Price** - Override the default price if needed
- **Add Line Discount** - Enter a discount amount for this specific item
- **Remove Item** - Click the trash icon

> When you change the unit, the price automatically updates to the configured sell price for that unit.

#### Step 3: Apply Overall Discount (Optional)
- Enter a **discount amount** or switch to **percentage** mode
- The discount is applied to the subtotal

#### Step 4: Select Customer (Optional)
- Search and select a customer from the dropdown
- Required if using CREDIT payment method

#### Step 5: Choose Payment Method
- **CASH** - Enter amount tendered, change is calculated automatically
- **BANK_TRANSFER** - Enter reference number
- **GCASH** - Enter reference number
- **CREDIT** - Full amount charged to customer's account (requires customer selection)
- **PARTIAL** - Split payment across multiple methods (e.g., part cash + part GCash)

#### Step 6: Complete Sale
1. Click **Complete Sale**
2. A success toast shows the generated invoice number (format: INV-YYYYMMDD-NNNN)
3. Cart is automatically cleared

### Important Notes
- Stock is automatically deducted in base units when a sale is completed
- If selling in a converted unit (e.g., "sack"), the system calculates the correct base unit deduction
- You cannot sell more than available stock

---

## Sales History

**Access**: Admin, Cashier

### Viewing Sales
1. Navigate to **Sales History**
2. Filter by:
   - **Date Range** - From/To date pickers
   - **Status** - QUOTATION, SALES_ORDER, INVOICE, COMPLETED, VOID
3. Click the **eye icon** to view full sale details

### Sale Detail View
- **Items**: Product name, unit, quantity, unit price, subtotal
- **Payments**: Payment method, amount, reference number
- **Summary**: Total, paid amount

### Voiding a Sale (Admin Only)
1. Click the **void icon** on a sale row
2. Confirm in the dialog
3. Effects:
   - Sale status changes to VOID
   - Stock is restored (added back) for all items
   - Customer balance is adjusted if credit was involved

---

## Customers

**Access**: Admin, Cashier

### Viewing Customers
- Search by name, phone, or email
- Table shows: Name, Phone, Email, Credit Limit, Balance Due

### Adding a Customer
1. Click **Add Customer**
2. Fill in:
   - **Name** (required)
   - **Phone** (optional)
   - **Email** (optional)
   - **Address** (optional)
   - **Credit Limit** - Maximum credit allowed (default: $0)
3. Click **Save**

### Customer Statement
1. Click the **statement icon** on a customer row
2. View chronological transaction history:
   - **Debits** - Sales charged to the customer
   - **Credits** - Payments received
   - **Running Balance** - Current outstanding amount

---

## Suppliers

**Access**: Admin only

### Managing Suppliers
- Search by name, contact person, email, or phone
- View supplier details: Name, Contact Person, Phone, Payment Terms, Balance Due

### Adding a Supplier
1. Click **Add Supplier**
2. Fill in: Name, Contact Person, Phone, Email, Address, Payment Terms (e.g., "Net 30", "COD")
3. Click **Save**

### Recording a Supplier Payment
1. Click the **payment icon** on a supplier row
2. Enter:
   - **Amount** - Payment amount
   - **Method** - CASH, BANK_TRANSFER, GCASH
   - **Reference No** (optional)
   - **Notes** (optional)
3. Click **Submit Payment**

> The supplier's balance due is automatically reduced by the payment amount.

---

## Purchase Orders

**Access**: Admin (full), Warehouse (receive only)

### PO Workflow
```
DRAFT → SENT → PARTIAL (partial receipt) → RECEIVED (fully received)
                  ↓
              CANCELLED
```

### Creating a Purchase Order (Admin)
1. Click **Create PO**
2. Select a **Supplier**
3. Add items:
   - Search and select a product
   - Enter unit, quantity ordered, and unit cost
   - The line total is calculated automatically
4. Set optional **Expected Date** and **Notes**
5. Click **Create**
6. PO number is auto-generated: PO-YYYYMMDD-NNNN

### Receiving Goods (Admin, Warehouse)
1. Find the PO in the list and click **Receive**
2. For each PO item, enter the **quantity received**
   - You can do partial receives (e.g., receive 50 of 100 ordered)
3. Click **Receive Goods**
4. Effects:
   - Product stock is increased (converted to base units if needed)
   - Stock batch record is created
   - PO status updates to PARTIAL or RECEIVED
   - Supplier balance due is increased by the received cost

### Cancelling a PO (Admin)
- Only DRAFT or SENT POs can be cancelled
- Click the cancel icon and confirm

---

## Reports

**Access**: Admin only

All reports support date range filtering (From/To).

### Sales Report
- **Summary Cards**: Total Sales, Transaction Count, Average Sale
- **Bar Chart**: Sales trend over time (grouped by day/week/month)
- **Table**: Detailed breakdown by period

### Profit & Loss
- Revenue vs. Cost analysis per product
- Profit amount and margin percentage
- Color-coded margin badges (green for healthy margins)

### Stock Movement
- Timeline of all stock receipts and adjustments
- Filter by specific product
- Shows: Date, Type (Receipt/Adjustment), Quantity, User, Notes

### Best Sellers
- **Top 10** products by revenue
- **Bottom 10** products by revenue
- Helps identify your most and least profitable items

### Supplier Spend
- Total purchase order spend per supplier
- Excludes cancelled POs
- Useful for negotiating volume discounts

---

## User Management

**Access**: Admin only

### Viewing Users
- Table shows: Name, Email, Role, Status (Active/Inactive)

### Adding a User
1. Click **Add User**
2. Fill in: Name, Email, Password, Role (ADMIN/CASHIER/WAREHOUSE)
3. Click **Create**

### Editing a User
1. Click the **edit icon** on a user row
2. Modify: Name, Email, Role, Active status (toggle switch)
3. Click **Save**

### Resetting a User's Password
1. Click the **key icon** on a user row
2. Enter the new password
3. Click **Reset Password**

---

## Currency

The system uses **US Dollar ($)** as the primary currency. All prices, totals, and financial reports are displayed in USD format (e.g., $1,250.00).

Khmer Riel (៛) formatting is also available in the system for dual-currency display when needed.

---

## Quick Reference

### Keyboard Shortcuts
- **POS Search**: Auto-focused on page load - just start typing

### Invoice Format
- Sales: `INV-YYYYMMDD-NNNN` (e.g., INV-20260311-0001)
- Purchase Orders: `PO-YYYYMMDD-NNNN` (e.g., PO-20260311-0001)

### Stock Management Rules
- Stock is always tracked in **base units** internally
- Unit conversions handle the math automatically
- Stock cannot go negative (sales are rejected if insufficient)
- Voiding a sale restores the stock
- Returns create stock adjustment records

### Data Safety
- Products are soft-deleted (deactivated, not permanently removed)
- Sales can be voided but not deleted
- All stock movements are tracked with timestamps and user info
