import { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  IndianRupee,
  Plus,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  INDIAN_CLUSTERS,
  MATERIAL_CATEGORIES,
  QUANTITY_UNITS,
} from '../data/indianClusters';
import type {
  MaterialCategory,
  Organization,
  PlantOffer,
  QuantityUnit,
  TransportJob,
  WasteListing,
} from '../types/ecolink';
import {
  convertToTons,
  ECOLINK_PLATFORM_FEE_RATE,
  formatInr,
  formatNumberIn,
  getListingGrossValueInr,
} from '../utils/calculations';
import { StatusIndicator } from './StatusIndicator';
import type { CalendarPendingAction } from './CalendarConfirmModal';

interface GeneratorPortalProps {
  activeOrg: Organization;
  generatorOrgs: Organization[];
  listings: WasteListing[];
  offers: PlantOffer[];
  shipments: TransportJob[];
  calendarConnected: boolean;
  onSelectOrg: (orgId: string) => void;
  onOpenRegisterOrg: () => void;
  onCreateListing: (payload: {
    category: MaterialCategory;
    title: string;
    quantity: number;
    unit: QuantityUnit;
    askingPricePerUnitInr: number;
    clusterIndex: number;
    purityNotes: string;
    pickupWindow: string;
  }) => void;
  onAcceptOffer: (offer: PlantOffer) => void;
  onAnalyzeListing: (listing: WasteListing) => void;
  onRequestCalendarEvent: (action: CalendarPendingAction) => void;
}

export function GeneratorPortal({
  activeOrg,
  generatorOrgs,
  listings,
  offers,
  shipments,
  calendarConnected,
  onSelectOrg,
  onOpenRegisterOrg,
  onCreateListing,
  onAcceptOffer,
  onAnalyzeListing,
  onRequestCalendarEvent,
}: GeneratorPortalProps) {
  const defaultClusterIdx = Math.max(
    0,
    INDIAN_CLUSTERS.findIndex((c) => c.cluster === activeOrg.cluster)
  );

  const [category, setCategory] = useState<MaterialCategory>('Organic/Food Sludge');
  const [title, setTitle] = useState('');
  const [quantity, setQuantity] = useState('10');
  const [unit, setUnit] = useState<QuantityUnit>('Metric Tons');
  const [askingPrice, setAskingPrice] = useState('1900');
  const [clusterIndex, setClusterIndex] = useState(defaultClusterIdx);
  const [purityNotes, setPurityNotes] = useState('');
  const [pickupWindow, setPickupWindow] = useState('Mon–Sat · 09:00 AM – 04:00 PM IST');

  const myListings = useMemo(
    () => listings.filter((l) => l.generatorOrgId === activeOrg.id),
    [listings, activeOrg.id]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numQty = Number(quantity);
    const numPrice = Number(askingPrice);
    if (!title.trim() || !Number.isFinite(numQty) || numQty <= 0) return;

    onCreateListing({
      category,
      title: title.trim(),
      quantity: numQty,
      unit,
      askingPricePerUnitInr: Number.isFinite(numPrice) && numPrice >= 0 ? numPrice : 0,
      clusterIndex,
      purityNotes: purityNotes.trim() || 'Sorted industrial batch ready for pickup.',
      pickupWindow: pickupWindow.trim() || 'Standard weekday dispatch window',
    });

    setTitle('');
    setPurityNotes('');
  };

  const tonsPreview = convertToTons(Number(quantity) || 0, unit);

  return (
    <div className="space-y-8">
      {/* Portal Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-emerald-700">
            Waste Generator Portal · MSME Factory View
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={activeOrg.id}
              onChange={(e) => onSelectOrg(e.target.value)}
              className="text-lg font-bold text-slate-900 bg-transparent border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {generatorOrgs.map((org) => (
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
              + Register New MSME
            </button>
          </div>
          <p className="text-xs text-slate-500">
            {activeOrg.cluster} · {activeOrg.city}, {activeOrg.state}
          </p>
        </div>

        <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg px-4 py-3 flex items-center gap-3 shrink-0">
          <Wallet className="w-5 h-5 text-[#14532D]" />
          <div>
            <p className="text-xs text-slate-600">Settled INR Wallet</p>
            <p className="text-lg font-bold font-mono text-[#14532D] tabular-nums">
              {formatInr(activeOrg.walletBalanceInr)}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* List New Waste Form */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-base font-semibold text-slate-900">List New Waste Stream</h2>
            <p className="text-xs text-slate-500">
              Publish industrial byproducts directly to verified Indian converters.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Material Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MaterialCategory)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {MATERIAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Waste Stream Title</label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Press-Mud Organic Pulp Residue"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Quantity</label>
              <input
                type="number"
                required
                min={0.1}
                step="0.1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Unit</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as QuantityUnit)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {QUANTITY_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="text-xs text-slate-500 font-mono tabular-nums">
            Standardized Mass: {formatNumberIn(tonsPreview, 2)} Metric Tons
          </p>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Asking Price (₹ per {unit} · Enter 0 for free pickup)
            </label>
            <div className="relative">
              <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                required
                min={0}
                step={10}
                value={askingPrice}
                onChange={(e) => setAskingPrice(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Location / Industrial Cluster
            </label>
            <select
              value={clusterIndex}
              onChange={(e) => setClusterIndex(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {INDIAN_CLUSTERS.map((c, idx) => (
                <option key={c.cluster} value={idx}>
                  {c.cluster} ({c.city})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Purity & Condition Notes
            </label>
            <textarea
              rows={2}
              maxLength={400}
              value={purityNotes}
              onChange={(e) => setPurityNotes(e.target.value)}
              placeholder="Moisture %, packaging (HDPE bags/drums), contamination notes..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Pickup Availability Window
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={pickupWindow}
              onChange={(e) => setPickupWindow(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#14532D] text-white text-sm font-medium rounded-lg hover:bg-emerald-900 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Publish Waste Listing
          </button>
        </form>

        {/* My Waste Listings & Match Inbox */}
        <div className="xl:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                My Waste Listings & Match Inbox ({myListings.length})
              </h2>
              <p className="text-xs text-slate-500">
                Review bids from processing plants, run AI reuse checks, or schedule pickups.
              </p>
            </div>
          </div>

          {myListings.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-800">
                No waste streams posted yet for {activeOrg.name}.
              </p>
              <p className="text-xs text-slate-500">
                Use the form on the left to list your first industrial byproduct lot.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {myListings.map((lst) => {
                const listingOffers = offers.filter((o) => o.listingId === lst.id);
                const linkedShipment = shipments.find((s) => s.listingId === lst.id);
                const gross = getListingGrossValueInr(lst);

                return (
                  <div
                    key={lst.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-medium text-emerald-800">{lst.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{lst.locationCluster}</span>
                          <span aria-hidden="true">·</span>
                          <span>{lst.pickupWindow}</span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900">{lst.title}</h3>
                        <p className="text-xs text-slate-600">{lst.purityNotes}</p>
                      </div>

                      <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
                        <StatusIndicator status={lst.status} />
                        <p className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
                          {formatNumberIn(lst.quantity, 1)} {lst.unit} ·{' '}
                          {lst.askingPricePerUnitInr > 0
                            ? `${formatInr(gross)} est.`
                            : 'Free Pickup'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onAnalyzeListing(lst)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-50 border border-emerald-200 text-[#14532D] rounded-lg hover:bg-emerald-100 transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Analyze Reuse Potential
                      </button>

                      {linkedShipment && (
                        <button
                          type="button"
                          onClick={() => {
                            const start = new Date(Date.now() + 24 * 3600 * 1000);
                            start.setHours(10, 0, 0, 0);
                            const end = new Date(start.getTime() + 2 * 3600 * 1000);
                            onRequestCalendarEvent({
                              type: 'create',
                              shipmentId: linkedShipment.id,
                              summary: `EcoLink Pickup: ${lst.title}`,
                              location: `${lst.locationCluster}, ${lst.city}`,
                              description: `Converter: ${linkedShipment.converterName}\nWeight: ${linkedShipment.weightTons}T\nFreight: ${formatInr(linkedShipment.suggestedFreightInr)}`,
                              startIso: start.toISOString(),
                              endIso: end.toISOString(),
                            });
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
                        >
                          <Calendar className="w-3.5 h-3.5 text-[#14532D]" />
                          {calendarConnected
                            ? linkedShipment.calendarEventId
                              ? 'Add Another Calendar Slot'
                              : 'Schedule Pickup in Google Calendar'
                            : 'Connect & Schedule Calendar Pickup'}
                        </button>
                      )}
                    </div>

                    {/* Incoming Offers Inbox */}
                    {listingOffers.length > 0 && (
                      <div className="pt-3 border-t border-slate-200 space-y-2.5">
                        <p className="text-xs font-semibold text-slate-700">
                          Incoming Converter Offers ({listingOffers.length})
                        </p>
                        <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                          {listingOffers.map((offer) => {
                            const fee = Math.round(
                              offer.totalMaterialCostInr * ECOLINK_PLATFORM_FEE_RATE
                            );
                            const netGeneratorPayout = Math.max(
                              0,
                              offer.totalMaterialCostInr - fee
                            );
                            return (
                              <div
                                key={offer.id}
                                className="p-3.5 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                              >
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <p className="text-sm font-semibold text-slate-900">
                                      {offer.converterName}
                                    </p>
                                    <StatusIndicator status={offer.status} />
                                  </div>
                                  <p className="text-xs text-slate-600">
                                    {offer.converterCluster} ({offer.distanceKm} km) · Output:{' '}
                                    <span className="font-medium text-slate-800">
                                      {offer.endProduct}
                                    </span>
                                  </p>
                                  <p className="text-xs font-mono text-slate-700 tabular-nums">
                                    Bid: {formatInr(offer.offerPricePerTonInr)}/T · Gross{' '}
                                    {formatInr(offer.totalMaterialCostInr)} · Net Payout{' '}
                                    <span className="font-semibold text-[#14532D]">
                                      {formatInr(netGeneratorPayout)}
                                    </span>{' '}
                                    (after 2% fee)
                                  </p>
                                </div>

                                {offer.status === 'Pending' && lst.status === 'Listed' && (
                                  <button
                                    type="button"
                                    onClick={() => onAcceptOffer(offer)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#14532D] text-white text-xs font-medium rounded-lg hover:bg-emerald-900 transition-colors shrink-0 whitespace-nowrap"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    Accept Offer
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
