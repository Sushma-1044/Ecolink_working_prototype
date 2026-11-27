import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Factory,
  IndianRupee,
  Leaf,
  Recycle,
  Search,
  Sparkles,
  Truck,
} from 'lucide-react';
import { MATERIAL_CATEGORIES } from '../data/indianClusters';
import type {
  ListingStatus,
  Organization,
  SettlementTransaction,
  UserRole,
  WasteListing,
} from '../types/ecolink';
import { formatInr, formatNumberIn, getListingGrossValueInr } from '../utils/calculations';
import { EcoClusterMap } from './EcoClusterMap';
import { StatusIndicator } from './StatusIndicator';

const HERO_IMG = '/src/assets/images/hero_circular_india_1795781816116.jpg';

const WORKFLOW_STAGES: { status: ListingStatus; caption: string }[] = [
  { status: 'Listed', caption: 'Posted by MSME' },
  { status: 'Matched', caption: 'Plant bid accepted' },
  { status: 'Transport Assigned', caption: 'Fleet dispatched' },
  { status: 'In Transit', caption: 'En route to plant' },
  { status: 'Processed & Settled', caption: 'Ledger & ESG closed' },
];

interface OverviewPortalProps {
  listings: WasteListing[];
  organizations: Organization[];
  transactions: SettlementTransaction[];
  mapsApiKey: string;
  onSwitchRole: (role: UserRole) => void;
  onAnalyzeListing: (listing: WasteListing) => void;
}

export function OverviewPortal({
  listings,
  organizations,
  transactions,
  mapsApiKey,
  onSwitchRole,
  onAnalyzeListing,
}: OverviewPortalProps) {
  const [selectedStage, setSelectedStage] = useState<ListingStatus | 'All'>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const plants = useMemo(
    () => organizations.filter((o) => o.role === 'converter'),
    [organizations]
  );

  const kpis = useMemo(() => {
    const settledTons = transactions.reduce((acc, t) => acc + t.tonsDiverted, 0);
    const inFlowTons = listings
      .filter((l) => l.status !== 'Listed')
      .reduce((acc, l) => acc + l.tonsEquivalent, 0);
    const totalTonsDiverted = Math.max(settledTons, inFlowTons);

    const settledValue = transactions.reduce(
      (acc, t) => acc + t.materialGrossInr + t.freightFeeInr,
      0
    );
    const activeListingsValue = listings
      .filter((l) => l.status !== 'Listed')
      .reduce((acc, l) => acc + getListingGrossValueInr(l), 0);
    const totalResourceValueInr = settledValue + activeListingsValue;

    const activeMatches = listings.filter(
      (l) =>
        l.status === 'Matched' ||
        l.status === 'Transport Assigned' ||
        l.status === 'In Transit'
    ).length;

    const co2SavedKg = transactions.reduce((acc, t) => acc + t.co2SavedKg, 0);

    return {
      totalTonsDiverted,
      totalResourceValueInr,
      activeMatches,
      co2SavedKg,
    };
  }, [listings, transactions]);

  const stageCounts = useMemo(() => {
    const counts: Record<ListingStatus, number> = {
      Listed: 0,
      Matched: 0,
      'Transport Assigned': 0,
      'In Transit': 0,
      'Processed & Settled': 0,
    };
    listings.forEach((l) => {
      counts[l.status] = (counts[l.status] || 0) + 1;
    });
    return counts;
  }, [listings]);

  const filteredListings = useMemo(() => {
    return listings.filter((item) => {
      if (selectedStage !== 'All' && item.status !== selectedStage) return false;
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.locationCluster.toLowerCase().includes(q) ||
          item.city.toLowerCase().includes(q) ||
          item.generatorName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [listings, selectedStage, categoryFilter, searchTerm]);

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 lg:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold text-emerald-700 tracking-wide">
              India B2B Circular-Economy & Reverse-Logistics Network
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight text-balance">
              Turn Industrial Byproducts into Verified Feedstock Across India
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              EcoLink connects MSME factories in Pune MIDC, Peenya, Vatva GIDC, and Tiruppur
              with certified recycling plants and reverse-logistics fleets—settling payouts in INR
              with real-time ESG carbon tracking.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onSwitchRole('generator')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#14532D] text-white text-sm font-medium rounded-lg hover:bg-emerald-900 transition-colors whitespace-nowrap"
            >
              List Factory Waste
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onSwitchRole('converter')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-300 text-slate-800 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Factory className="w-4 h-4 text-[#14532D]" />
              Procure Feedstock
            </button>
            <button
              type="button"
              onClick={() => onSwitchRole('logistics')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-300 text-slate-800 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Truck className="w-4 h-4 text-emerald-700" />
              Dispatch Freight
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[220px] bg-emerald-950">
          {!imgFailed ? (
            <img
              src={HERO_IMG}
              alt="Indian circular industrial eco-park and material recovery hub"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-emerald-100 bg-gradient-to-br from-[#14532D] to-emerald-900">
              <Recycle className="w-10 h-10 mb-2 text-emerald-300" />
              <p className="text-sm font-semibold">EcoLink Circular Resource Hub</p>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent flex items-end p-5">
            <p className="text-xs text-white/90 font-medium">
              Verified Industrial Corridors · Pune · Bengaluru · Ahmedabad · Tiruppur · Thane
            </p>
          </div>
        </div>
      </section>

      {/* Live KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Waste Diverted</span>
            <Recycle className="w-4 h-4 text-[#14532D]" />
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatNumberIn(kpis.totalTonsDiverted, 1)} Tons
          </p>
          <p className="text-xs text-slate-500">Matched & settled industrial lots</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Resource Value Unlocked</span>
            <IndianRupee className="w-4 h-4 text-[#14532D]" />
          </div>
          <p className="text-2xl font-bold text-[#14532D] font-mono tabular-nums">
            {formatInr(kpis.totalResourceValueInr)}
          </p>
          <p className="text-xs text-slate-500">Material + freight circular volume</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Circular Matches</span>
            <Truck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {kpis.activeMatches} Deals
          </p>
          <p className="text-xs text-slate-500">In scheduling or active transit</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>CO₂ Emissions Prevented</span>
            <Leaf className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-700 font-mono tabular-nums">
            {formatNumberIn(kpis.co2SavedKg, 0)} kg
          </p>
          <p className="text-xs text-slate-500">Verified landfill diversion offset</p>
        </div>
      </section>

      {/* Interactive 5-Stage Lifecycle Tracker */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Circular Material Lifecycle Tracker
            </h2>
            <p className="text-xs text-slate-500">
              Select any stage below to filter active industrial waste streams across India.
            </p>
          </div>
          {selectedStage !== 'All' && (
            <button
              type="button"
              onClick={() => setSelectedStage('All')}
              className="text-xs font-medium text-[#14532D] hover:underline"
            >
              Show All Stages ({listings.length})
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {WORKFLOW_STAGES.map((stage, idx) => {
            const active = selectedStage === stage.status;
            const count = stageCounts[stage.status] || 0;
            return (
              <button
                key={stage.status}
                type="button"
                onClick={() =>
                  setSelectedStage((prev) => (prev === stage.status ? 'All' : stage.status))
                }
                className={`text-left p-3.5 rounded-lg border transition-colors ${
                  active
                    ? 'bg-emerald-50 border-[#14532D] text-slate-900'
                    : 'bg-slate-50/70 border-slate-200 hover:bg-white text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-500">0{idx + 1}</span>
                  <span className="text-sm font-mono font-bold text-[#14532D] tabular-nums">
                    {count}
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-900 mt-1">{stage.status}</p>
                <p className="text-xs text-slate-500 mt-0.5">{stage.caption}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Google Maps Cluster Explorer */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              India Industrial Cluster & Plant Map
            </h2>
            <p className="text-xs text-slate-500">
              Click any pin to inspect waste stream specifications or registered plant intake.
            </p>
          </div>
        </div>
        <EcoClusterMap
          apiKey={mapsApiKey}
          listings={filteredListings}
          plants={plants}
          mode="clusters"
          heightClass="h-80"
        />
      </section>

      {/* Filterable Live Marketplace Feed */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Live Industrial Marketplace Feed
            </h2>
            <p className="text-xs text-slate-500">
              Showing {filteredListings.length} of {listings.length} streams
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search cluster, city, or waste..."
                className="pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs w-56 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="All">All Material Categories</option>
              {MATERIAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredListings.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-800">
              No waste streams match the selected stage or category filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedStage('All');
                setCategoryFilter('All');
                setSearchTerm('');
              }}
              className="text-xs font-medium text-[#14532D] hover:underline"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredListings.map((lst) => {
              const gross = getListingGrossValueInr(lst);
              return (
                <div
                  key={lst.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-emerald-800">{lst.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{lst.locationCluster}</span>
                      <span aria-hidden="true">·</span>
                      <span>{lst.generatorName}</span>
                    </div>
                    <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                      {lst.title}
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-1">{lst.purityNotes}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-5 shrink-0">
                    <div className="text-left lg:text-right">
                      <p className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                        {formatNumberIn(lst.quantity, 1)} {lst.unit}
                      </p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        {lst.askingPricePerUnitInr > 0
                          ? `${formatInr(lst.askingPricePerUnitInr)}/unit (${formatInr(gross)})`
                          : 'Free Pickup'}
                      </p>
                    </div>

                    <div className="min-w-[140px]">
                      <StatusIndicator status={lst.status} />
                    </div>

                    <button
                      type="button"
                      onClick={() => onAnalyzeListing(lst)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-lg hover:bg-white hover:border-emerald-600 transition-colors whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#14532D]" />
                      Reuse Potential
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent Settled Ledger */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Settled Circular Transaction Ledger
            </h2>
            <p className="text-xs text-slate-500">
              Automated INR settlement upon plant delivery confirmation (2% EcoLink fee).
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D]">
            <CheckCircle2 className="w-4 h-4" />
            {transactions.length} Settled
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="py-3 px-4 font-medium">Generator → Converter</th>
                <th className="py-3 px-4 font-medium">Logistics Fleet</th>
                <th className="py-3 px-4 font-medium text-right">Volume</th>
                <th className="py-3 px-4 font-medium text-right">Material Gross</th>
                <th className="py-3 px-4 font-medium text-right">Freight Payout</th>
                <th className="py-3 px-4 font-medium text-right">EcoLink Fee (2%)</th>
                <th className="py-3 px-4 font-medium text-right">Generator Net</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-900">{tx.generatorName}</p>
                    <p className="text-slate-500">→ {tx.converterName}</p>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{tx.logisticsName}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                    {formatNumberIn(tx.tonsDiverted, 1)} T
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                    {formatInr(tx.materialGrossInr)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                    {formatInr(tx.freightFeeInr)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                    {formatInr(tx.platformFeeInr)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#14532D]">
                    {formatInr(tx.generatorNetInr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
