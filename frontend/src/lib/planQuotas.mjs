/**
 * Derives Settings quota display from the authoritative backend plan fields
 * (`maxProducts` / `maxCampaigns`, with `null` representing unlimited).
 */

const isUnlimitedValue = (value) =>
  value === null || value === Infinity || value === 'Infinity' || value === 'Unlimited';

const toCount = (value) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

const toLimit = (value) => {
  if (isUnlimitedValue(value)) return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
};

export function getPlanQuotas(plan, usage) {
  const planInfo = plan && typeof plan === 'object' ? plan : null;
  const usageInfo = usage && typeof usage === 'object' ? usage : {};

  const usedProducts = toCount(usageInfo.products);
  const usedCampaigns = toCount(usageInfo.campaigns);
  const maxProducts = toLimit(planInfo?.maxProducts);
  const maxCampaigns = toLimit(planInfo?.maxCampaigns);
  const productsUnlimited = isUnlimitedValue(planInfo?.maxProducts);
  const campaignsUnlimited = isUnlimitedValue(planInfo?.maxCampaigns);
  const productsLimitKnown = productsUnlimited || maxProducts !== null;
  const campaignsLimitKnown = campaignsUnlimited || maxCampaigns !== null;

  const productPct =
    !productsUnlimited && maxProducts
      ? Math.min(100, Math.round((usedProducts / maxProducts) * 100))
      : 0;
  const campaignPct =
    !campaignsUnlimited && maxCampaigns
      ? Math.min(100, Math.round((usedCampaigns / maxCampaigns) * 100))
      : 0;

  const productQuotaLabel = `${usedProducts} / ${
    productsUnlimited ? 'Unlimited' : productsLimitKnown ? maxProducts : '—'
  }`;
  const campaignQuotaLabel = `${usedCampaigns} / ${
    campaignsUnlimited ? 'Unlimited' : campaignsLimitKnown ? maxCampaigns : '—'
  }`;

  const productRemainingLabel = productsUnlimited
    ? 'No SKU catalog limits on this tier.'
    : productsLimitKnown
      ? `${Math.max(0, maxProducts - usedProducts)} product slots remaining.`
      : 'Plan limit unavailable.';
  const campaignRemainingLabel = campaignsUnlimited
    ? 'Unlimited concurrent flash campaigns.'
    : campaignsLimitKnown
      ? `${Math.max(0, maxCampaigns - usedCampaigns)} campaign slots remaining.`
      : 'Plan limit unavailable.';

  return {
    usedProducts,
    usedCampaigns,
    maxProducts,
    maxCampaigns,
    productsUnlimited,
    campaignsUnlimited,
    productsLimitKnown,
    campaignsLimitKnown,
    productPct,
    campaignPct,
    productQuotaLabel,
    campaignQuotaLabel,
    productRemainingLabel,
    campaignRemainingLabel,
  };
}
