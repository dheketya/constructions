const router = require('express').Router();
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// GET / - List suppliers with optional search, include balance info
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;

    const where = {};
    if (search && search.trim()) {
      where.OR = [
        { name: { contains: search.trim(), mode: 'insensitive' } },
        { contactPerson: { contains: search.trim(), mode: 'insensitive' } },
        { email: { contains: search.trim(), mode: 'insensitive' } },
        { phone: { contains: search.trim(), mode: 'insensitive' } },
      ];
    }

    const suppliers = await prisma.supplier.findMany({
      where,
      include: {
        _count: {
          select: { purchaseOrders: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    res.json(suppliers);
  } catch (error) {
    console.error('List suppliers error:', error);
    res.status(500).json({ message: 'Server error fetching suppliers' });
  }
});

// GET /:id - Get supplier with purchase orders summary
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const supplier = await prisma.supplier.findUnique({
      where: { id: parseInt(id) },
      include: {
        purchaseOrders: {
          orderBy: { createdAt: 'desc' },
          include: {
            items: {
              include: { product: true },
            },
          },
        },
        supplierPayments: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }

    res.json(supplier);
  } catch (error) {
    console.error('Get supplier error:', error);
    res.status(500).json({ message: 'Server error fetching supplier' });
  }
});

// POST / - Create supplier (admin only)
router.post('/', authorize('ADMIN'), async (req, res) => {
  try {
    const { name, contactPerson, phone, email, address, paymentTerms } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Supplier name is required' });
    }

    const supplier = await prisma.supplier.create({
      data: {
        name: name.trim(),
        contactPerson: contactPerson?.trim() || null,
        phone: phone?.trim() || null,
        email: email?.trim() || null,
        address: address?.trim() || null,
        paymentTerms: paymentTerms?.trim() || null,
      },
    });

    res.status(201).json(supplier);
  } catch (error) {
    console.error('Create supplier error:', error);
    res.status(500).json({ message: 'Server error creating supplier' });
  }
});

// PUT /:id - Update supplier (admin only)
router.put('/:id', authorize('ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, contactPerson, phone, email, address, paymentTerms } = req.body;

    const supplier = await prisma.supplier.findUnique({ where: { id: parseInt(id) } });
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }

    if (name !== undefined && (!name || !name.trim())) {
      return res.status(400).json({ message: 'Supplier name cannot be empty' });
    }

    const data = {};
    if (name !== undefined) data.name = name.trim();
    if (contactPerson !== undefined) data.contactPerson = contactPerson?.trim() || null;
    if (phone !== undefined) data.phone = phone?.trim() || null;
    if (email !== undefined) data.email = email?.trim() || null;
    if (address !== undefined) data.address = address?.trim() || null;
    if (paymentTerms !== undefined) data.paymentTerms = paymentTerms?.trim() || null;

    const updated = await prisma.supplier.update({
      where: { id: parseInt(id) },
      data,
    });

    res.json(updated);
  } catch (error) {
    console.error('Update supplier error:', error);
    res.status(500).json({ message: 'Server error updating supplier' });
  }
});

// POST /:id/payment - Record supplier payment (admin only)
router.post('/:id/payment', authorize('ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;
    const { amount, method, referenceNo, notes } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ message: 'A positive payment amount is required' });
    }

    if (!method) {
      return res.status(400).json({ message: 'Payment method is required' });
    }

    const supplierId = parseInt(id);

    const supplier = await prisma.supplier.findUnique({ where: { id: supplierId } });
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.supplierPayment.create({
        data: {
          supplierId,
          amount,
          method,
          referenceNo: referenceNo || null,
          notes: notes || null,
        },
      });

      const updatedSupplier = await tx.supplier.update({
        where: { id: supplierId },
        data: {
          balanceDue: { decrement: amount },
        },
      });

      return { payment, supplier: updatedSupplier };
    });

    res.status(201).json(result);
  } catch (error) {
    console.error('Record supplier payment error:', error);
    res.status(500).json({ message: 'Server error recording payment' });
  }
});

module.exports = router;
