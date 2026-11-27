import { X, Recycle, IndianRupee, ShieldCheck, Loader2, Leaf } from 'lucide-react';
import type { WasteAdviceResult, WasteListing } from '../types/ecolink';
import { formatInr, formatNumberIn } from '../utils/calculations';

interface AdvisorModalProps {
  listing: WasteListing | null;
  loading: boolean;
  error: string | null;
  advice: WasteAdviceResult | null;
  onClose: () => void;
}

export function AdvisorModal({
  listing,
  loading,
  error,
  advice,
  onClose,
}: AdvisorModalProps) {
  if (!listing) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium text-emerald-700">
              Reuse & Valorization Advisor · {listing.category}
            </p>
            <h3 className="text-lg font-semibold text-slate-900 mt-0.5">{listing.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
            aria-label="Close advisor modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {loading && (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
              <Loader2 className="w-7 h-7 animate-spin text-[#14532D]" />
              <p className="text-sm font-medium text-slate-700">
                Evaluating Indian industrial reuse pathways, CPCB norms, and INR market rates...
              </p>
            </div>
          )}

          {!loading && error && (
            <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}

          {!loading && advice && (
            <>
              <p className="text-sm text-slate-700 leading-relaxed">{advice.summary}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <IndianRupee className="w-3.5 h-3.5 text-[#14532D]" />
                    Estimated Market Band (per Metric Ton)
                  </div>
                  <p className="text-xl font-semibold text-slate-900 font-mono tabular-nums">
                    {formatInr(advice.estimatedMarketRateInrPerTon.min)} –{' '}
                    {formatInr(advice.estimatedMarketRateInrPerTon.max)}
                  </p>
                  <p className="text-xs text-slate-600">
                    {advice.estimatedMarketRateInrPerTon.rationale}
                  </p>
                </div>

                <div className="p-4 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                    <Leaf className="w-3.5 h-3.5" />
                    Carbon Diversion Potential
                  </div>
                  <p className="text-xl font-semibold text-[#14532D] font-mono tabular-nums">
                    {formatNumberIn(advice.co2SavingsPerTonKg, 0)} kg CO₂e / Ton
                  </p>
                  <p className="text-xs text-emerald-900/80">
                    Total lot impact:{' '}
                    {formatNumberIn(advice.co2SavingsPerTonKg * listing.tonsEquivalent, 0)} kg CO₂e
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Recycle className="w-4 h-4 text-[#14532D]" />
                  Top Industrial Reuse Pathways
                </h4>
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                  {advice.topReusePathways.map((item, idx) => (
                    <div key={idx} className="p-4 bg-white space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">{item.pathway}</p>
                        <span className="text-xs font-medium text-emerald-700 whitespace-nowrap">
                          {item.valuePotential}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        Target Sector: {item.targetIndustry} · Output: {item.endProduct}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#14532D]" />
                  Handling & CPCB/SPCB Compliance Notes
                </h4>
                <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                  {advice.handlingAndComplianceTips.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium bg-[#14532D] text-white rounded-lg hover:bg-emerald-900 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
