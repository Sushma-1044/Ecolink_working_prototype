import type { MaterialCategory, QuantityUnit } from '../types/ecolink';

export interface IndustrialClusterPreset {
  cluster: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
}

export const INDIAN_CLUSTERS: IndustrialClusterPreset[] = [
  {
    cluster: 'Pune MIDC (Bhosari)',
    city: 'Pune',
    state: 'Maharashtra',
    lat: 18.6298,
    lng: 73.8414,
  },
  {
    cluster: 'Chakan Industrial Area',
    city: 'Pune',
    state: 'Maharashtra',
    lat: 18.7606,
    lng: 73.8636,
  },
  {
    cluster: 'Bhiwandi Logistics Hub',
    city: 'Thane',
    state: 'Maharashtra',
    lat: 19.2813,
    lng: 73.0483,
  },
  {
    cluster: 'Thane-Belapur MIDC',
    city: 'Navi Mumbai',
    state: 'Maharashtra',
    lat: 19.1246,
    lng: 73.0159,
  },
  {
    cluster: 'Peenya Industrial Area',
    city: 'Bengaluru',
    state: 'Karnataka',
    lat: 13.0285,
    lng: 77.5197,
  },
  {
    cluster: 'Vatva GIDC',
    city: 'Ahmedabad',
    state: 'Gujarat',
    lat: 22.9566,
    lng: 72.6416,
  },
  {
    cluster: 'Tiruppur Textile Cluster',
    city: 'Tiruppur',
    state: 'Tamil Nadu',
    lat: 11.1085,
    lng: 77.3411,
  },
  {
    cluster: 'Sriperumbudur Industrial Corridor',
    city: 'Chennai',
    state: 'Tamil Nadu',
    lat: 12.9675,
    lng: 79.9419,
  },
];

export const MATERIAL_CATEGORIES: MaterialCategory[] = [
  'Organic/Food Sludge',
  'Metal Scrap',
  'HDPE/PP Plastic Offcuts',
  'Textile Cotton Waste',
  'Fly Ash',
  'Wood Sawdust',
  'Used Industrial Oil',
];

export const QUANTITY_UNITS: QuantityUnit[] = [
  'Metric Tons',
  'Quintals',
  'Kilograms',
  'Liters',
];

export const CO2_SAVINGS_KG_PER_TON: Record<MaterialCategory, number> = {
  'Organic/Food Sludge': 620,
  'Metal Scrap': 1850,
  'HDPE/PP Plastic Offcuts': 1520,
  'Textile Cotton Waste': 1140,
  'Fly Ash': 780,
  'Wood Sawdust': 540,
  'Used Industrial Oil': 1380,
};

export const SUGGESTED_END_PRODUCTS: Record<MaterialCategory, string> = {
  'Organic/Food Sludge': 'Organic Vermicompost & Bio-CNG',
  'Metal Scrap': 'Recovered Aluminum & Steel Ingots',
  'HDPE/PP Plastic Offcuts': 'Recycled HDPE/PP Extrusion Granules',
  'Textile Cotton Waste': 'Recycled Yarn & Non-Woven Felt',
  'Fly Ash': 'Pozzolana Eco-Bricks & Cement Additive',
  'Wood Sawdust': 'Biomass Briquette Bio-Fuel',
  'Used Industrial Oil': 'Re-Refined Base Lubricant Oil',
};
