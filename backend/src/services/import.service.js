'use strict';

const { parse } = require('csv-parse/sync');
const { Product, SalesHistory, StockSnapshot, User } = require('../models');
const { SKU_PATTERN, toUtcDay } = require('../models/common');
const ApiError = require('../errors/ApiError');
const { toOwnerId } = require('../utils/ownership');
const { getPlan } = require('../config/plans');

async function assertCanCreateProducts(owner, skus) {
  const unique = [...new Set(skus.map((s) => String(s).toUpperCase()))];
  if (unique.length === 0) return;
  const existing = await Product.find({ createdBy: owner, sku: { $in: unique } }).select('sku').lean();
  const existingSet = new Set(existing.map((p) => p.sku));
  const newCount = unique.filter((sku) => !existingSet.has(sku)).length;
  if (newCount <= 0) return;
  const user = await User.findById(owner).select('plan').lean();
  const plan = getPlan(user?.plan);
  const limit = plan.maxProducts;
  if (!Number.isFinite(limit)) return;
  const used = await Product.countDocuments({ createdBy: owner });
  if (used + newCount > limit) {
    throw ApiError.forbidden(
      `${plan.name} plan limit reached: ${limit} products. Import would create ${newCount} new product(s).`,
      { code: 'PLAN_LIMIT', resource: 'products', limit, used },
    );
  }
}

const VALID_IMPORT_TYPES = Object.freeze(['products', 'sales_history', 'stock_snapshots']);

function validateProductRow(row) {
  const sku = (row.sku || row.SKU || '').trim().toUpperCase();
  const name = (row.name || row.Name || row.product_name || row.productName || '').trim();
  const category = (row.category || row.Category || '').trim();
  const rawPrice = (row.price || row.Price || '').trim();
  const rawCostPrice = (row.costPrice || row.cost_price || row.CostPrice || row.cost || '').trim();
  const size = (row.size || row.Size || '').trim();
  const color = (row.color || row.Color || '').trim();
  const supplierName = (row.supplierName || row.supplier_name || row.supplier || row.Supplier || '').trim();
  const supplierEmail = (row.supplierEmail || row.supplier_email || '').trim().toLowerCase();
  const rawLeadTime = (row.leadTimeDays || row.lead_time_days || row.lead_time || row.leadTime || '').trim();

  if (!sku) {
    return { valid: false, reason: 'Missing SKU' };
  }
  if (!SKU_PATTERN.test(sku)) {
    return {
      valid: false,
      reason: 'Invalid SKU format (must start with letter/number, max 64 characters)',
    };
  }
  if (!name) {
    return { valid: false, reason: 'Missing product name' };
  }

  let price;
  if (rawPrice !== '') {
    price = Number(rawPrice);
    if (Number.isNaN(price) || price < 0) {
      return { valid: false, reason: `Invalid price: "${rawPrice}" (cannot be negative)` };
    }
  }

  let costPrice;
  if (rawCostPrice !== '') {
    costPrice = Number(rawCostPrice);
    if (Number.isNaN(costPrice) || costPrice < 0) {
      return { valid: false, reason: `Invalid costPrice: "${rawCostPrice}" (cannot be negative)` };
    }
  }

  let leadTimeDays;
  if (rawLeadTime !== '') {
    leadTimeDays = Number(rawLeadTime);
    if (Number.isNaN(leadTimeDays) || leadTimeDays < 0) {
      return { valid: false, reason: `Invalid leadTimeDays: "${rawLeadTime}" (cannot be negative)` };
    }
  }

  return {
    valid: true,
    data: {
      sku,
      name,
      category: category || undefined,
      price,
      costPrice,
      size: size || undefined,
      color: color || undefined,
      supplierName: supplierName || undefined,
      supplierEmail: supplierEmail || undefined,
      leadTimeDays,
    },
  };
}

function validateSalesHistoryRow(row) {
  const sku = (row.sku || row.SKU || '').trim().toUpperCase();
  const rawDate = (row.date || row.Date || '').trim();
  const rawUnits = (row.unitsSold || row.units_sold || row.UnitsSold || row.units || '').trim();
  const rawPrice = (row.price || row.Price || '').trim();
  const rawDiscount = (row.discountPct || row.discount_pct || row.discount || '').trim();

  if (!sku || !SKU_PATTERN.test(sku)) {
    return { valid: false, reason: 'Missing or invalid SKU' };
  }

  if (!rawDate) {
    return { valid: false, reason: 'Missing date' };
  }

  const parsedDate = new Date(rawDate);
  if (Number.isNaN(parsedDate.getTime())) {
    return { valid: false, reason: `Invalid date format: "${rawDate}"` };
  }

  const unitsSold = Number(rawUnits);
  if (rawUnits === '' || Number.isNaN(unitsSold) || !Number.isInteger(unitsSold) || unitsSold < 0) {
    return {
      valid: false,
      reason: `Invalid unitsSold: "${rawUnits}" (cannot be negative; must be a non-negative integer)`,
    };
  }

  let price = null;
  if (rawPrice !== '') {
    price = Number(rawPrice);
    if (Number.isNaN(price) || price < 0) {
      return { valid: false, reason: `Invalid price: "${rawPrice}" (cannot be negative)` };
    }
  }

  let discountPct = 0;
  if (rawDiscount !== '') {
    discountPct = Number(rawDiscount);
    if (Number.isNaN(discountPct) || discountPct < 0 || discountPct > 100) {
      return {
        valid: false,
        reason: `Invalid discountPct: "${rawDiscount}" (must be between 0 and 100)`,
      };
    }
  }

  return {
    valid: true,
    data: {
      sku,
      date: toUtcDay(parsedDate),
      unitsSold,
      price,
      discountPct,
    },
  };
}

function validateStockSnapshotRow(row) {
  const sku = (row.sku || row.SKU || '').trim().toUpperCase();
  const rawDate = (row.date || row.Date || '').trim();
  const rawUnits = (
    row.unitsAvailable ||
    row.units_available ||
    row.UnitsAvailable ||
    row.units ||
    ''
  ).trim();

  if (!sku || !SKU_PATTERN.test(sku)) {
    return { valid: false, reason: 'Missing or invalid SKU' };
  }

  if (!rawDate) {
    return { valid: false, reason: 'Missing date' };
  }

  const parsedDate = new Date(rawDate);
  if (Number.isNaN(parsedDate.getTime())) {
    return { valid: false, reason: `Invalid date format: "${rawDate}"` };
  }

  const unitsAvailable = Number(rawUnits);
  if (
    rawUnits === '' ||
    Number.isNaN(unitsAvailable) ||
    !Number.isInteger(unitsAvailable) ||
    unitsAvailable < 0
  ) {
    return {
      valid: false,
      reason: `Invalid unitsAvailable: "${rawUnits}" (cannot be negative; must be a non-negative integer)`,
    };
  }

  return {
    valid: true,
    data: {
      sku,
      date: toUtcDay(parsedDate),
      unitsAvailable,
    },
  };
}

async function processCsvImport(csvContent, type, userId) {
  if (!VALID_IMPORT_TYPES.includes(type)) {
    throw ApiError.badRequest(
      `Invalid import type "${type}". Allowed types: ${VALID_IMPORT_TYPES.join(', ')}`,
    );
  }

  if (!csvContent || typeof csvContent !== 'string' || !csvContent.trim()) {
    throw ApiError.badRequest('CSV content is empty');
  }

  let records;
  try {
    records = parse(csvContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    });
  } catch (err) {
    throw ApiError.badRequest(`Failed to parse CSV: ${err.message}`);
  }

  if (!records || records.length === 0) {
    throw ApiError.badRequest('CSV contains no data rows');
  }

  const validRows = [];
  const rejectedRows = [];

  for (let i = 0; i < records.length; i++) {
    const rawRow = records[i];
    const rowNumber = i + 2; // Row 1 is header, so data starts at row 2

    let result;
    if (type === 'products') {
      result = validateProductRow(rawRow);
    } else if (type === 'sales_history') {
      result = validateSalesHistoryRow(rawRow);
    } else if (type === 'stock_snapshots') {
      result = validateStockSnapshotRow(rawRow);
    }

    if (result.valid) {
      validRows.push(result.data);
    } else {
      rejectedRows.push({
        row: rowNumber,
        data: rawRow,
        reason: result.reason,
      });
    }
  }

  const owner = toOwnerId(userId);
  let insertedOrUpdatedCount = 0;

  if (validRows.length > 0) {
    if (type === 'products') {
      await assertCanCreateProducts(owner, validRows.map((p) => p.sku));
      const operations = validRows.map((p) => {
        const updateDoc = { name: p.name, createdBy: owner };
        if (p.category !== undefined) updateDoc.category = p.category;
        if (p.price !== undefined) updateDoc.price = p.price;
        if (p.costPrice !== undefined) updateDoc.costPrice = p.costPrice;
        if (p.size !== undefined) updateDoc.size = p.size;
        if (p.color !== undefined) updateDoc.color = p.color;
        if (p.supplierName !== undefined) updateDoc.supplierName = p.supplierName;
        if (p.supplierEmail !== undefined) updateDoc.supplierEmail = p.supplierEmail;
        if (p.leadTimeDays !== undefined) updateDoc.leadTimeDays = p.leadTimeDays;

        return {
          updateOne: {
            filter: { sku: p.sku, createdBy: owner },
            update: {
              $set: updateDoc,
              $setOnInsert: { sku: p.sku },
            },
            upsert: true,
          },
        };
      });
      const writeResult = await Product.bulkWrite(operations, { ordered: false });
      insertedOrUpdatedCount = (writeResult.upsertedCount || 0) + (writeResult.modifiedCount || 0);
    } else if (type === 'sales_history') {
      // Ensure products exist stubs
      const uniqueSkus = [...new Set(validRows.map((r) => r.sku))];
      await assertCanCreateProducts(owner, uniqueSkus);
      const productOps = uniqueSkus.map((sku) => ({
        updateOne: {
          filter: { sku, createdBy: owner },
          update: { $setOnInsert: { sku, name: sku, createdBy: owner } },
          upsert: true,
        },
      }));
      await Product.bulkWrite(productOps, { ordered: false });

      const salesOps = validRows.map((s) => ({
        updateOne: {
          filter: { sku: s.sku, date: s.date, createdBy: owner },
          update: {
            $set: {
              unitsSold: s.unitsSold,
              price: s.price,
              discountPct: s.discountPct,
            },
          },
          upsert: true,
        },
      }));
      const writeResult = await SalesHistory.bulkWrite(salesOps, { ordered: false });
      insertedOrUpdatedCount = (writeResult.upsertedCount || 0) + (writeResult.modifiedCount || 0);
    } else if (type === 'stock_snapshots') {
      // Ensure products exist stubs
      const uniqueSkus = [...new Set(validRows.map((r) => r.sku))];
      await assertCanCreateProducts(owner, uniqueSkus);
      const productOps = uniqueSkus.map((sku) => ({
        updateOne: {
          filter: { sku, createdBy: owner },
          update: { $setOnInsert: { sku, name: sku, createdBy: owner } },
          upsert: true,
        },
      }));
      await Product.bulkWrite(productOps, { ordered: false });

      const stockOps = validRows.map((st) => ({
        updateOne: {
          filter: { sku: st.sku, date: st.date, createdBy: owner },
          update: {
            $set: {
              unitsAvailable: st.unitsAvailable,
            },
          },
          upsert: true,
        },
      }));
      const writeResult = await StockSnapshot.bulkWrite(stockOps, { ordered: false });
      insertedOrUpdatedCount = (writeResult.upsertedCount || 0) + (writeResult.modifiedCount || 0);
    }
  }

  return {
    type,
    totalRows: records.length,
    successCount: validRows.length,
    processedCount: insertedOrUpdatedCount,
    rejectedCount: rejectedRows.length,
    rejectedRows,
  };
}

module.exports = {
  VALID_IMPORT_TYPES,
  processCsvImport,
};
