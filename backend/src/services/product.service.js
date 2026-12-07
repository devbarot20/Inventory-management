'use strict';

const mongoose = require('mongoose');
const { Product, StockSnapshot, SalesHistory, User } = require('../models');
const ApiError = require('../errors/ApiError');
const { toUtcDay } = require('../models/common');
const { toOwnerId } = require('../utils/ownership');
const { getPlan } = require('../config/plans');

async function assertProductCapacity(owner, skusToCreateCount) {
  if (!skusToCreateCount || skusToCreateCount <= 0) return;
  const user = await User.findById(owner).select('plan').lean();
  const plan = getPlan(user?.plan);
  const limit = plan.maxProducts;
  if (!Number.isFinite(limit)) return;
  const used = await Product.countDocuments({ createdBy: owner });
  if (used + skusToCreateCount > limit) {
    throw ApiError.forbidden(
      `${plan.name} plan limit reached: ${limit} products. Upgrade your plan to add more.`,
      { code: 'PLAN_LIMIT', resource: 'products', limit, used },
    );
  }
}

async function assertCanCreateSku(owner, sku) {
  const existing = await Product.findOne({ sku, createdBy: owner }).select('_id').lean();
  if (existing) return;
  await assertProductCapacity(owner, 1);
}

async function listProducts({ search, category } = {}, userId) {
  const owner = toOwnerId(userId);
  const query = { createdBy: owner };
  if (category && category !== 'All') {
    query.category = category;
  }
  if (search) {
    const regex = new RegExp(search, 'i');
    query.$or = [
      { sku: regex },
      { name: regex },
      { size: regex },
      { color: regex },
      { parentGroup: regex },
      { category: regex },
    ];
  }

  const products = await Product.find(query).sort({ sku: 1 }).lean();

  if (products.length === 0) {
    return [];
  }

  const skus = products.map((p) => p.sku);

  // Fetch the latest stock snapshot for each SKU
  const latestSnapshots = await StockSnapshot.aggregate([
    { $match: { createdBy: owner, sku: { $in: skus } } },
    { $sort: { date: -1 } },
    {
      $group: {
        _id: '$sku',
        latestDate: { $first: '$date' },
        unitsAvailable: { $first: '$unitsAvailable' },
      },
    },
  ]);

  const stockMap = new Map();
  for (const snap of latestSnapshots) {
    stockMap.set(snap._id, {
      unitsAvailable: snap.unitsAvailable,
      date: snap.latestDate,
    });
  }

  return products.map((p) => ({
    id: p._id.toString(),
    sku: p.sku,
    name: p.name,
    category: p.category || 'General',
    parentGroup: p.parentGroup || null,
    size: p.size || null,
    color: p.color || null,
    price: p.price ?? null,
    costPrice: p.costPrice ?? null,
    supplierName: p.supplierName || 'Primary Supplier',
    supplierEmail: p.supplierEmail || null,
    leadTimeDays: p.leadTimeDays ?? 7,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    currentStock: stockMap.get(p.sku) || null,
  }));
}

async function getProductById(id, userId) {
  const owner = toOwnerId(userId);
  let product;
  if (id.match(/^[0-9a-fA-F]{24}$/)) {
    product = await Product.findOne({ _id: id, createdBy: owner }).lean();
  }
  if (!product) {
    product = await Product.findOne({ sku: id.toUpperCase(), createdBy: owner }).lean();
  }
  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  // Get stock snapshots history
  const stockHistory = await StockSnapshot.find({ sku: product.sku, createdBy: owner })
    .sort({ date: -1 })
    .limit(30)
    .lean();

  // Get recent sales history
  const recentSales = await SalesHistory.find({ sku: product.sku, createdBy: owner })
    .sort({ date: -1 })
    .limit(30)
    .lean();

  return {
    id: product._id.toString(),
    sku: product.sku,
    name: product.name,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
    currentStock: stockHistory[0] ? stockHistory[0].unitsAvailable : null,
    stockHistory: stockHistory.map((s) => ({
      date: s.date,
      unitsAvailable: s.unitsAvailable,
    })),
    recentSales: recentSales.map((s) => ({
      date: s.date,
      unitsSold: s.unitsSold,
      price: s.price,
      discountPct: s.discountPct,
    })),
  };
}

async function createProduct(
  {
    sku,
    name,
    category,
    parentGroup,
    size,
    color,
    price,
    costPrice,
    supplierName,
    supplierEmail,
    leadTimeDays,
    initialStock,
  },
  userId,
) {
  const owner = toOwnerId(userId);
  const existing = await Product.findOne({ sku: sku.toUpperCase(), createdBy: owner });
  if (existing) {
    throw ApiError.conflict(`Product with SKU "${sku}" already exists`);
  }

  const product = await Product.create({
    sku: sku.toUpperCase(),
    name,
    category: category || 'General',
    parentGroup: parentGroup || null,
    size: size || null,
    color: color || null,
    price: price !== undefined && price !== null ? Number(price) : undefined,
    costPrice: costPrice !== undefined && costPrice !== null ? Number(costPrice) : undefined,
    supplierName: supplierName || undefined,
    supplierEmail: supplierEmail || undefined,
    leadTimeDays: leadTimeDays !== undefined && leadTimeDays !== null ? Number(leadTimeDays) : undefined,
    createdBy: owner,
  });

  if (initialStock !== undefined && initialStock !== null && !isNaN(Number(initialStock))) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    await StockSnapshot.create({
      sku: product.sku,
      date: today,
      unitsAvailable: Number(initialStock),
      createdBy: owner,
    });
  }

  return product;
}

async function updateProduct(id, updateData, userId) {
  const owner = toOwnerId(userId);
  const product = mongoose.isValidObjectId(id)
    ? await Product.findOne({ _id: id, createdBy: owner })
    : null;
  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  if (updateData.sku && updateData.sku !== product.sku) {
    const existing = await Product.findOne({ sku: updateData.sku.toUpperCase(), createdBy: owner });
    if (existing && existing.id !== product.id) {
      throw ApiError.conflict(`Product with SKU "${updateData.sku}" already exists`);
    }
    product.sku = updateData.sku.toUpperCase();
  }

  if (updateData.name !== undefined) product.name = updateData.name;
  if (updateData.category !== undefined) product.category = updateData.category;
  if (updateData.parentGroup !== undefined) product.parentGroup = updateData.parentGroup;
  if (updateData.size !== undefined) product.size = updateData.size;
  if (updateData.color !== undefined) product.color = updateData.color;
  if (updateData.price !== undefined) product.price = Number(updateData.price);
  if (updateData.costPrice !== undefined) product.costPrice = Number(updateData.costPrice);
  if (updateData.supplierName !== undefined) product.supplierName = updateData.supplierName;
  if (updateData.supplierEmail !== undefined) product.supplierEmail = updateData.supplierEmail;
  if (updateData.leadTimeDays !== undefined) product.leadTimeDays = Number(updateData.leadTimeDays);

  await product.save();
  return product;
}

/**
 * Generates an entire SKU variant matrix for a product family (e.g. Size x Color).
 */
async function generateVariantMatrix(
  {
    baseName,
    baseSkuPrefix,
    category = 'Apparel',
    sizes,
    colors,
    price,
    costPrice,
    supplierName,
    leadTimeDays,
    initialStock,
  },
  userId,
) {
  const owner = toOwnerId(userId);
  const cleanPrefix = baseSkuPrefix.trim().toUpperCase();
  const createdVariants = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  // Pre-check plan capacity for new variants to avoid partial matrix creation.
  const plannedSkus = [];
  for (const color of colors) {
    const cleanColor = color.trim();
    const colorCode =
      cleanColor
        .replace(/[^a-z0-9]/gi, '')
        .slice(0, 3)
        .toUpperCase() || 'COL';
    for (const size of sizes) {
      const cleanSize = size.trim();
      const sizeCode = cleanSize.replace(/[^a-z0-9]/gi, '').toUpperCase() || 'STD';
      plannedSkus.push(`${cleanPrefix}-${colorCode}-${sizeCode}`);
    }
  }
  const uniquePlanned = [...new Set(plannedSkus)];
  const existingCount = await Product.countDocuments({ createdBy: owner, sku: { $in: uniquePlanned } });
  await assertProductCapacity(owner, uniquePlanned.length - existingCount);

  for (const color of colors) {
    const cleanColor = color.trim();
    const colorCode =
      cleanColor
        .replace(/[^a-z0-9]/gi, '')
        .slice(0, 3)
        .toUpperCase() || 'COL';

    for (const size of sizes) {
      const cleanSize = size.trim();
      const sizeCode = cleanSize.replace(/[^a-z0-9]/gi, '').toUpperCase() || 'STD';
      const variantSku = `${cleanPrefix}-${colorCode}-${sizeCode}`;
      const variantName = `${baseName} - ${cleanColor} / ${cleanSize}`;

      const product = await Product.findOneAndUpdate(
        { sku: variantSku, createdBy: owner },
        {
          $set: {
            name: variantName,
            category,
            parentGroup: baseName,
            size: cleanSize,
            color: cleanColor,
            price: price !== undefined ? Number(price) : undefined,
            costPrice: costPrice !== undefined ? Number(costPrice) : undefined,
            supplierName: supplierName || undefined,
            leadTimeDays: leadTimeDays !== undefined ? Number(leadTimeDays) : undefined,
            createdBy: owner,
          },
          $setOnInsert: { sku: variantSku },
        },
        { upsert: true, returnDocument: 'after', runValidators: true },
      );

      if (initialStock !== undefined && initialStock !== null && Number(initialStock) >= 0) {
        await StockSnapshot.findOneAndUpdate(
          { sku: variantSku, date: today, createdBy: owner },
          { unitsAvailable: Number(initialStock), createdBy: owner },
          { upsert: true, returnDocument: 'after' },
        );
      }

      createdVariants.push(product);
    }
  }

  return {
    message: `Generated ${createdVariants.length} product variants for "${baseName}"`,
    parentGroup: baseName,
    count: createdVariants.length,
    variants: createdVariants,
  };
}

async function deleteProduct(id, userId) {
  const owner = toOwnerId(userId);
  const product = mongoose.isValidObjectId(id)
    ? await Product.findOneAndDelete({ _id: id, createdBy: owner })
    : null;
  if (!product) {
    throw ApiError.notFound('Product not found');
  }
  return { message: 'Product deleted successfully', id: product.id, sku: product.sku };
}

async function recordStock({ sku, date, unitsAvailable }, userId) {
  const owner = toOwnerId(userId);
  const normalizedSku = sku.toUpperCase();
  const normalizedDate = toUtcDay(date);

  // Upsert product stub only when it does not exist (respect plan limits).
  const existingProduct = await Product.findOne({ sku: normalizedSku, createdBy: owner }).select('_id').lean();
  if (!existingProduct) {
    await assertProductCapacity(owner, 1);
    await Product.create({ sku: normalizedSku, name: normalizedSku, createdBy: owner });
  }

  const snapshot = await StockSnapshot.findOneAndUpdate(
    { sku: normalizedSku, date: normalizedDate, createdBy: owner },
    { $set: { unitsAvailable } },
    { upsert: true, returnDocument: 'after', runValidators: true },
  );

  return snapshot;
}

async function getStockSnapshots(sku, userId) {
  const query = { createdBy: toOwnerId(userId) };
  if (sku) query.sku = sku.toUpperCase();
  return StockSnapshot.find(query).sort({ date: -1 }).limit(100).lean();
}

module.exports = {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  generateVariantMatrix,
  recordStock,
  getStockSnapshots,
};
