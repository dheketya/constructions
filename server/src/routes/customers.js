const router = require('express').Router();
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// GET / - List customers with optional search
router.get('/', async (req, res) => {
  try {
    const { search } = req.query;

    const where = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const customers = await prisma.customer.findMany({
      where,
      orderBy: { name: 'asc' },
    });

    res.json(customers);
  } catch (error) {
    console.error('List customers error:', error);
    res.status(500).json({ message: 'Server error fetching customers' });
  }
});

// GET /:id - Get customer with sales history
router.get('/:id', async (req, res) => {
  try {
    // Ensure this doesn't match the "statement" route
    if (req.params.id === 'statement') return;

    const customer = await prisma.customer.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        sales: {
          include: {
            items: {
              include: { product: true },
            },
            payments: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    res.json(customer);
  } catch (error) {
    console.error('Get customer error:', error);
    res.status(500).json({ message: 'Server error fetching customer' });
  }
});

// POST / - Create customer
router.post('/', async (req, res) => {
  try {
    const { name, phone, email, address, creditLimit } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Customer name is required' });
    }

    const customer = await prisma.customer.create({
      data: {
        name: name.trim(),
        phone: phone || null,
        email: email || null,
        address: address || null,
        creditLimit: creditLimit ? parseFloat(creditLimit) : 0,
      },
    });

    res.status(201).json(customer);
  } catch (error) {
    console.error('Create customer error:', error);
    res.status(500).json({ message: 'Server error creating customer' });
  }
});

// PUT /:id - Update customer
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, phone, email, address, creditLimit } = req.body;

    const existing = await prisma.customer.findUnique({ where: { id: parseInt(id) } });
    if (!existing) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    const customer = await prisma.customer.update({
      where: { id: parseInt(id) },
      data: {
        name: name !== undefined ? name.trim() : undefined,
        phone: phone !== undefined ? phone || null : undefined,
        email: email !== undefined ? email || null : undefined,
        address: address !== undefined ? address || null : undefined,
        creditLimit: creditLimit !== undefined ? parseFloat(creditLimit) : undefined,
      },
    });

    res.json(customer);
  } catch (error) {
    console.error('Update customer error:', error);
    res.status(500).json({ message: 'Server error updating customer' });
  }
});

// GET /:id/statement - Get customer account statement (sales + payments)
router.get('/:id/statement', async (req, res) => {
  try {
    const customerId = parseInt(req.params.id);

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
    });

    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    const sales = await prisma.sale.findMany({
      where: { customerId },
      include: {
        items: {
          include: { product: { select: { id: true, name: true, sku: true } } },
        },
        payments: true,
        cashier: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    // Build statement entries sorted by date
    const entries = [];

    for (const sale of sales) {
      // Sale entry (debit)
      entries.push({
        type: 'SALE',
        date: sale.createdAt,
        reference: sale.invoiceNo,
        description: `Invoice ${sale.invoiceNo}`,
        debit: sale.totalAmount,
        credit: 0,
        saleId: sale.id,
        status: sale.status,
      });

      // Payment entries (credit)
      for (const payment of sale.payments) {
        entries.push({
          type: 'PAYMENT',
          date: payment.createdAt,
          reference: payment.referenceNo || sale.invoiceNo,
          description: `Payment for ${sale.invoiceNo} (${payment.method})`,
          debit: 0,
          credit: payment.amount,
          saleId: sale.id,
          paymentId: payment.id,
        });
      }
    }

    // Sort all entries by date
    entries.sort((a, b) => new Date(a.date) - new Date(b.date));

    // Calculate running balance
    let runningBalance = 0;
    for (const entry of entries) {
      runningBalance += entry.debit - entry.credit;
      entry.balance = runningBalance;
    }

    res.json({
      customer: {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        creditLimit: customer.creditLimit,
        balanceDue: customer.balanceDue,
      },
      statement: entries,
      summary: {
        totalSales: entries.reduce((sum, e) => sum + e.debit, 0),
        totalPayments: entries.reduce((sum, e) => sum + e.credit, 0),
        balance: runningBalance,
      },
    });
  } catch (error) {
    console.error('Customer statement error:', error);
    res.status(500).json({ message: 'Server error fetching customer statement' });
  }
});

module.exports = router;
