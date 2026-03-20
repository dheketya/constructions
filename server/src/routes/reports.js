const router = require('express').Router();
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

// Authentication required for all routes
router.use(authenticate);

// Dashboard is accessible to all authenticated users
// GET /dashboard - Dashboard overview
router.get('/dashboard', async (req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    // Today's sales
    const todaySalesData = await prisma.sale.aggregate({
      where: {
        createdAt: { gte: todayStart, lte: todayEnd },
        status: { notIn: ['VOID', 'QUOTATION'] },
      },
      _sum: { totalAmount: true },
      _count: { id: true },
    });

    // Low stock count
    const lowStockCount = await prisma.product.count({
      where: {
        active: true,
        stockQty: { lte: prisma.product.fields?.reorderLevel ?? 0 },
      },
    }).catch(async () => {
      // Prisma doesn't support field-to-field comparison directly;
      // use raw query instead
      const result = await prisma.$queryRaw`
        SELECT COUNT(*)::int AS count FROM products
        WHERE active = true AND "stockQty" <= "reorderLevel"
      `;
      return result[0].count;
    });

    // Total active products
    const totalProducts = await prisma.product.count({
      where: { active: true },
    });

    // Total customers
    const totalCustomers = await prisma.customer.count();

    // Recent 5 sales
    const recentSales = await prisma.sale.findMany({
      where: { status: { notIn: ['VOID', 'QUOTATION'] } },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        invoiceNo: true,
        totalAmount: true,
        status: true,
        createdAt: true,
        customer: { select: { name: true } },
      },
    });

    // Low stock items (details for table)
    const lowStockItems = await prisma.$queryRaw`
      SELECT id, name, sku, "baseUnit", "stockQty", "reorderLevel"
      FROM products
      WHERE active = true AND "stockQty" <= "reorderLevel"
      ORDER BY "stockQty" ASC
      LIMIT 10
    `;

    // Unpaid invoices
    const unpaidData = await prisma.sale.aggregate({
      where: { status: 'INVOICE' },
      _sum: { totalAmount: true, paidAmount: true },
      _count: { id: true },
    });

    // Monthly sales trend (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const monthlySales = await prisma.$queryRaw`
      SELECT
        to_char(date_trunc('month', "createdAt"), 'Mon') AS month,
        COALESCE(SUM("totalAmount"), 0)::float AS total,
        COUNT(*)::int AS transactions
      FROM sales
      WHERE "createdAt" >= ${sixMonthsAgo}
        AND status NOT IN ('VOID', 'QUOTATION')
      GROUP BY date_trunc('month', "createdAt")
      ORDER BY date_trunc('month', "createdAt")
    `;

    // Top 5 products by revenue this month
    const topProducts = await prisma.saleItem.groupBy({
      by: ['productId'],
      where: {
        sale: {
          createdAt: { gte: monthStart },
          status: { notIn: ['VOID', 'QUOTATION'] },
        },
      },
      _sum: { total: true, baseQty: true },
      orderBy: { _sum: { total: 'desc' } },
      take: 5,
    });

    // Fetch product names for top products
    const topProductIds = topProducts.map((p) => p.productId);
    const productNames = await prisma.product.findMany({
      where: { id: { in: topProductIds } },
      select: { id: true, name: true, baseUnit: true },
    });
    const productMap = Object.fromEntries(productNames.map((p) => [p.id, p]));

    const topProductsWithNames = topProducts.map((p) => ({
      productId: p.productId,
      productName: productMap[p.productId]?.name || 'Unknown',
      baseUnit: productMap[p.productId]?.baseUnit || '',
      revenue: p._sum.total || 0,
      qtySold: p._sum.baseQty || 0,
    }));

    res.json({
      todaySales: todaySalesData._sum.totalAmount || 0,
      todayTransactions: todaySalesData._count.id || 0,
      lowStockCount: typeof lowStockCount === 'number' ? lowStockCount : 0,
      lowStockItems: lowStockItems.map((i) => ({
        id: i.id,
        name: i.name,
        sku: i.sku,
        baseUnit: i.baseUnit,
        currentStock: Number(i.stockQty),
        reorderLevel: Number(i.reorderLevel),
      })),
      totalProducts,
      totalCustomers,
      unpaidInvoices: {
        count: unpaidData._count.id || 0,
        totalDue: (unpaidData._sum.totalAmount || 0) - (unpaidData._sum.paidAmount || 0),
      },
      monthlySales,
      recentSales: recentSales.map((s) => ({
        id: s.id,
        invoiceNo: s.invoiceNo,
        totalAmount: s.totalAmount,
        status: s.status,
        createdAt: s.createdAt,
        customerName: s.customer?.name || null,
      })),
      topProducts: topProductsWithNames,
    });
  } catch (error) {
    console.error('Dashboard report error:', error);
    res.status(500).json({ message: 'Server error fetching dashboard data' });
  }
});

// All routes below require ADMIN role
router.use(authorize('ADMIN'));

// GET /sales - Sales report with grouping
router.get('/sales', async (req, res) => {
  try {
    const { dateFrom, dateTo, groupBy = 'day' } = req.query;

    if (!dateFrom || !dateTo) {
      return res.status(400).json({ message: 'dateFrom and dateTo are required' });
    }

    const from = new Date(dateFrom);
    from.setHours(0, 0, 0, 0);
    const to = new Date(dateTo);
    to.setHours(23, 59, 59, 999);

    let dateTrunc;
    if (groupBy === 'week') {
      dateTrunc = 'week';
    } else if (groupBy === 'month') {
      dateTrunc = 'month';
    } else {
      dateTrunc = 'day';
    }

    const grouped = await prisma.$queryRaw`
      SELECT
        date_trunc(${dateTrunc}, "createdAt")::date AS period,
        COUNT(*)::int AS "transactionCount",
        COALESCE(SUM("totalAmount"), 0) AS "totalAmount",
        COALESCE(SUM("discountAmount"), 0) AS "totalDiscount",
        COALESCE(SUM("taxAmount"), 0) AS "totalTax"
      FROM sales
      WHERE "createdAt" >= ${from}
        AND "createdAt" <= ${to}
        AND status NOT IN ('VOID', 'QUOTATION')
      GROUP BY period
      ORDER BY period ASC
    `;

    // Overall totals
    const totals = await prisma.sale.aggregate({
      where: {
        createdAt: { gte: from, lte: to },
        status: { notIn: ['VOID', 'QUOTATION'] },
      },
      _sum: {
        totalAmount: true,
        discountAmount: true,
        taxAmount: true,
      },
      _count: { id: true },
    });

    res.json({
      data: grouped,
      totals: {
        transactionCount: totals._count.id || 0,
        totalAmount: totals._sum.totalAmount || 0,
        totalDiscount: totals._sum.discountAmount || 0,
        totalTax: totals._sum.taxAmount || 0,
      },
    });
  } catch (error) {
    console.error('Sales report error:', error);
    res.status(500).json({ message: 'Server error fetching sales report' });
  }
});

// GET /sales/by-product - Sales breakdown by product
router.get('/sales/by-product', async (req, res) => {
  try {
    const { dateFrom, dateTo } = req.query;

    if (!dateFrom || !dateTo) {
      return res.status(400).json({ message: 'dateFrom and dateTo are required' });
    }

    const from = new Date(dateFrom);
    from.setHours(0, 0, 0, 0);
    const to = new Date(dateTo);
    to.setHours(23, 59, 59, 999);

    const productSales = await prisma.saleItem.groupBy({
      by: ['productId'],
      where: {
        sale: {
          createdAt: { gte: from, lte: to },
          status: { notIn: ['VOID', 'QUOTATION'] },
        },
      },
      _sum: { total: true, baseQty: true },
      orderBy: { _sum: { total: 'desc' } },
    });

    const productIds = productSales.map((p) => p.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, name: true, sku: true, baseUnit: true, costPrice: true },
    });
    const productMap = Object.fromEntries(products.map((p) => [p.id, p]));

    const data = productSales.map((p) => {
      const product = productMap[p.productId];
      const revenue = p._sum.total || 0;
      const baseQty = p._sum.baseQty || 0;
      const cost = (product?.costPrice || 0) * baseQty;
      return {
        productId: p.productId,
        productName: product?.name || 'Unknown',
        sku: product?.sku || '',
        baseUnit: product?.baseUnit || '',
        qtySold: baseQty,
        revenue,
        cost,
        profit: revenue - cost,
      };
    });

    res.json(data);
  } catch (error) {
    console.error('Sales by product error:', error);
    res.status(500).json({ message: 'Server error fetching sales by product' });
  }
});

// GET /sales/by-category - Sales breakdown by category
router.get('/sales/by-category', async (req, res) => {
  try {
    const { dateFrom, dateTo } = req.query;

    if (!dateFrom || !dateTo) {
      return res.status(400).json({ message: 'dateFrom and dateTo are required' });
    }

    const from = new Date(dateFrom);
    from.setHours(0, 0, 0, 0);
    const to = new Date(dateTo);
    to.setHours(23, 59, 59, 999);

    const data = await prisma.$queryRaw`
      SELECT
        c.id AS "categoryId",
        c.name AS "categoryName",
        COUNT(DISTINCT s.id)::int AS "transactionCount",
        COALESCE(SUM(si."baseQty"), 0) AS "qtySold",
        COALESCE(SUM(si.total), 0) AS revenue
      FROM sale_items si
      JOIN sales s ON s.id = si."saleId"
      JOIN products p ON p.id = si."productId"
      LEFT JOIN categories c ON c.id = p."categoryId"
      WHERE s."createdAt" >= ${from}
        AND s."createdAt" <= ${to}
        AND s.status NOT IN ('VOID', 'QUOTATION')
      GROUP BY c.id, c.name
      ORDER BY revenue DESC
    `;

    res.json(data);
  } catch (error) {
    console.error('Sales by category error:', error);
    res.status(500).json({ message: 'Server error fetching sales by category' });
  }
});

// GET /sales/by-cashier - Sales breakdown by cashier
router.get('/sales/by-cashier', async (req, res) => {
  try {
    const { dateFrom, dateTo } = req.query;

    if (!dateFrom || !dateTo) {
      return res.status(400).json({ message: 'dateFrom and dateTo are required' });
    }

    const from = new Date(dateFrom);
    from.setHours(0, 0, 0, 0);
    const to = new Date(dateTo);
    to.setHours(23, 59, 59, 999);

    const data = await prisma.$queryRaw`
      SELECT
        u.id AS "cashierId",
        u.name AS "cashierName",
        COUNT(s.id)::int AS "transactionCount",
        COALESCE(SUM(s."totalAmount"), 0) AS "totalAmount",
        COALESCE(SUM(s."discountAmount"), 0) AS "totalDiscount"
      FROM sales s
      JOIN users u ON u.id = s."cashierId"
      WHERE s."createdAt" >= ${from}
        AND s."createdAt" <= ${to}
        AND s.status NOT IN ('VOID', 'QUOTATION')
      GROUP BY u.id, u.name
      ORDER BY "totalAmount" DESC
    `;

    res.json(data);
  } catch (error) {
    console.error('Sales by cashier error:', error);
    res.status(500).json({ message: 'Server error fetching sales by cashier' });
  }
});

// GET /profit - Profit & loss report
router.get('/profit', async (req, res) => {
  try {
    const { dateFrom, dateTo } = req.query;

    if (!dateFrom || !dateTo) {
      return res.status(400).json({ message: 'dateFrom and dateTo are required' });
    }

    const from = new Date(dateFrom);
    from.setHours(0, 0, 0, 0);
    const to = new Date(dateTo);
    to.setHours(23, 59, 59, 999);

    // Get individual sale items with their captured costPrice
    const saleItems = await prisma.saleItem.findMany({
      where: {
        sale: {
          createdAt: { gte: from, lte: to },
          status: { notIn: ['VOID', 'QUOTATION'] },
        },
      },
      select: { productId: true, total: true, baseQty: true, costPrice: true },
    });

    // Aggregate by product
    const productAgg = {};
    for (const si of saleItems) {
      if (!productAgg[si.productId]) {
        productAgg[si.productId] = { revenue: 0, baseQty: 0, cost: 0 };
      }
      productAgg[si.productId].revenue += si.total || 0;
      productAgg[si.productId].baseQty += si.baseQty || 0;
      productAgg[si.productId].cost += (si.costPrice || 0) * (si.baseQty || 0);
    }

    const productIds = Object.keys(productAgg).map(Number);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, name: true, sku: true, baseUnit: true, costPrice: true },
    });
    const productMap = Object.fromEntries(products.map((p) => [p.id, p]));

    let totalRevenue = 0;
    let totalCost = 0;

    const items = productIds.map((pid) => {
      const agg = productAgg[pid];
      const product = productMap[pid];
      const revenue = agg.revenue;
      const cost = agg.cost;
      const grossProfit = revenue - cost;
      const margin = revenue > 0 ? (grossProfit / revenue) * 100 : 0;

      totalRevenue += revenue;
      totalCost += cost;

      return {
        productId: pid,
        productName: product?.name || 'Unknown',
        sku: product?.sku || '',
        baseUnit: product?.baseUnit || '',
        qtySold: agg.baseQty,
        revenue,
        cost,
        grossProfit,
        margin: Math.round(margin * 100) / 100,
      };
    }).sort((a, b) => b.revenue - a.revenue);

    const totalGrossProfit = totalRevenue - totalCost;
    const overallMargin = totalRevenue > 0 ? (totalGrossProfit / totalRevenue) * 100 : 0;

    res.json({
      items,
      totals: {
        totalRevenue,
        totalCost,
        totalGrossProfit,
        overallMargin: Math.round(overallMargin * 100) / 100,
      },
    });
  } catch (error) {
    console.error('Profit report error:', error);
    res.status(500).json({ message: 'Server error fetching profit report' });
  }
});

// GET /stock-movement - Stock movement report
router.get('/stock-movement', async (req, res) => {
  try {
    const { productId, dateFrom, dateTo } = req.query;

    const where = {};

    if (productId) {
      where.productId = parseInt(productId);
    }

    const dateFilter = {};
    if (dateFrom) {
      const from = new Date(dateFrom);
      from.setHours(0, 0, 0, 0);
      dateFilter.gte = from;
    }
    if (dateTo) {
      const to = new Date(dateTo);
      to.setHours(23, 59, 59, 999);
      dateFilter.lte = to;
    }

    // Batch receipts
    const batchWhere = { ...where };
    if (Object.keys(dateFilter).length > 0) {
      batchWhere.receivedAt = dateFilter;
    }

    const batches = await prisma.stockBatch.findMany({
      where: batchWhere,
      include: {
        product: { select: { name: true, baseUnit: true } },
        receivedByUser: { select: { name: true } },
      },
      orderBy: { receivedAt: 'desc' },
    });

    // Stock adjustments
    const adjWhere = { ...where };
    if (Object.keys(dateFilter).length > 0) {
      adjWhere.createdAt = dateFilter;
    }

    const adjustments = await prisma.stockAdjustment.findMany({
      where: adjWhere,
      include: {
        product: { select: { name: true, baseUnit: true } },
        adjustedByUser: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Combine into unified movements list
    const movements = [
      ...batches.map((b) => ({
        type: 'RECEIPT',
        productId: b.productId,
        productName: b.product.name,
        baseUnit: b.product.baseUnit,
        qty: b.qtyReceived,
        batchRef: b.batchRef,
        reason: null,
        notes: null,
        user: b.receivedByUser?.name || null,
        date: b.receivedAt,
      })),
      ...adjustments.map((a) => ({
        type: 'ADJUSTMENT',
        productId: a.productId,
        productName: a.product.name,
        baseUnit: a.product.baseUnit,
        qty: a.qtyChange,
        batchRef: null,
        reason: a.reason,
        notes: a.notes,
        user: a.adjustedByUser.name,
        date: a.createdAt,
      })),
    ];

    // Sort combined list by date descending
    movements.sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json(movements);
  } catch (error) {
    console.error('Stock movement report error:', error);
    res.status(500).json({ message: 'Server error fetching stock movement report' });
  }
});

// GET /best-sellers - Top 10 and bottom 10 products by revenue
router.get('/best-sellers', async (req, res) => {
  try {
    const { dateFrom, dateTo } = req.query;

    if (!dateFrom || !dateTo) {
      return res.status(400).json({ message: 'dateFrom and dateTo are required' });
    }

    const from = new Date(dateFrom);
    from.setHours(0, 0, 0, 0);
    const to = new Date(dateTo);
    to.setHours(23, 59, 59, 999);

    const allProductSales = await prisma.saleItem.groupBy({
      by: ['productId'],
      where: {
        sale: {
          createdAt: { gte: from, lte: to },
          status: { notIn: ['VOID', 'QUOTATION'] },
        },
      },
      _sum: { total: true, baseQty: true },
      orderBy: { _sum: { total: 'desc' } },
    });

    const productIds = allProductSales.map((p) => p.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, name: true, sku: true, baseUnit: true },
    });
    const productMap = Object.fromEntries(products.map((p) => [p.id, p]));

    const enriched = allProductSales.map((p) => {
      const product = productMap[p.productId];
      return {
        productId: p.productId,
        productName: product?.name || 'Unknown',
        sku: product?.sku || '',
        baseUnit: product?.baseUnit || '',
        qtySold: p._sum.baseQty || 0,
        revenue: p._sum.total || 0,
      };
    });

    const top10 = enriched.slice(0, 10);
    const bottom10 = enriched.length > 10
      ? enriched.slice(-10).reverse()
      : enriched.slice().reverse();

    res.json({ top10, bottom10 });
  } catch (error) {
    console.error('Best sellers report error:', error);
    res.status(500).json({ message: 'Server error fetching best sellers report' });
  }
});

// GET /supplier-spend - Supplier spend analysis
router.get('/supplier-spend', async (req, res) => {
  try {
    const { dateFrom, dateTo } = req.query;

    if (!dateFrom || !dateTo) {
      return res.status(400).json({ message: 'dateFrom and dateTo are required' });
    }

    const from = new Date(dateFrom);
    from.setHours(0, 0, 0, 0);
    const to = new Date(dateTo);
    to.setHours(23, 59, 59, 999);

    const data = await prisma.$queryRaw`
      SELECT
        s.id AS "supplierId",
        s.name AS "supplierName",
        COUNT(po.id)::int AS "orderCount",
        COALESCE(SUM(po."totalAmount"), 0) AS "totalSpend"
      FROM purchase_orders po
      JOIN suppliers s ON s.id = po."supplierId"
      WHERE po."createdAt" >= ${from}
        AND po."createdAt" <= ${to}
        AND po.status != 'CANCELLED'
      GROUP BY s.id, s.name
      ORDER BY "totalSpend" DESC
    `;

    res.json(data);
  } catch (error) {
    console.error('Supplier spend report error:', error);
    res.status(500).json({ message: 'Server error fetching supplier spend report' });
  }
});

module.exports = router;
