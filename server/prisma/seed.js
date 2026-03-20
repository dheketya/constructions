const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const bcrypt = require('bcryptjs');

require('dotenv').config();
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Seeding database...');

  // Create admin user
  const adminPassword = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@store.com' },
    update: {},
    create: {
      name: 'Store Admin',
      email: 'admin@store.com',
      password: adminPassword,
      role: 'ADMIN',
    },
  });

  // Create cashier
  const cashierPassword = await bcrypt.hash('cashier123', 10);
  const cashier = await prisma.user.upsert({
    where: { email: 'cashier@store.com' },
    update: {},
    create: {
      name: 'Main Cashier',
      email: 'cashier@store.com',
      password: cashierPassword,
      role: 'CASHIER',
    },
  });

  // Create warehouse staff
  const warehousePassword = await bcrypt.hash('warehouse123', 10);
  const warehouse = await prisma.user.upsert({
    where: { email: 'warehouse@store.com' },
    update: {},
    create: {
      name: 'Warehouse Staff',
      email: 'warehouse@store.com',
      password: warehousePassword,
      role: 'WAREHOUSE',
    },
  });

  // Create categories
  const categories = await Promise.all([
    prisma.category.upsert({ where: { name: 'Pipes & Fittings' }, update: {}, create: { name: 'Pipes & Fittings' } }),
    prisma.category.upsert({ where: { name: 'Nails & Fasteners' }, update: {}, create: { name: 'Nails & Fasteners' } }),
    prisma.category.upsert({ where: { name: 'Cement & Concrete' }, update: {}, create: { name: 'Cement & Concrete' } }),
    prisma.category.upsert({ where: { name: 'Wire & Cable' }, update: {}, create: { name: 'Wire & Cable' } }),
    prisma.category.upsert({ where: { name: 'Wood & Plywood' }, update: {}, create: { name: 'Wood & Plywood' } }),
    prisma.category.upsert({ where: { name: 'Sand & Gravel' }, update: {}, create: { name: 'Sand & Gravel' } }),
    prisma.category.upsert({ where: { name: 'Roofing' }, update: {}, create: { name: 'Roofing' } }),
    prisma.category.upsert({ where: { name: 'Paint & Finishes' }, update: {}, create: { name: 'Paint & Finishes' } }),
    prisma.category.upsert({ where: { name: 'Tools & Hardware' }, update: {}, create: { name: 'Tools & Hardware' } }),
    prisma.category.upsert({ where: { name: 'Electrical' }, update: {}, create: { name: 'Electrical' } }),
  ]);

  // Create products with unit conversions
  const products = [
    {
      name: 'GI Pipe 1/2"',
      sku: 'PIPE-GI-050',
      baseUnit: 'piece',
      stockQty: 200,
      reorderLevel: 20,
      costPrice: 185,
      sellPrice: 250,
      categoryId: categories[0].id,
      location: 'Aisle A-1',
      unitConversions: [
        { unitName: 'batch (50 pcs)', factor: 50, sellPrice: 11500 },
        { unitName: 'meter', factor: 0.167, sellPrice: 45 },
      ],
    },
    {
      name: 'Common Nail 2"',
      sku: 'NAIL-COM-2',
      baseUnit: 'kg',
      stockQty: 500,
      reorderLevel: 50,
      costPrice: 65,
      sellPrice: 95,
      categoryId: categories[1].id,
      location: 'Aisle B-2',
      unitConversions: [
        { unitName: 'piece', factor: 0.005, sellPrice: 0.50 },
        { unitName: 'bundle (100 pcs)', factor: 0.5, sellPrice: 50 },
      ],
    },
    {
      name: 'Portland Cement (40kg)',
      sku: 'CEM-PORT-40',
      baseUnit: 'bag',
      stockQty: 150,
      reorderLevel: 30,
      costPrice: 220,
      sellPrice: 280,
      categoryId: categories[2].id,
      location: 'Warehouse W-1',
      unitConversions: [
        { unitName: 'pallet (10 bags)', factor: 10, sellPrice: 2700 },
      ],
    },
    {
      name: 'GI Wire #16',
      sku: 'WIRE-GI-16',
      baseUnit: 'kg',
      stockQty: 300,
      reorderLevel: 25,
      costPrice: 75,
      sellPrice: 110,
      categoryId: categories[3].id,
      location: 'Aisle C-1',
      unitConversions: [
        { unitName: 'roll (25 kg)', factor: 25, sellPrice: 2600 },
        { unitName: 'meter', factor: 0.05, sellPrice: 6 },
      ],
    },
    {
      name: 'Marine Plywood 1/4"',
      sku: 'PLY-MAR-025',
      baseUnit: 'sheet',
      stockQty: 80,
      reorderLevel: 10,
      costPrice: 450,
      sellPrice: 580,
      categoryId: categories[4].id,
      location: 'Warehouse W-2',
      unitConversions: [
        { unitName: 'bundle (5 sheets)', factor: 5, sellPrice: 2800 },
      ],
    },
    {
      name: 'Washed Sand',
      sku: 'SAND-WASH',
      baseUnit: 'kg',
      stockQty: 10000,
      reorderLevel: 1000,
      costPrice: 0.50,
      sellPrice: 1.20,
      categoryId: categories[5].id,
      location: 'Yard Y-1',
      unitConversions: [
        { unitName: 'sako (sack ~40kg)', factor: 40, sellPrice: 55 },
        { unitName: 'cubic meter (~1600kg)', factor: 1600, sellPrice: 1800 },
      ],
    },
    {
      name: 'Corrugated GI Sheet 8ft',
      sku: 'ROOF-GI-8',
      baseUnit: 'sheet',
      stockQty: 120,
      reorderLevel: 15,
      costPrice: 320,
      sellPrice: 420,
      categoryId: categories[6].id,
      location: 'Aisle D-1',
      unitConversions: [],
    },
    {
      name: 'Latex Paint White 4L',
      sku: 'PAINT-LAT-W4',
      baseUnit: 'gallon',
      stockQty: 60,
      reorderLevel: 10,
      costPrice: 350,
      sellPrice: 480,
      categoryId: categories[7].id,
      location: 'Aisle E-1',
      unitConversions: [
        { unitName: 'pail (16L / 4 gallons)', factor: 4, sellPrice: 1850 },
      ],
    },
    {
      name: 'Claw Hammer',
      sku: 'TOOL-HAM-CL',
      baseUnit: 'piece',
      stockQty: 25,
      reorderLevel: 5,
      costPrice: 150,
      sellPrice: 220,
      categoryId: categories[8].id,
      location: 'Aisle F-1',
      unitConversions: [],
    },
    {
      name: 'THHN Wire #12 (Stranded)',
      sku: 'ELEC-THHN-12',
      baseUnit: 'meter',
      stockQty: 2000,
      reorderLevel: 200,
      costPrice: 18,
      sellPrice: 28,
      categoryId: categories[9].id,
      location: 'Aisle G-1',
      unitConversions: [
        { unitName: 'roll (150m)', factor: 150, sellPrice: 3900 },
        { unitName: 'box (150m)', factor: 150, sellPrice: 3900 },
      ],
    },
  ];

  for (const productData of products) {
    const { unitConversions, ...product } = productData;
    const created = await prisma.product.upsert({
      where: { sku: product.sku },
      update: {},
      create: product,
    });

    for (const uc of unitConversions) {
      await prisma.unitConversion.upsert({
        where: { productId_unitName: { productId: created.id, unitName: uc.unitName } },
        update: {},
        create: { ...uc, productId: created.id },
      });
    }
  }

  // Create sample customers
  await Promise.all([
    prisma.customer.upsert({
      where: { id: 1 },
      update: {},
      create: { name: 'Juan Dela Cruz', phone: '09171234567', email: 'juan@email.com', address: '123 Main St, Manila', creditLimit: 50000 },
    }),
    prisma.customer.upsert({
      where: { id: 2 },
      update: {},
      create: { name: 'Maria Santos', phone: '09189876543', email: 'maria@email.com', address: '456 Rizal Ave, Quezon City', creditLimit: 30000 },
    }),
    prisma.customer.upsert({
      where: { id: 3 },
      update: {},
      create: { name: 'Pedro Reyes Construction', phone: '09201112233', address: '789 EDSA, Makati', creditLimit: 100000 },
    }),
  ]);

  // Create sample suppliers
  await Promise.all([
    prisma.supplier.upsert({
      where: { id: 1 },
      update: {},
      create: { name: 'Metro Steel Corp', contactPerson: 'Mr. Lim', phone: '028881234', email: 'sales@metrosteel.ph', paymentTerms: 'Net 30' },
    }),
    prisma.supplier.upsert({
      where: { id: 2 },
      update: {},
      create: { name: 'Republic Cement', contactPerson: 'Ms. Garcia', phone: '028885678', email: 'orders@repcement.ph', paymentTerms: 'COD' },
    }),
    prisma.supplier.upsert({
      where: { id: 3 },
      update: {},
      create: { name: 'National Hardware Supply', contactPerson: 'Mr. Tan', phone: '028889012', email: 'supply@nathardware.ph', paymentTerms: 'Net 15' },
    }),
  ]);

  console.log('Seed completed!');
  console.log('');
  console.log('Default login credentials:');
  console.log('  Admin:     admin@store.com / admin123');
  console.log('  Cashier:   cashier@store.com / cashier123');
  console.log('  Warehouse: warehouse@store.com / warehouse123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
