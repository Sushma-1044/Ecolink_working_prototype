import { CO2_SAVINGS_KG_PER_TON } from '../data/indianClusters';
import type { Organization, QuantityUnit, WasteListing } from '../types/ecolink';

export const ECOLINK_PLATFORM_FEE_RATE = 0.02; // 2%

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatNumberIn(value: number, decimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function convertToTons(quantity: number, unit: QuantityUnit): number {
  const q = Math.max(0, quantity);
  switch (unit) {
    case 'Metric Tons':
      return Number(q.toFixed(3));
    case 'Quintals':
      return Number((q * 0.1).toFixed(3));
    case 'Kilograms':
    case 'Liters':
      return Number((q * 0.001).toFixed(3));
    default:
      return Number(q.toFixed(3));
  }
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  // Road distance factor (~1.22x straight-line distance in India)
  return Math.max(8, Math.round(R * c * 1.22));
}

export function calculateFreightInr(distanceKm: number, tons: number): number {
  const safeDist = Math.max(8, distanceKm);
  const safeTons = Math.max(0.5, tons);
  // Base loading + per km tariff scaled by tonnage
  return Math.round(1400 + safeDist * (22 + safeTons * 2.6));
}

export function calculateCompatibilityScore(
  listing: WasteListing,
  plant: Organization
): { score: number; distanceKm: number; materialMatched: boolean } {
  const distanceKm = haversineDistanceKm(listing.lat, listing.lng, plant.lat, plant.lng);
  const materialMatched = plant.acceptedMaterials.includes(listing.category);

  let score = materialMatched ? 68 : 24;
  if (distanceKm <= 40) score += 28;
  else if (distanceKm <= 120) score += 22;
  else if (distanceKm <= 350) score += 14;
  else if (distanceKm <= 700) score += 8;
  else score += 3;

  if (listing.tonsEquivalent >= 4) score += 3;

  return {
    score: Math.min(99, Math.max(18, score)),
    distanceKm,
    materialMatched,
  };
}

export function calculateSettlementBreakdown(
  materialGrossInr: number,
  freightFeeInr: number,
  category: WasteListing['category'],
  tonsDiverted: number
) {
  const gross = Math.max(0, Math.round(materialGrossInr));
  const freight = Math.max(0, Math.round(freightFeeInr));
  const platformFeeInr = Math.round((gross + freight) * ECOLINK_PLATFORM_FEE_RATE);
  const generatorNetInr = Math.max(0, gross - Math.round(gross * ECOLINK_PLATFORM_FEE_RATE));
  const logisticsNetInr = Math.max(0, freight - Math.round(freight * ECOLINK_PLATFORM_FEE_RATE));
  const co2PerTon = CO2_SAVINGS_KG_PER_TON[category] ?? 750;
  const co2SavedKg = Math.round(tonsDiverted * co2PerTon);

  return {
    materialGrossInr: gross,
    freightFeeInr: freight,
    platformFeeInr,
    generatorNetInr,
    logisticsNetInr,
    totalConverterOutlayInr: gross + freight,
    co2SavedKg,
  };
}

export function getListingGrossValueInr(listing: WasteListing): number {
  return Math.round(listing.quantity * listing.askingPricePerUnitInr);
}
