import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  MapPin,
  Navigation,
  Truck,
  Wallet,
} from 'lucide-react';
import type {
  Organization,
  PlantOffer,
  SettlementTransaction,
  TransportJob,
  WasteListing,
} from '../types/ecolink';
import {
  calculateSettlementBreakdown,
  formatInr,
  formatNumberIn,
} from '../utils/calculations';
import { EcoClusterMap } from './EcoClusterMap';
import { StatusIndicator } from './StatusIndicator';
import type { CalendarPendingAction } from './CalendarConfirmModal';

const LOGISTICS_IMG = '/src/assets/images/logistics_ecohaul_1795781816491.jpg';

interface LogisticsPortalProps {
  activeOrg: Organization;
  logisticsOrgs: Organization[];
  shipments: TransportJob[];
  listings: WasteListing[];
  offers: PlantOffer[];
  transactions: SettlementTransaction[];
  mapsApiKey: string;
  calendarConnected: boolean;
  onSelectOrg: (orgId: string) => void;
  onOpenRegisterOrg: () => void;
  onAcceptJob: (shipment: TransportJob, vehicleDetails: string) => void;
  onAdvanceTransit: (shipment: TransportJob) => void;
  onMarkDelivered: (shipment: TransportJob) => void;
  onRequestCalendarEvent: (action: CalendarPendingAction) => void;
}

export function LogisticsPortal({
  activeOrg,
  logisticsOrgs,
  shipments,
  listings,
  offers,
  transactions,
  mapsApiKey,
  calendarConnected,
  onSelectOrg,
  onOpenRegisterOrg,
  onAcceptJob,
  onAdvanceTransit,
  onMarkDelivered,
  onRequestCalendarEvent,
}: LogisticsPortalProps) {
  const [selectedVehicleByJob, setSelectedVehicleByJob] = useState<Record<string, string>>({});
  const [selectedRouteShipmentId, setSelectedRouteShipmentId] = useState<string | null>(
    shipments.find((s) => s.status !== 'Delivered to Plant')?.id || shipments[0]?.id || null
  );
  const [imgFailed, setImgFailed] = useState(false);

  const availableJobs = useMemo(
    () => shipments.filter((s) => s.status === 'Awaiting Transport'),
    [shipments]
  );

  const activeFleetJobs = useMemo(
    () =>
      shipments.filter(
        (s) =>
          s.status !== 'Awaiting Transport' &&
          (!s.logisticsOrgId || s.logisticsOrgId === activeOrg.id)
      ),
    [shipments, activeOrg.id]
  );

  const selectedRouteShipment = useMemo(
    () => shipments.find((s) => s.id === selectedRouteShipmentId) || shipments[0] || null,
    [shipments, selectedRouteShipmentId]
  );

  const defaultVehicle = activeOrg.fleetVehicles[0] || 'Eicher Pro 14ft (4.5T)';

  return (
    <div className="space-y-6">
      {/* Fleet Header */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-emerald-700">
              Logistics & Reverse-Haul Portal · Fleet Operations
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={activeOrg.id}
                onChange={(e) => onSelectOrg(e.target.value)}
                className="text-lg font-bold text-slate-900 bg-transparent border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {logisticsOrgs.map((org) => (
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
                + Register New Fleet
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Hub: {activeOrg.cluster}, {activeOrg.city} · Active Fleet:{' '}
              <span className="font-medium text-slate-800">
                {activeOrg.fleetVehicles.join(' · ') || 'Standard Commercial Carrier'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg px-4 py-2.5 flex items-center gap-3">
              <Wallet className="w-4 h-4 text-[#14532D]" />
              <div>
                <p className="text-xs text-slate-600">Freight Earnings Wallet</p>
                <p className="text-base font-bold font-mono text-[#14532D] tabular-nums">
                  {formatInr(activeOrg.walletBalanceInr)}
                </p>
              </div>
            </div>
            <div className="text-xs text-slate-600">
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {availableJobs.length}
              </span>{' '}
              open freight loads ·{' '}
              <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                {activeFleetJobs.filter((j) => j.status !== 'Delivered to Plant').length}
              </span>{' '}
              active dispatches
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 min-h-[160px] bg-slate-900 relative">
          {!imgFailed ? (
            <img
              src={LOGISTICS_IMG}
              alt="Indian commercial truck loading circular scrap pallets"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-emerald-100 bg-[#14532D]">
              <Truck className="w-8 h-8 mb-1 text-emerald-300" />
              <span className="text-xs font-medium">{activeOrg.name}</span>
            </div>
          )}
        </div>
      </section>

      {/* Google Maps Active Route Explorer */}
      {selectedRouteShipment && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Navigation className="w-4 h-4 text-[#14532D]" />
                Reverse-Logistics Corridor Map
              </h2>
              <p className="text-xs text-slate-500">
                {selectedRouteShipment.pickupLocation} → {selectedRouteShipment.dropoffFacility}
              </p>
            </div>
            <select
              value={selectedRouteShipment.id}
              onChange={(e) => setSelectedRouteShipmentId(e.target.value)}
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {shipments.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.cargoType} ({s.status})
                </option>
              ))}
            </select>
          </div>
          <EcoClusterMap
            apiKey={mapsApiKey}
            listings={listings}
            plants={[]}
            selectedShipment={selectedRouteShipment}
            mode="route"
            heightClass="h-72"
          />
        </section>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Available Freight Jobs Board */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Available Freight Jobs ({availableJobs.length})
            </h2>
            <p className="text-xs text-slate-500">
              Matched factory-to-plant deals awaiting carrier assignment.
            </p>
          </div>

          {availableJobs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              All matched waste deals currently have assigned transport. Accept an offer in the
              Generator portal to create a new freight job.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {availableJobs.map((job) => {
                const chosenVehicle = selectedVehicleByJob[job.id] || defaultVehicle;
                return (
                  <div key={job.id} className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{job.cargoType}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {job.generatorName} → {job.converterName}
                        </p>
                      </div>
                      <p className="text-sm font-mono font-bold text-[#14532D] tabular-nums shrink-0">
                        {formatInr(job.suggestedFreightInr)}
                      </p>
                    </div>

                    <div className="text-xs text-slate-600 space-y-1">
                      <p className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span>Pickup: {job.pickupLocation}</span>
                      </p>
                      <p className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#14532D] shrink-0" />
                        <span>Drop-off: {job.dropoffFacility}</span>
                      </p>
                      <p className="font-mono text-slate-500 tabular-nums">
                        Weight: {formatNumberIn(job.weightTons, 1)} T · Distance: {job.distanceKm} km
                      </p>
                    </div>

                    <div className="space-y-2 pt-1">
                      <label className="block text-xs font-medium text-slate-700">
                        Assign Vehicle & Registration
                      </label>
                      <input
                        type="text"
                        value={chosenVehicle}
                        onChange={(e) =>
                          setSelectedVehicleByJob((prev) => ({
                            ...prev,
                            [job.id]: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedRouteShipmentId(job.id)}
                        className="text-xs font-medium text-slate-600 hover:text-[#14532D]"
                      >
                        Preview Route
                      </button>
                      <button
                        type="button"
                        onClick={() => onAcceptJob(job, chosenVehicle)}
                        className="px-4 py-2 bg-[#14532D] text-white text-xs font-medium rounded-lg hover:bg-emerald-900 transition-colors"
                      >
                        Accept Freight Job
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Active Fleet Shipments & Settlement */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Assigned & Active Shipments ({activeFleetJobs.length})
            </h2>
            <p className="text-xs text-slate-500">
              Advance delivery milestones. Marking Delivered to Plant settles the INR ledger.
            </p>
          </div>

          <div className="divide-y divide-slate-200">
            {activeFleetJobs.map((job) => {
              const linkedListing = listings.find((l) => l.id === job.listingId);
              const linkedOffer = offers.find((o) => o.id === job.offerId);
              const settledTx = transactions.find((t) => t.shipmentId === job.id);
              const breakdown = calculateSettlementBreakdown(
                linkedOffer?.totalMaterialCostInr ?? 0,
                job.suggestedFreightInr,
                linkedListing?.category ?? 'Organic/Food Sludge',
                job.weightTons
              );

              return (
                <div key={job.id} className="p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusIndicator status={job.status} />
                        <span className="text-xs text-slate-400">·</span>
                        <span className="text-xs font-mono text-slate-600">
                          {job.vehicleDetails || 'Assigned Carrier'}
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                        {job.cargoType}
                      </h3>
                      <p className="text-xs text-slate-600">
                        {job.pickupLocation} → {job.dropoffFacility} ({job.distanceKm} km)
                      </p>
                    </div>

                    <div className="text-left sm:text-right shrink-0">
                      <p className="text-xs text-slate-500">Freight Payout</p>
                      <p className="text-base font-mono font-bold text-[#14532D] tabular-nums">
                        {formatInr(job.suggestedFreightInr)}
                      </p>
                    </div>
                  </div>

                  {/* Settlement Financial Breakdown */}
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <p className="text-slate-500">Material Gross</p>
                      <p className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatInr(breakdown.materialGrossInr)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Freight Fee</p>
                      <p className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatInr(breakdown.freightFeeInr)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">EcoLink Fee (2%)</p>
                      <p className="font-mono font-semibold text-slate-700 tabular-nums">
                        {formatInr(breakdown.platformFeeInr)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Generator Net</p>
                      <p className="font-mono font-semibold text-[#14532D] tabular-nums">
                        {formatInr(breakdown.generatorNetInr)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedRouteShipmentId(job.id)}
                        className="text-xs font-medium text-[#14532D] hover:underline"
                      >
                        Show Route on Map
                      </button>

                      {job.status !== 'Delivered to Plant' && (
                        <button
                          type="button"
                          onClick={() => {
                            const start = new Date(Date.now() + 24 * 3600 * 1000);
                            start.setHours(11, 0, 0, 0);
                            const end = new Date(start.getTime() + 2 * 3600 * 1000);
                            onRequestCalendarEvent({
                              type: 'create',
                              shipmentId: job.id,
                              summary: `EcoLink Dispatch: ${job.cargoType}`,
                              location: job.pickupLocation,
                              description: `Drop-off: ${job.dropoffFacility}\nVehicle: ${job.vehicleDetails || 'TBD'}\nFreight: ${formatInr(job.suggestedFreightInr)}`,
                              startIso: start.toISOString(),
                              endIso: end.toISOString(),
                            });
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-[#14532D]"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          {calendarConnected
                            ? 'Add Dispatch to Google Calendar'
                            : 'Sync to Google Calendar'}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {job.status === 'Pickup Scheduled' && (
                        <button
                          type="button"
                          onClick={() => onAdvanceTransit(job)}
                          className="px-4 py-2 bg-emerald-700 text-white text-xs font-medium rounded-lg hover:bg-emerald-800 transition-colors"
                        >
                          Start Transit
                        </button>
                      )}

                      {job.status === 'In Transit' && (
                        <button
                          type="button"
                          onClick={() => onMarkDelivered(job)}
                          className="px-4 py-2 bg-[#14532D] text-white text-xs font-medium rounded-lg hover:bg-emerald-900 transition-colors"
                        >
                          Mark Delivered & Settle ₹
                        </button>
                      )}

                      {job.status === 'Delivered to Plant' && settledTx && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D]">
                          <CheckCircle2 className="w-4 h-4" />
                          Settled · {formatNumberIn(settledTx.co2SavedKg, 0)} kg CO₂e saved
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
