import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { getPlanQuotas } from '../src/lib/planQuotas.mjs';

const require = createRequire(import.meta.url);
const { serializePlan, PLANS } = require('../../backend/src/config/plans.js');

test('Starter product and campaign quotas match authoritative backend plan', () => {
  const quotas = getPlanQuotas(serializePlan('starter'), { products: 5, campaigns: 1 });
  assert.equal(quotas.maxProducts, PLANS.starter.maxProducts);
  assert.equal(quotas.maxCampaigns, PLANS.starter.maxCampaigns);
  assert.equal(quotas.productQuotaLabel, '5 / 25');
  assert.equal(quotas.campaignQuotaLabel, '1 / 3');
  assert.equal(quotas.productRemainingLabel, '20 product slots remaining.');
  assert.equal(quotas.campaignRemainingLabel, '2 campaign slots remaining.');
});

test('Growth product and campaign quotas match authoritative backend plan', () => {
  const quotas = getPlanQuotas(serializePlan('growth'), { products: 100, campaigns: 10 });
  assert.equal(quotas.maxProducts, PLANS.growth.maxProducts);
  assert.equal(quotas.maxCampaigns, PLANS.growth.maxCampaigns);
  assert.equal(quotas.productQuotaLabel, '100 / 250');
  assert.equal(quotas.campaignQuotaLabel, '10 / 25');
  assert.equal(quotas.productRemainingLabel, '150 product slots remaining.');
  assert.equal(quotas.campaignRemainingLabel, '15 campaign slots remaining.');
});

test('Scale product and campaign quotas are unlimited (serialized null)', () => {
  const plan = serializePlan('scale');
  assert.equal(plan.maxProducts, null);
  assert.equal(plan.maxCampaigns, null);
  const quotas = getPlanQuotas(plan, { products: 1000, campaigns: 50 });
  assert.equal(quotas.productsUnlimited, true);
  assert.equal(quotas.campaignsUnlimited, true);
  assert.equal(quotas.productQuotaLabel, '1000 / Unlimited');
  assert.equal(quotas.campaignQuotaLabel, '50 / Unlimited');
  assert.equal(quotas.productRemainingLabel, 'No SKU catalog limits on this tier.');
  assert.equal(quotas.campaignRemainingLabel, 'Unlimited concurrent flash campaigns.');
});

test('raw Infinity plan limits are treated as unlimited', () => {
  const quotas = getPlanQuotas(PLANS.scale, { products: 3, campaigns: 2 });
  assert.equal(quotas.productsUnlimited, true);
  assert.equal(quotas.campaignsUnlimited, true);
  assert.equal(quotas.productQuotaLabel, '3 / Unlimited');
  assert.equal(quotas.campaignQuotaLabel, '2 / Unlimited');
});

test('missing or malformed plan/usage data never displays undefined or NaN', () => {
  const cases = [
    [null, null],
    [undefined, undefined],
    [{ limits: { products: 25, campaigns: 3 } }, { products: 1, campaigns: 1 }],
    [{ maxProducts: 'abc', maxCampaigns: -5 }, { products: 'bad', campaigns: null }],
    [{ maxProducts: NaN, maxCampaigns: Infinity }, { products: 2, campaigns: 1 }],
    ['not-an-object', 'not-an-object'],
  ];

  for (const [plan, usage] of cases) {
    const quotas = getPlanQuotas(plan, usage);
    for (const value of Object.values(quotas)) {
      const text = String(value);
      assert.doesNotMatch(text, /undefined|NaN|Infinity/i);
    }
    assert.match(quotas.productQuotaLabel, /^\d+ \/ (—|Unlimited|\d+)$/);
    assert.match(quotas.campaignQuotaLabel, /^\d+ \/ (—|Unlimited|\d+)$/);
  }
});

test('usage percentages are bounded and consistent with limits', () => {
  const atLimit = getPlanQuotas(serializePlan('starter'), { products: 25, campaigns: 3 });
  assert.equal(atLimit.productPct, 100);
  assert.equal(atLimit.campaignPct, 100);
  const overLimit = getPlanQuotas(serializePlan('starter'), { products: 40, campaigns: 9 });
  assert.equal(overLimit.productPct, 100);
  assert.equal(overLimit.campaignPct, 100);
  assert.equal(overLimit.productRemainingLabel, '0 product slots remaining.');
  assert.equal(overLimit.campaignRemainingLabel, '0 campaign slots remaining.');
});
