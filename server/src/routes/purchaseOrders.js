const router = require('express').Router();
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// GET / - List POs with filters, paginated
router.get('/', async (req, res) => {
  try {
    const { supplierId, status, dateFrom, dateTo, page = 1, limit = 20 } = req.query;

    const where = {};
    if (supplierId) where.supplierId = parseInt(supplierId);
    if (status) where.status = status;
    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = new Date(dateFrom);
      if (dateTo) where.createdAt.lte = new Date(dateTo);
    }

    const pageNum = Math.max(1, parseInt(page));
    const pageSize = Math.max(1, Math.min(100, parseInt(limit)));
    const skip = (pageNum - 1) * pageSize;

    const [purchaseOrders, total] = await Promise.all([
      prisma.purchaseOrder.findMany({
        where,
        include: {
          supplier: true,
          items: {
            include: { product: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.purchaseOrder.count({ where }),
    ]);

    res.json({
      data: purchaseOrders,
      pagination: {
        page: pageNum,
        limit: pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    console.error('List purchase orders error:', error);
    res.status(500).json({ message: 'Server error fetching purchase orders' });
  }
});

// GET /:id - Get single PO with all items and supplier
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const po = await prisma.purchaseOrder.findUnique({
      where: { id: parseInt(id) },
      include: {
        supplier: true,
        items: {
          include: { product: true },
        },
      },
    });

    if (!po) {
      return res.status(404).json({ message: 'Purchase order not found' });
    }

    res.json(po);
  } catch (error) {
    console.error('Get purchase order error:', error);
    res.status(500).json({ message: 'Server error fetching purchase order' });
  }
});

// POST / - Create PO (admin only)
router.post('/', authorize('ADMIN'), async (req, res) => {
  try {
    const { supplierId, items, expectedDate, notes } = req.body;

    if (!supplierId) {
      return res.status(400).json({ message: 'Supplier is required' });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'At least one item is required' });
    }

    const supplier = await prisma.supplier.findUnique({ where: { id: parseInt(supplierId) } });
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }

    // Generate PO number: PO-YYYYMMDD-SEQ
    const today = new Date();
    const dateStr = today.getFullYear().toString() +
      (today.getMonth() + 1).toString().padStart(2, '0') +
      today.getDate().toString().padStart(2, '0');
    const prefix = `PO-${dateStr}`;

    const lastPo = await prisma.purchaseOrder.findFirst({
      where: { poNumber: { startsWith: prefix } },
      orderBy: { poNumber: 'desc' },
    });

    let sequence = 1;
    if (lastPo) {
      const lastSeq = parseInt(lastPo.poNumber.split('-').pop());
      if (!isNaN(lastSeq)) sequence = lastSeq + 1;
    }

    const poNumber = `${prefix}-${sequence.toString().padStart(4, '0')}`;

    // Calculate item totals and PO totalAmount
    const poItems = items.map((item) => {
      const total = item.qtyOrdered * item.unitCost;
      return {
        productId: parseInt(item.productId),
        unitName: item.unitName,
        qtyOrdered: item.qtyOrdered,
        unitCost: item.unitCost,
        total,
      };
    });

    const totalAmount = poItems.reduce((sum, item) => sum + item.total, 0);

    const po = await prisma.purchaseOrder.create({
      data: {
        supplierId: parseInt(supplierId),
        poNumber,
        totalAmount,
        expectedDate: expectedDate ? new Date(expectedDate) : null,
        notes: notes || null,
        items: {
          create: poItems,
        },
      },
      include: {
        supplier: true,
        items: {
          include: { product: true },
        },
      },
    });

    res.status(201).json(po);
  } catch (error) {
    console.error('Create purchase order error:', error);
    res.status(500).json({ message: 'Server error creating purchase order' });
  }
});

// PUT /:id - Update PO (only if DRAFT, admin only)
router.put('/:id', authorize('ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;
    const { supplierId, items, expectedDate, notes, status } = req.body;

    const po = await prisma.purchaseOrder.findUnique({
      where: { id: parseInt(id) },
      include: { items: true },
    });

    if (!po) {
      return res.status(404).json({ message: 'Purchase order not found' });
    }

    if (po.status !== 'DRAFT') {
      return res.status(400).json({ message: 'Only DRAFT purchase orders can be updated' });
    }

    const data = {};
    if (supplierId !== undefined) data.supplierId = parseInt(supplierId);
    if (expectedDate !== undefined) data.expectedDate = expectedDate ? new Date(expectedDate) : null;
    if (notes !== undefined) data.notes = notes || null;
    if (status !== undefined) data.status = status;

    // If items are provided, replace them
    if (items && Array.isArray(items) && items.length > 0) {
      const poItems = items.map((item) => {
        const total = item.qtyOrdered * item.unitCost;
        return {
          productId: parseInt(item.productId),
          unitName: item.unitName,
          qtyOrdered: item.qtyOrdered,
          unitCost: item.unitCost,
          total,
        };
      });

      data.totalAmount = poItems.reduce((sum, item) => sum + item.total, 0);

      // Delete old items and create new ones in a transaction
      const updated = await prisma.$transaction(async (tx) => {
        await tx.purchaseOrderItem.deleteMany({ where: { poId: parseInt(id) } });

        return tx.purchaseOrder.update({
          where: { id: parseInt(id) },
          data: {
            ...data,
            items: { create: poItems },
          },
          include: {
            supplier: true,
            items: { include: { product: true } },
          },
        });
      });

      return res.json(updated);
    }

    const updated = await prisma.purchaseOrder.update({
      where: { id: parseInt(id) },
      data,
      include: {
        supplier: true,
        items: { include: { product: true } },
      },
    });

    res.json(updated);
  } catch (error) {
    console.error('Update purchase order error:', error);
    res.status(500).json({ message: 'Server error updating purchase order' });
  }
});

// POST /:id/receive - Receive goods (partial or full)
router.post('/:id/receive', authorize('ADMIN', 'WAREHOUSE'), async (req, res) => {
  try {
    const { id } = req.params;
    const { items } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'At least one item with qtyReceived is required' });
    }

    const poId = parseInt(id);

    const po = await prisma.purchaseOrder.findUnique({
      where: { id: poId },
      include: { items: true },
    });

    if (!po) {
      return res.status(404).json({ message: 'Purchase order not found' });
    }

    if (po.status === 'CANCELLED' || po.status === 'RECEIVED') {
      return res.status(400).json({ message: `Cannot receive goods for a ${po.status} purchase order` });
    }

    // Validate all items exist in this PO
    const poItemMap = new Map(po.items.map((item) => [item.id, item]));
    for (const item of items) {
      if (!poItemMap.has(item.poItemId)) {
        return res.status(400).json({ message: `PO item with id ${item.poItemId} not found in this purchase order` });
      }
      const poItem = poItemMap.get(item.poItemId);
      const remaining = poItem.qtyOrdered - poItem.qtyReceived;
      if (item.qtyReceived > remaining) {
        return res.status(400).json({
          message: `Cannot receive ${item.qtyReceived} for item ${item.poItemId}. Only ${remaining} remaining.`,
        });
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      // Process each received item
      for (const item of items) {
        const poItem = poItemMap.get(item.poItemId);

        // Update PO item qtyReceived
        await tx.purchaseOrderItem.update({
          where: { id: item.poItemId },
          data: {
            qtyReceived: { increment: item.qtyReceived },
          },
        });

        // Determine conversion factor: if unitName is the base unit, factor is 1
        let factor = 1;
        if (poItem.unitName) {
          const product = await tx.product.findUnique({ where: { id: poItem.productId } });
          if (product && poItem.unitName !== product.baseUnit) {
            const conversion = await tx.unitConversion.findUnique({
              where: {
                productId_unitName: {
                  productId: poItem.productId,
                  unitName: poItem.unitName,
                },
              },
            });
            if (conversion) {
              factor = conversion.factor;
            }
          }
        }

        const baseQtyReceived = item.qtyReceived * factor;
        const costPerBaseUnit = poItem.unitCost / factor;

        // Create StockBatch
        await tx.stockBatch.create({
          data: {
            productId: poItem.productId,
            batchRef: po.poNumber,
            qtyReceived: baseQtyReceived,
            qtyRemaining: baseQtyReceived,
            unitCost: costPerBaseUnit,
            poId,
            receivedBy: req.user.id,
          },
        });

        // Weighted average cost update
        const currentProduct = await tx.product.findUnique({ where: { id: poItem.productId } });
        const oldQty = currentProduct.stockQty;
        const oldCost = currentProduct.costPrice;
        const newAvgCost = oldQty + baseQtyReceived > 0
          ? (oldQty * oldCost + baseQtyReceived * costPerBaseUnit) / (oldQty + baseQtyReceived)
          : costPerBaseUnit;

        await tx.product.update({
          where: { id: poItem.productId },
          data: {
            stockQty: { increment: baseQtyReceived },
            costPrice: Math.round(newAvgCost * 100) / 100,
          },
        });
      }

      // Reload all PO items to determine new status
      const updatedItems = await tx.purchaseOrderItem.findMany({ where: { poId } });
      const allFullyReceived = updatedItems.every((item) => item.qtyReceived >= item.qtyOrdered);
      const newStatus = allFullyReceived ? 'RECEIVED' : 'PARTIAL';

      // Update PO status
      const updatedPo = await tx.purchaseOrder.update({
        where: { id: poId },
        data: { status: newStatus },
        include: {
          supplier: true,
          items: { include: { product: true } },
        },
      });

      // Update supplier balanceDue (add the cost of received items)
      const receivedTotal = items.reduce((sum, item) => {
        const poItem = poItemMap.get(item.poItemId);
        return sum + item.qtyReceived * poItem.unitCost;
      }, 0);

      await tx.supplier.update({
        where: { id: po.supplierId },
        data: {
          balanceDue: { increment: receivedTotal },
        },
      });

      return updatedPo;
    });

    res.json(result);
  } catch (error) {
    console.error('Receive goods error:', error);
    res.status(500).json({ message: 'Server error receiving goods' });
  }
});

// POST /:id/cancel - Cancel PO (admin only, only if DRAFT or SENT)
router.post('/:id/cancel', authorize('ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;

    const po = await prisma.purchaseOrder.findUnique({ where: { id: parseInt(id) } });

    if (!po) {
      return res.status(404).json({ message: 'Purchase order not found' });
    }

    if (po.status !== 'DRAFT' && po.status !== 'SENT') {
      return res.status(400).json({ message: 'Only DRAFT or SENT purchase orders can be cancelled' });
    }

    const updated = await prisma.purchaseOrder.update({
      where: { id: parseInt(id) },
      data: { status: 'CANCELLED' },
      include: {
        supplier: true,
        items: { include: { product: true } },
      },
    });

    res.json(updated);
  } catch (error) {
    console.error('Cancel purchase order error:', error);
    res.status(500).json({ message: 'Server error cancelling purchase order' });
  }
});

module.exports = router;
