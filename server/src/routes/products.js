const router = require('express').Router();
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// GET / - List products with filters and pagination
router.get('/', async (req, res) => {
  try {
    const {
      search,
      categoryId,
      active,
      lowStock,
      page = 1,
      limit = 20,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.max(1, Math.min(100, parseInt(limit)));
    const skip = (pageNum - 1) * limitNum;

    const where = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (categoryId) {
      where.categoryId = parseInt(categoryId);
    }

    if (active !== undefined) {
      where.active = active === 'true';
    }

    if (lowStock === 'true') {
      where.stockQty = { lte: prisma.product.fields?.reorderLevel ?? 0 };
      // Use raw filter for comparing two columns
      where.AND = [
        ...(where.AND || []),
        {
          stockQty: { lte: undefined },
        },
      ];
      // Prisma doesn't support column-to-column comparison directly,
      // so we use a raw where approach
      delete where.stockQty;
      delete where.AND;
    }

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          category: true,
          unitConversions: true,
        },
        orderBy: { name: 'asc' },
        skip,
        take: limitNum,
      }),
      prisma.product.count({ where }),
    ]);

    // If lowStock filter is requested, filter in application layer
    let result = products;
    let filteredTotal = total;

    if (lowStock === 'true') {
      // Re-query without pagination for accurate filtering
      const allProducts = await prisma.product.findMany({
        where: { ...where },
        include: {
          category: true,
          unitConversions: true,
        },
        orderBy: { name: 'asc' },
      });

      const lowStockProducts = allProducts.filter(
        (p) => p.stockQty <= p.reorderLevel
      );
      filteredTotal = lowStockProducts.length;
      result = lowStockProducts.slice(skip, skip + limitNum);
    }

    res.json({
      data: result,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: filteredTotal,
        totalPages: Math.ceil(filteredTotal / limitNum),
      },
    });
  } catch (error) {
    console.error('List products error:', error);
    res.status(500).json({ message: 'Server error fetching products' });
  }
});

// GET /:id - Get single product
router.get('/:id', async (req, res) => {
  try {
    const product = await prisma.product.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        category: true,
        unitConversions: true,
      },
    });

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    res.json(product);
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ message: 'Server error fetching product' });
  }
});

// POST / - Create product with unitConversions (admin only)
router.post('/', authorize('ADMIN'), async (req, res) => {
  try {
    const {
      name,
      sku,
      barcode,
      description,
      baseUnit,
      reorderLevel,
      costPrice,
      sellPrice,
      categoryId,
      location,
      unitConversions,
    } = req.body;

    if (!name || !sku || !baseUnit) {
      return res.status(400).json({ message: 'Name, SKU, and baseUnit are required' });
    }

    const existingSku = await prisma.product.findUnique({ where: { sku } });
    if (existingSku) {
      return res.status(400).json({ message: 'A product with this SKU already exists' });
    }

    if (barcode) {
      const existingBarcode = await prisma.product.findUnique({ where: { barcode } });
      if (existingBarcode) {
        return res.status(400).json({ message: 'A product with this barcode already exists' });
      }
    }

    const product = await prisma.product.create({
      data: {
        name,
        sku,
        barcode: barcode || null,
        description: description || null,
        baseUnit,
        reorderLevel: reorderLevel ? parseFloat(reorderLevel) : 0,
        costPrice: costPrice ? parseFloat(costPrice) : 0,
        sellPrice: sellPrice ? parseFloat(sellPrice) : 0,
        categoryId: categoryId ? parseInt(categoryId) : null,
        location: location || null,
        unitConversions: unitConversions && unitConversions.length > 0
          ? {
              create: unitConversions.map((uc) => ({
                unitName: uc.unitName,
                factor: parseFloat(uc.factor),
                sellPrice: uc.sellPrice != null ? parseFloat(uc.sellPrice) : null,
              })),
            }
          : undefined,
      },
      include: {
        category: true,
        unitConversions: true,
      },
    });

    res.status(201).json(product);
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ message: 'Server error creating product' });
  }
});

// PUT /:id - Update product and replace unitConversions (admin only)
router.put('/:id', authorize('ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;
    const productId = parseInt(id);

    const existing = await prisma.product.findUnique({ where: { id: productId } });
    if (!existing) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const {
      name,
      sku,
      barcode,
      description,
      baseUnit,
      reorderLevel,
      costPrice,
      sellPrice,
      categoryId,
      location,
      unitConversions,
    } = req.body;

    if (sku && sku !== existing.sku) {
      const dupSku = await prisma.product.findUnique({ where: { sku } });
      if (dupSku) {
        return res.status(400).json({ message: 'A product with this SKU already exists' });
      }
    }

    if (barcode && barcode !== existing.barcode) {
      const dupBarcode = await prisma.product.findUnique({ where: { barcode } });
      if (dupBarcode) {
        return res.status(400).json({ message: 'A product with this barcode already exists' });
      }
    }

    const product = await prisma.$transaction(async (tx) => {
      // Delete existing unit conversions and replace
      if (unitConversions !== undefined) {
        await tx.unitConversion.deleteMany({ where: { productId } });
      }

      return tx.product.update({
        where: { id: productId },
        data: {
          name: name !== undefined ? name : undefined,
          sku: sku !== undefined ? sku : undefined,
          barcode: barcode !== undefined ? barcode || null : undefined,
          description: description !== undefined ? description || null : undefined,
          baseUnit: baseUnit !== undefined ? baseUnit : undefined,
          reorderLevel: reorderLevel !== undefined ? parseFloat(reorderLevel) : undefined,
          costPrice: costPrice !== undefined ? parseFloat(costPrice) : undefined,
          sellPrice: sellPrice !== undefined ? parseFloat(sellPrice) : undefined,
          categoryId: categoryId !== undefined ? (categoryId ? parseInt(categoryId) : null) : undefined,
          location: location !== undefined ? location || null : undefined,
          unitConversions: unitConversions !== undefined
            ? {
                create: unitConversions.map((uc) => ({
                  unitName: uc.unitName,
                  factor: parseFloat(uc.factor),
                  sellPrice: uc.sellPrice != null ? parseFloat(uc.sellPrice) : null,
                })),
              }
            : undefined,
        },
        include: {
          category: true,
          unitConversions: true,
        },
      });
    });

    res.json(product);
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ message: 'Server error updating product' });
  }
});

// DELETE /:id - Soft delete (set active=false) (admin only)
router.delete('/:id', authorize('ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;

    const product = await prisma.product.findUnique({ where: { id: parseInt(id) } });
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const updated = await prisma.product.update({
      where: { id: parseInt(id) },
      data: { active: false },
    });

    res.json({ message: 'Product deactivated successfully', product: updated });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ message: 'Server error deleting product' });
  }
});

module.exports = router;
