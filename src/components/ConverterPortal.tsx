import { useMemo, useState } from 'react';
import {
  Factory,
  Filter,
  IndianRupee,
  MapPin,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { MATERIAL_CATEGORIES } from '../data/indianClusters';
import type { Organization, PlantOffer, WasteListing } from '../types/ecolink';
import {
  calculateCompatibilityScore,
  calculateFreightInr,
  formatInr,
  formatNumberIn,
} from '../utils/calculations';
import { EcoClusterMap } from './EcoClusterMap';
import { StatusIndicator } from './StatusIndicator';

const PLANT_IMG = '/src/assets/images/plant_bioprocessing_1795781816585.jpg';

interface ConverterPortalProps {
  activeOrg: Organization;
  converterOrgs: Organization[];
  listings: WasteListing[];
  offers: PlantOffer[];
  mapsApiKey: string;
  onSelectOrg: (orgId: string) => void;
  onOpenRegisterOrg: () => void;
  onOpenOfferModal: (listing: WasteListing) => void;
  onAnalyzeListing: (listing: WasteListing) => void;
}

export function ConverterPortal({
  activeOrg,
  converterOrgs,
  listings,
  offers,
  mapsApiKey,
  onSelectOrg,
  onOpenRegisterOrg,
  onOpenOfferModal,
  onAnalyzeListing,
}: ConverterPortalProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(2000);
  const [minTons, setMinTons] = useState<number>(0);
  const [maxPriceInr, setMaxPriceInr] = useState<number>(200000);
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [imgFailed, setImgFailed] = useState(false);

  const enrichedListings = useMemo(() => {
    return listings
      .filter((l) => l.status === 'Listed')
      .map((l) => {
        const compat = calculateCompatibilityScore(l, activeOrg);
        const estFreight = calculateFreightInr(compat.distanceKm, l.tonsEquivalent);
        const existingOffer = offers.find(
          (o) => o.listingId === l.id && o.converterOrgId === activeOrg.id
        );
        return {
          listing: l,
          ...compat,
          estFreight,
          existingOffer,
        };
      })
      .filter((row) => {
        if (categoryFilter !== 'All' && row.listing.category !== categoryFilter) return false;
        if (row.distanceKm > maxDistanceKm) return false;
        if (row.listing.tonsEquivalent < minTons) return false;
        if (row.listing.askingPricePerUnitInr > maxPriceInr) return false;
        return true;
      })
      .sort((a, b) => b.score - a.score);
  }, [listings, activeOrg, offers, categoryFilter, maxDistanceKm, minTons, maxPriceInr]);

  const mySubmittedOffers = useMemo(
    () => offers.filter((o) => o.converterOrgId === activeOrg.id),
    [offers, activeOrg.id]
  );

  return (
    <div className="space-y-6">
      {/* Plant Profile Banner */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-emerald-700">
              Resource Converter Portal · Processing & Recycling Plant
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={activeOrg.id}
                onChange={(e) => onSelectOrg(e.target.value)}
                className="text-lg font-bold text-slate-900 bg-transparent border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {converterOrgs.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.cluster})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onOpenRegisterOrg}
                className="text-xs font-medium text-[#14532D] hover:underline whitespace-nowrap"
              >
                + Register New Plant
              </button>
            </div>
            <p className="text-xs text-slate-600">
              {activeOrg.cluster} · {activeOrg.city}, {activeOrg.state} · Accepted Feedstocks:{' '}
              <span className="font-medium text-slate-800">
                {activeOrg.acceptedMaterials.join(', ')}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg px-4 py-2.5 flex items-center gap-3">
              <Wallet className="w-4 h-4 text-[#14532D]" />
              <div>
                <p className="text-xs text-slate-600">Procurement Balance</p>
                <p className="text-base font-bold font-mono text-[#14532D] tabular-nums">
                  {formatInr(activeOrg.walletBalanceInr)}
                </p>
              </div>
            </div>
            <div className="text-xs text-slate-600">
              <span className="font-semibold text-slate-900 font-mono tabular-nums">
                {mySubmittedOffers.length}
              </span>{' '}
              submitted bids ·{' '}
              <span className="font-semibold text-emerald-700 font-mono tabular-nums">
                {mySubmittedOffers.filter((o) => o.status === 'Accepted').length}
              </span>{' '}
              won deals
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 min-h-[160px] bg-slate-900 relative">
          {!imgFailed ? (
            <img
              src={PLANT_IMG}
              alt="Indian industrial recycling and bio-fertilizer processing facility"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-emerald-100 bg-[#14532D]">
              <Factory className="w-8 h-8 mb-1 text-emerald-300" />
              <span className="text-xs font-medium">{activeOrg.name}</span>
            </div>
          )}
        </div>
      </section>

      {/* Filters Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Filter className="w-4 h-4 text-[#14532D]" />
            <span>Discover Industrial Waste Streams</span>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                viewMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Feedstock Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                viewMode === 'map'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Cluster Map
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-600">Material Category</label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="All">All Categories</option>
              {MATERIAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-600 font-mono tabular-nums">
              Max Distance: {maxDistanceKm} km
            </label>
            <input
              type="range"
              min={50}
              max={2000}
              step={50}
              value={maxDistanceKm}
              onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
              className="w-full accent-[#14532D]"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-600">Min Volume (Tons)</label>
            <input
              type="number"
              min={0}
              step={1}
              value={minTons}
              onChange={(e) => setMinTons(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-600">
              Max Asking Price (₹/unit)
            </label>
            <input
              type="number"
              min={0}
              step={500}
              value={maxPriceInr}
              onChange={(e) => setMaxPriceInr(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        </div>
      </section>

      {viewMode === 'map' ? (
        <EcoClusterMap
          apiKey={mapsApiKey}
          listings={enrichedListings.map((r) => r.listing)}
          plants={[activeOrg]}
          mode="clusters"
          heightClass="h-96"
        />
      ) : enrichedListings.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-800">
            No open waste listings match your current plant procurement filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('All');
              setMaxDistanceKm(2000);
              setMinTons(0);
              setMaxPriceInr(200000);
            }}
            className="text-xs font-medium text-[#14532D] hover:underline"
          >
            Reset Discovery Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {enrichedListings.map(({ listing, score, distanceKm, materialMatched, estFreight, existingOffer }) => (
            <article
              key={listing.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-emerald-800">{listing.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        {listing.locationCluster} ({distanceKm} km)
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">{listing.title}</h3>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-mono font-bold tabular-nums ${
                        score >= 80 ? 'text-[#14532D]' : 'text-amber-700'
                      }`}
                    >
                      {score}% Match
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {materialMatched ? 'Accepted Feedstock' : 'Secondary Material'}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-600">{listing.purityNotes}</p>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                  <div>
                    <p className="text-slate-500">Lot Volume</p>
                    <p className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatNumberIn(listing.quantity, 1)} {listing.unit}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Asking Rate</p>
                    <p className="font-mono font-semibold text-slate-900 tabular-nums">
                      {listing.askingPricePerUnitInr > 0
                        ? `${formatInr(listing.askingPricePerUnitInr)}/${listing.unit.split(' ')[0]}`
                        : 'Free Pickup'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Est. Freight</p>
                    <p className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatInr(estFreight)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => onAnalyzeListing(listing)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-[#14532D]"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#14532D]" />
                  AI Valuation
                </button>

                {existingOffer ? (
                  <StatusIndicator status={existingOffer.status} />
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenOfferModal(listing)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#14532D] text-white text-xs font-medium rounded-lg hover:bg-emerald-900 transition-colors"
                  >
                    <IndianRupee className="w-3.5 h-3.5" />
                    Make Offer / Procure
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
