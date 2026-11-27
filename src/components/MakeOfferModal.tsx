import { useState, useEffect } from 'react';
import { X, IndianRupee, Truck } from 'lucide-react';
import type { Organization, WasteListing } from '../types/ecolink';
import { SUGGESTED_END_PRODUCTS } from '../data/indianClusters';
import {
  calculateFreightInr,
  formatInr,
  haversineDistanceKm,
} from '../utils/calculations';

interface MakeOfferModalProps {
  listing: WasteListing | null;
  plant: Organization | null;
  onClose: () => void;
  onSubmit: (payload: {
    listing: WasteListing;
    offerPricePerTonInr: number;
    endProduct: string;
    estimatedFreightInr: number;
    distanceKm: number;
    totalMaterialCostInr: number;
  }) => void;
}

export function MakeOfferModal({
  listing,
  plant,
  onClose,
  onSubmit,
}: MakeOfferModalProps) {
  const [pricePerTon, setPricePerTon] = useState<string>('2000');
  const [endProduct, setEndProduct] = useState<string>('');

  useEffect(() => {
    if (!listing) return;
    const approxTonRate =
      listing.tonsEquivalent > 0 && listing.askingPricePerUnitInr > 0
        ? Math.round((listing.quantity * listing.askingPricePerUnitInr) / listing.tonsEquivalent)
        : 1800;
    setPricePerTon(String(approxTonRate));
    setEndProduct(SUGGESTED_END_PRODUCTS[listing.category] || 'Recycled Industrial Feedstock');
  }, [listing]);

  if (!listing || !plant) return null;

  const distanceKm = haversineDistanceKm(listing.lat, listing.lng, plant.lat, plant.lng);
  const estimatedFreightInr = calculateFreightInr(distanceKm, listing.tonsEquivalent);
  const numericRate = Math.max(0, Number(pricePerTon) || 0);
  const totalMaterialCostInr = Math.round(numericRate * listing.tonsEquivalent);
  const totalOutlay = totalMaterialCostInr + estimatedFreightInr;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!endProduct.trim()) return;
    onSubmit({
      listing,
      offerPricePerTonInr: numericRate,
      endProduct: endProduct.trim(),
      estimatedFreightInr,
      distanceKm,
      totalMaterialCostInr,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl max-w-lg w-full shadow-xl overflow-hidden"
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium text-emerald-700">
              Submit Procurement Offer · {plant.name}
            </p>
            <h3 className="text-lg font-semibold text-slate-900 mt-0.5">{listing.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2">
            <span>{listing.generatorName}</span>
            <span aria-hidden="true">·</span>
            <span>{listing.tonsEquivalent} Metric Tons</span>
            <span aria-hidden="true">·</span>
            <span>{distanceKm} km haul</span>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">
              Offer Rate (₹ per Metric Ton)
            </label>
            <div className="relative">
              <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                min={0}
                step={50}
                required
                value={pricePerTon}
                onChange={(e) => setPricePerTon(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 border border-slate-300 rounded-lg text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">
              Target Recycled End-Product
            </label>
            <input
              type="text"
              required
              maxLength={140}
              value={endProduct}
              onChange={(e) => setEndProduct(e.target.value)}
              placeholder="e.g., Organic Vermicompost, Recycled HDPE Granules"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-sm">
            <div className="flex items-center justify-between text-slate-600">
              <span>Material Cost ({listing.tonsEquivalent}T)</span>
              <span className="font-mono font-medium text-slate-900 tabular-nums">
                {formatInr(totalMaterialCostInr)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-slate-400" />
                Estimated Freight ({distanceKm} km)
              </span>
              <span className="font-mono font-medium text-slate-900 tabular-nums">
                {formatInr(estimatedFreightInr)}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between font-semibold text-slate-900">
              <span>Total Plant Landed Outlay</span>
              <span className="font-mono text-[#14532D] tabular-nums">
                {formatInr(totalOutlay)}
              </span>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 text-sm font-medium bg-[#14532D] text-white rounded-lg hover:bg-emerald-900 transition-colors"
          >
            Submit Procurement Bid
          </button>
        </div>
      </form>
    </div>
  );
}
