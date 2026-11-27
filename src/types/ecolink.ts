export type UserRole = 'overview' | 'generator' | 'converter' | 'logistics';

export type OrgRole = 'generator' | 'converter' | 'logistics';

export type MaterialCategory =
  | 'Organic/Food Sludge'
  | 'Metal Scrap'
  | 'HDPE/PP Plastic Offcuts'
  | 'Textile Cotton Waste'
  | 'Fly Ash'
  | 'Wood Sawdust'
  | 'Used Industrial Oil';

export type QuantityUnit = 'Metric Tons' | 'Quintals' | 'Kilograms' | 'Liters';

export type ListingStatus =
  | 'Listed'
  | 'Matched'
  | 'Transport Assigned'
  | 'In Transit'
  | 'Processed & Settled';

export type OfferStatus = 'Pending' | 'Accepted' | 'Declined';

export type ShipmentStatus =
  | 'Awaiting Transport'
  | 'Pickup Scheduled'
  | 'In Transit'
  | 'Delivered to Plant';

export interface Organization {
  id: string;
  ownerUid: string;
  name: string;
  role: OrgRole;
  cluster: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
  acceptedMaterials: MaterialCategory[];
  fleetVehicles: string[];
  walletBalanceInr: number;
  verified: boolean;
}

export interface WasteListing {
  id: string;
  ownerUid: string;
  generatorOrgId: string;
  generatorName: string;
  category: MaterialCategory;
  title: string;
  quantity: number;
  unit: QuantityUnit;
  tonsEquivalent: number;
  askingPricePerUnitInr: number;
  locationCluster: string;
  city: string;
  lat: number;
  lng: number;
  purityNotes: string;
  pickupWindow: string;
  status: ListingStatus;
  acceptedOfferId?: string;
  isPublic: boolean;
  createdAtMs: number;
}

export interface PlantOffer {
  id: string;
  ownerUid: string;
  listingId: string;
  converterOrgId: string;
  converterName: string;
  converterCluster: string;
  converterLat: number;
  converterLng: number;
  offerPricePerTonInr: number;
  estimatedFreightInr: number;
  distanceKm: number;
  totalMaterialCostInr: number;
  endProduct: string;
  status: OfferStatus;
  createdAtMs: number;
}

export interface TransportJob {
  id: string;
  ownerUid: string;
  listingId: string;
  offerId: string;
  generatorOrgId: string;
  generatorName: string;
  converterOrgId: string;
  converterName: string;
  logisticsOrgId?: string;
  logisticsName?: string;
  pickupLocation: string;
  pickupLat: number;
  pickupLng: number;
  dropoffFacility: string;
  dropoffLat: number;
  dropoffLng: number;
  cargoType: string;
  weightTons: number;
  distanceKm: number;
  suggestedFreightInr: number;
  vehicleDetails?: string;
  scheduledPickupIso?: string;
  calendarEventId?: string;
  status: ShipmentStatus;
  createdAtMs: number;
}

export interface SettlementTransaction {
  id: string;
  ownerUid: string;
  shipmentId: string;
  listingId: string;
  generatorOrgId: string;
  generatorName: string;
  converterOrgId: string;
  converterName: string;
  logisticsOrgId: string;
  logisticsName: string;
  materialGrossInr: number;
  freightFeeInr: number;
  platformFeeInr: number;
  generatorNetInr: number;
  co2SavedKg: number;
  tonsDiverted: number;
  settledAtMs: number;
}

export interface ReusePathway {
  pathway: string;
  targetIndustry: string;
  endProduct: string;
  valuePotential: string;
}

export interface WasteAdviceResult {
  summary: string;
  estimatedMarketRateInrPerTon: {
    min: number;
    max: number;
    rationale: string;
  };
  co2SavingsPerTonKg: number;
  topReusePathways: ReusePathway[];
  handlingAndComplianceTips: string[];
}

export interface ToastItem {
  id: string;
  type: 'success' | 'info' | 'error';
  title: string;
  description?: string;
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  location?: string;
  description?: string;
  startIso: string;
  endIso: string;
  htmlLink?: string;
}

export interface EcoState {
  organizations: Organization[];
  listings: WasteListing[];
  offers: PlantOffer[];
  shipments: TransportJob[];
  transactions: SettlementTransaction[];
  activeOrgByRole: Record<OrgRole, string>;
}
