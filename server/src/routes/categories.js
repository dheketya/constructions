const router = require('express').Router();
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(authenticate);

// GET / - List all categories with product count
router.get('/', async (req, res) => {
  try {
    const categories = await prisma.category.findMany({
      include: {
        _count: {
          select: { products: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    res.json(categories);
  } catch (error) {
    console.error('List categories error:', error);
    res.status(500).json({ message: 'Server error fetching categories' });
  }
});

// POST / - Create category (admin only)
router.post('/', authorize('ADMIN'), async (req, res) => {
  try {
    const { name } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Category name is required' });
    }

    const existing = await prisma.category.findUnique({ where: { name: name.trim() } });
    if (existing) {
      return res.status(400).json({ message: 'Category with this name already exists' });
    }

    const category = await prisma.category.create({
      data: { name: name.trim() },
    });

    res.status(201).json(category);
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({ message: 'Server error creating category' });
  }
});

// PUT /:id - Update category (admin only)
router.put('/:id', authorize('ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Category name is required' });
    }

    const category = await prisma.category.findUnique({ where: { id: parseInt(id) } });
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    const duplicate = await prisma.category.findFirst({
      where: { name: name.trim(), id: { not: parseInt(id) } },
    });
    if (duplicate) {
      return res.status(400).json({ message: 'Another category with this name already exists' });
    }

    const updated = await prisma.category.update({
      where: { id: parseInt(id) },
      data: { name: name.trim() },
    });

    res.json(updated);
  } catch (error) {
    console.error('Update category error:', error);
    res.status(500).json({ message: 'Server error updating category' });
  }
});

// DELETE /:id - Delete category if no products (admin only)
router.delete('/:id', authorize('ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;

    const category = await prisma.category.findUnique({
      where: { id: parseInt(id) },
      include: { _count: { select: { products: true } } },
    });

    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    if (category._count.products > 0) {
      return res.status(400).json({
        message: `Cannot delete category. It has ${category._count.products} product(s) associated.`,
      });
    }

    await prisma.category.delete({ where: { id: parseInt(id) } });

    res.json({ message: 'Category deleted successfully' });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({ message: 'Server error deleting category' });
  }
});

module.exports = router;
