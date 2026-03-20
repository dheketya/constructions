const router = require('express').Router();
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// POST /receive - Receive stock (batch receiving)
router.post('/receive', authorize('ADMIN', 'WAREHOUSE'), async (req, res) => {
  try {
    const { productId, qtyReceived, unitCost, batchRef, poId } = req.body;

    if (!productId || qtyReceived == null || unitCost == null) {
      return res.status(400).json({ message: 'productId, qtyReceived, and unitCost are required' });
    }

    if (qtyReceived <= 0) {
      return res.status(400).json({ message: 'qtyReceived must be greater than 0' });
    }

    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Calculate weighted average cost
    const oldQty = product.stockQty;
    const oldCost = product.costPrice;
    const newAvgCost = oldQty + qtyReceived > 0
      ? (oldQty * oldCost + qtyReceived * unitCost) / (oldQty + qtyReceived)
      : unitCost;

    const result = await prisma.$transaction(async (tx) => {
      const batch = await tx.stockBatch.create({
        data: {
          productId,
          qtyReceived,
          qtyRemaining: qtyReceived,
          unitCost,
          batchRef: batchRef || null,
          poId: poId || null,
          receivedBy: req.user.id,
        },
      });

      const updatedProduct = await tx.product.update({
        where: { id: productId },
        data: {
          stockQty: { increment: qtyReceived },
          costPrice: Math.round(newAvgCost * 100) / 100,
        },
      });

      return { batch, updatedProduct };
    });

    res.status(201).json(result);
  } catch (error) {
    console.error('Stock receive error:', error);
    res.status(500).json({ message: 'Server error receiving stock' });
  }
});

// POST /adjust - Stock adjustment
router.post('/adjust', authorize('ADMIN', 'WAREHOUSE'), async (req, res) => {
  try {
    const { productId, qtyChange, reason, notes } = req.body;

    if (!productId || qtyChange == null || !reason) {
      return res.status(400).json({ message: 'productId, qtyChange, and reason are required' });
    }

    const validReasons = ['DAMAGE', 'CORRECTION', 'SHRINKAGE', 'RETURN', 'OTHER'];
    if (!validReasons.includes(reason)) {
      return res.status(400).json({ message: `reason must be one of: ${validReasons.join(', ')}` });
    }

    if (qtyChange === 0) {
      return res.status(400).json({ message: 'qtyChange cannot be 0' });
    }

    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const newQty = product.stockQty + qtyChange;
    if (newQty < 0) {
      return res.status(400).json({ message: 'Adjustment would result in negative stock' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const adjustment = await tx.stockAdjustment.create({
        data: {
          productId,
          qtyChange,
          reason,
          notes: notes || null,
          adjustedBy: req.user.id,
        },
      });

      const updatedProduct = await tx.product.update({
        where: { id: productId },
        data: {
          stockQty: { increment: qtyChange },
        },
      });

      return { adjustment, updatedProduct };
    });

    res.status(201).json(result);
  } catch (error) {
    console.error('Stock adjustment error:', error);
    res.status(500).json({ message: 'Server error adjusting stock' });
  }
});

// GET /movements/:productId - Get stock movement history for a product
router.get('/movements/:productId', async (req, res) => {
  try {
    const productId = parseInt(req.params.productId, 10);
    if (isNaN(productId)) {
      return res.status(400).json({ message: 'Invalid productId' });
    }

    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const [batches, adjustments] = await Promise.all([
      prisma.stockBatch.findMany({
        where: { productId },
        include: {
          receivedByUser: { select: { id: true, name: true, email: true } },
        },
      }),
      prisma.stockAdjustment.findMany({
        where: { productId },
        include: {
          adjustedByUser: { select: { id: true, name: true, email: true } },
        },
      }),
    ]);

    const movements = [
      ...batches.map((b) => ({
        type: 'RECEIVED',
        id: b.id,
        date: b.receivedAt,
        qty: b.qtyReceived,
        batchRef: b.batchRef,
        unitCost: b.unitCost,
        user: b.receivedByUser,
      })),
      ...adjustments.map((a) => ({
        type: 'ADJUSTMENT',
        id: a.id,
        date: a.createdAt,
        qty: a.qtyChange,
        reason: a.reason,
        notes: a.notes,
        user: a.adjustedByUser,
      })),
    ];

    movements.sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json({ productId, productName: product.name, movements });
  } catch (error) {
    console.error('Stock movements error:', error);
    res.status(500).json({ message: 'Server error fetching stock movements' });
  }
});

// GET /low-stock - Get products where stockQty <= reorderLevel
router.get('/low-stock', async (req, res) => {
  try {
    // Prisma doesn't support comparing two columns directly in a where clause,
    // so we use a raw query to compare stockQty against reorderLevel.
    const lowStockProducts = await prisma.$queryRaw`
      SELECT p.*, c.name as "categoryName"
      FROM products p
      LEFT JOIN categories c ON p."categoryId" = c.id
      WHERE p."stockQty" <= p."reorderLevel"
        AND p.active = true
      ORDER BY (p."reorderLevel" - p."stockQty") DESC
    `;

    res.json(lowStockProducts);
  } catch (error) {
    console.error('Low stock error:', error);
    res.status(500).json({ message: 'Server error fetching low stock products' });
  }
});

// GET /batches - List stock batches with product info
router.get('/batches', async (req, res) => {
  try {
    const { productId } = req.query;

    const where = {};
    if (productId) {
      const pid = parseInt(productId, 10);
      if (isNaN(pid)) {
        return res.status(400).json({ message: 'Invalid productId' });
      }
      where.productId = pid;
    }

    const batches = await prisma.stockBatch.findMany({
      where,
      include: {
        product: { select: { id: true, name: true, sku: true, baseUnit: true } },
        receivedByUser: { select: { id: true, name: true } },
      },
      orderBy: { receivedAt: 'desc' },
    });

    res.json(batches);
  } catch (error) {
    console.error('List batches error:', error);
    res.status(500).json({ message: 'Server error fetching batches' });
  }
});

module.exports = router;
