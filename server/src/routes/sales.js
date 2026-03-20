const router = require('express').Router();
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// ---------------------------------------------------------------------------
// POST / - Create a sale
// ---------------------------------------------------------------------------
router.post('/', authorize('ADMIN', 'CASHIER'), async (req, res) => {
  try {
    const {
      customerId,
      items,
      discountAmount = 0,
      discountPercent = 0,
      payments,
      notes,
      status,
    } = req.body;

    if (!items || !items.length) {
      return res.status(400).json({ message: 'At least one item is required.' });
    }
    if (!payments || !payments.length) {
      return res.status(400).json({ message: 'At least one payment is required.' });
    }

    // ---------- Resolve items & validate stock ----------
    const resolvedItems = [];

    for (const item of items) {
      const product = await prisma.product.findUnique({
        where: { id: item.productId },
        include: { unitConversions: true },
      });

      if (!product) {
        return res.status(400).json({ message: `Product with id ${item.productId} not found.` });
      }

      let baseQty;
      if (item.unitName === product.baseUnit) {
        baseQty = item.qty;
      } else {
        const conversion = product.unitConversions.find(
          (uc) => uc.unitName === item.unitName
        );
        if (!conversion) {
          return res.status(400).json({
            message: `Unit "${item.unitName}" not found for product "${product.name}".`,
          });
        }
        baseQty = item.qty * conversion.factor;
      }

      if (product.stockQty < baseQty) {
        return res.status(400).json({
          message: `Insufficient stock for "${product.name}". Available: ${product.stockQty} ${product.baseUnit}, required: ${baseQty} ${product.baseUnit}.`,
        });
      }

      const discount = item.discount || 0;
      const total = item.qty * item.unitPrice - discount;

      resolvedItems.push({
        productId: product.id,
        unitName: item.unitName,
        qty: item.qty,
        unitPrice: item.unitPrice,
        costPrice: product.costPrice, // capture cost at time of sale
        discount,
        total,
        baseQty,
      });
    }

    // ---------- Calculate totals ----------
    const subtotal = resolvedItems.reduce((sum, i) => sum + i.total, 0);

    let totalDiscount = discountAmount;
    if (discountPercent > 0) {
      totalDiscount += subtotal * (discountPercent / 100);
    }

    const totalAmount = subtotal - totalDiscount;
    const paidAmount = payments.reduce((sum, p) => sum + p.amount, 0);
    const changeAmount = paidAmount > totalAmount ? paidAmount - totalAmount : 0;

    // ---------- Generate invoice number ----------
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const todaySalesCount = await prisma.sale.count({
      where: {
        createdAt: { gte: todayStart, lte: todayEnd },
      },
    });

    const dateStr = todayStart.toISOString().slice(0, 10).replace(/-/g, '');
    const seq = String(todaySalesCount + 1).padStart(4, '0');
    const invoiceNo = `INV-${dateStr}-${seq}`;

    // ---------- Create everything in a transaction ----------
    const sale = await prisma.$transaction(async (tx) => {
      // Create the sale
      const newSale = await tx.sale.create({
        data: {
          invoiceNo,
          customerId: customerId || null,
          cashierId: req.user.id,
          subtotal,
          discountAmount: totalDiscount,
          discountPercent,
          totalAmount,
          paidAmount,
          changeAmount,
          status: status || 'INVOICE',
          notes: notes || null,
          items: {
            create: resolvedItems.map((ri) => ({
              productId: ri.productId,
              unitName: ri.unitName,
              qty: ri.qty,
              unitPrice: ri.unitPrice,
              costPrice: ri.costPrice,
              discount: ri.discount,
              total: ri.total,
              baseQty: ri.baseQty,
            })),
          },
          payments: {
            create: payments.map((p) => ({
              method: p.method,
              amount: p.amount,
              referenceNo: p.referenceNo || null,
            })),
          },
        },
        include: {
          items: { include: { product: true } },
          payments: true,
          customer: true,
          cashier: {
            select: { id: true, name: true, email: true, role: true },
          },
        },
      });

      // Deduct stock using FIFO batch consumption
      for (const ri of resolvedItems) {
        // Decrement product total stock
        await tx.product.update({
          where: { id: ri.productId },
          data: { stockQty: { decrement: ri.baseQty } },
        });

        // Consume from batches in FIFO order (oldest first)
        let remaining = ri.baseQty;
        const batches = await tx.stockBatch.findMany({
          where: { productId: ri.productId, qtyRemaining: { gt: 0 } },
          orderBy: { receivedAt: 'asc' },
        });

        for (const batch of batches) {
          if (remaining <= 0) break;
          const deduct = Math.min(batch.qtyRemaining, remaining);
          await tx.stockBatch.update({
            where: { id: batch.id },
            data: { qtyRemaining: { decrement: deduct } },
          });
          remaining -= deduct;
        }
      }

      // Update customer balance if not fully paid
      if (customerId && paidAmount < totalAmount) {
        const remainingBalance = totalAmount - paidAmount;
        await tx.customer.update({
          where: { id: customerId },
          data: { balanceDue: { increment: remainingBalance } },
        });
      }

      return newSale;
    });

    res.status(201).json(sale);
  } catch (error) {
    console.error('Create sale error:', error);
    res.status(500).json({ message: 'Server error creating sale.' });
  }
});

// ---------------------------------------------------------------------------
// GET / - List sales with filters, paginated
// ---------------------------------------------------------------------------
router.get('/', async (req, res) => {
  try {
    const {
      dateFrom,
      dateTo,
      status,
      customerId,
      cashierId,
      page = 1,
      limit = 20,
    } = req.query;

    const where = {};

    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = new Date(dateFrom);
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }
    if (status) where.status = status;
    if (customerId) where.customerId = parseInt(customerId, 10);
    if (cashierId) where.cashierId = parseInt(cashierId, 10);

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const take = parseInt(limit, 10);

    const [sales, total] = await Promise.all([
      prisma.sale.findMany({
        where,
        include: {
          items: { include: { product: true } },
          customer: true,
          cashier: {
            select: { id: true, name: true, email: true, role: true },
          },
          payments: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      prisma.sale.count({ where }),
    ]);

    res.json({
      data: sales,
      meta: {
        total,
        page: parseInt(page, 10),
        limit: take,
        totalPages: Math.ceil(total / take),
      },
    });
  } catch (error) {
    console.error('List sales error:', error);
    res.status(500).json({ message: 'Server error fetching sales.' });
  }
});

// ---------------------------------------------------------------------------
// GET /:id - Get single sale with full details
// ---------------------------------------------------------------------------
router.get('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);

    const sale = await prisma.sale.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            product: { include: { unitConversions: true } },
          },
        },
        payments: true,
        customer: true,
        cashier: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
    });

    if (!sale) {
      return res.status(404).json({ message: 'Sale not found.' });
    }

    res.json(sale);
  } catch (error) {
    console.error('Get sale error:', error);
    res.status(500).json({ message: 'Server error fetching sale.' });
  }
});

// ---------------------------------------------------------------------------
// POST /:id/void - Void a sale (admin only)
// ---------------------------------------------------------------------------
router.post('/:id/void', authorize('ADMIN'), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);

    const sale = await prisma.sale.findUnique({
      where: { id },
      include: { items: true, payments: true },
    });

    if (!sale) {
      return res.status(404).json({ message: 'Sale not found.' });
    }
    if (sale.status === 'VOID') {
      return res.status(400).json({ message: 'Sale is already voided.' });
    }

    const updatedSale = await prisma.$transaction(async (tx) => {
      // Set status to VOID
      const voided = await tx.sale.update({
        where: { id },
        data: { status: 'VOID' },
        include: {
          items: { include: { product: true } },
          payments: true,
          customer: true,
          cashier: {
            select: { id: true, name: true, email: true, role: true },
          },
        },
      });

      // Reverse stock: add back baseQty for each item + restore batches
      for (const item of sale.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stockQty: { increment: item.baseQty } },
        });

        // Restore to most recent batch (simplified — exact reversal not possible)
        const latestBatch = await tx.stockBatch.findFirst({
          where: { productId: item.productId },
          orderBy: { receivedAt: 'desc' },
        });
        if (latestBatch) {
          await tx.stockBatch.update({
            where: { id: latestBatch.id },
            data: { qtyRemaining: { increment: item.baseQty } },
          });
        }
      }

      // Reverse customer balance if applicable
      if (sale.customerId && sale.paidAmount < sale.totalAmount) {
        const remainingBalance = sale.totalAmount - sale.paidAmount;
        const hasCredit = sale.payments.some(
          (p) => p.method === 'CREDIT' || p.method === 'PARTIAL'
        );
        if (hasCredit) {
          await tx.customer.update({
            where: { id: sale.customerId },
            data: { balanceDue: { decrement: remainingBalance } },
          });
        }
      }

      return voided;
    });

    res.json(updatedSale);
  } catch (error) {
    console.error('Void sale error:', error);
    res.status(500).json({ message: 'Server error voiding sale.' });
  }
});

// ---------------------------------------------------------------------------
// POST /:id/mark-paid - Mark a sale as COMPLETED (paid)
// ---------------------------------------------------------------------------
router.post('/:id/mark-paid', authorize('ADMIN', 'CASHIER'), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { payments: newPayments } = req.body;

    const sale = await prisma.sale.findUnique({
      where: { id },
      include: { payments: true },
    });

    if (!sale) {
      return res.status(404).json({ message: 'Sale not found.' });
    }
    if (sale.status === 'VOID') {
      return res.status(400).json({ message: 'Cannot mark a voided sale as paid.' });
    }
    if (sale.status === 'COMPLETED') {
      return res.status(400).json({ message: 'Sale is already completed.' });
    }

    const result = await prisma.$transaction(async (tx) => {
      // Add new payments if provided
      if (newPayments && newPayments.length > 0) {
        for (const p of newPayments) {
          await tx.payment.create({
            data: {
              saleId: id,
              method: p.method,
              amount: p.amount,
              referenceNo: p.referenceNo || null,
            },
          });
        }
      }

      // Recalculate paid amount
      const allPayments = await tx.payment.findMany({ where: { saleId: id } });
      const totalPaid = allPayments.reduce((sum, p) => sum + p.amount, 0);

      // Update sale
      const updated = await tx.sale.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          paidAmount: totalPaid,
          changeAmount: totalPaid > sale.totalAmount ? totalPaid - sale.totalAmount : 0,
        },
        include: {
          items: { include: { product: true } },
          payments: true,
          customer: true,
          cashier: { select: { id: true, name: true, email: true, role: true } },
        },
      });

      // If customer had credit balance from this sale, reduce it
      if (sale.customerId && sale.paidAmount < sale.totalAmount) {
        const previousUnpaid = sale.totalAmount - sale.paidAmount;
        await tx.customer.update({
          where: { id: sale.customerId },
          data: { balanceDue: { decrement: previousUnpaid } },
        });
      }

      return updated;
    });

    res.json(result);
  } catch (error) {
    console.error('Mark paid error:', error);
    res.status(500).json({ message: 'Server error marking sale as paid.' });
  }
});

// ---------------------------------------------------------------------------
// POST /:id/return - Process return for specific items (admin only)
// ---------------------------------------------------------------------------
router.post('/:id/return', authorize('ADMIN'), async (req, res) => {
  try {
    const saleId = parseInt(req.params.id, 10);
    const { items: returnItems } = req.body;

    if (!returnItems || !returnItems.length) {
      return res.status(400).json({ message: 'At least one return item is required.' });
    }

    const sale = await prisma.sale.findUnique({
      where: { id: saleId },
      include: {
        items: { include: { product: { include: { unitConversions: true } } } },
      },
    });

    if (!sale) {
      return res.status(404).json({ message: 'Sale not found.' });
    }
    if (sale.status === 'VOID') {
      return res.status(400).json({ message: 'Cannot return items from a voided sale.' });
    }

    // Validate return items
    const resolvedReturns = [];
    for (const ri of returnItems) {
      const saleItem = sale.items.find((si) => si.id === ri.saleItemId);
      if (!saleItem) {
        return res.status(400).json({
          message: `Sale item with id ${ri.saleItemId} not found in this sale.`,
        });
      }
      if (ri.qtyReturn > saleItem.qty) {
        return res.status(400).json({
          message: `Return qty (${ri.qtyReturn}) exceeds sold qty (${saleItem.qty}) for item ${saleItem.id}.`,
        });
      }

      // Calculate base qty to return
      let baseQtyReturn;
      if (saleItem.unitName === saleItem.product.baseUnit) {
        baseQtyReturn = ri.qtyReturn;
      } else {
        const conversion = saleItem.product.unitConversions.find(
          (uc) => uc.unitName === saleItem.unitName
        );
        baseQtyReturn = ri.qtyReturn * (conversion ? conversion.factor : 1);
      }

      resolvedReturns.push({
        saleItemId: saleItem.id,
        productId: saleItem.productId,
        qtyReturn: ri.qtyReturn,
        baseQtyReturn,
        productName: saleItem.product.name,
      });
    }

    // Process returns in a transaction
    const adjustments = await prisma.$transaction(async (tx) => {
      const created = [];

      for (const ret of resolvedReturns) {
        // Add stock back
        await tx.product.update({
          where: { id: ret.productId },
          data: { stockQty: { increment: ret.baseQtyReturn } },
        });

        // Create stock adjustment record
        const adjustment = await tx.stockAdjustment.create({
          data: {
            productId: ret.productId,
            qtyChange: ret.baseQtyReturn,
            reason: 'RETURN',
            notes: `Return from sale #${saleId}, sale item #${ret.saleItemId}, qty: ${ret.qtyReturn}`,
            adjustedBy: req.user.id,
          },
        });

        created.push(adjustment);
      }

      return created;
    });

    res.json({
      message: 'Return processed successfully.',
      adjustments,
    });
  } catch (error) {
    console.error('Return sale error:', error);
    res.status(500).json({ message: 'Server error processing return.' });
  }
});

module.exports = router;
