import {
  CheckCircle2,
  Clock,
  PackageCheck,
  Truck,
  ArrowRightLeft,
  XCircle,
} from 'lucide-react';
import type { ListingStatus, OfferStatus, ShipmentStatus } from '../types/ecolink';

type AnyStatus = ListingStatus | OfferStatus | ShipmentStatus;

export function StatusIndicator({ status }: { status: AnyStatus }) {
  const config: Record<
    AnyStatus,
    { textClass: string; icon: React.ReactNode }
  > = {
    Listed: {
      textClass: 'text-slate-700',
      icon: <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />,
    },
    Matched: {
      textClass: 'text-amber-800',
      icon: <ArrowRightLeft className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
    },
    'Transport Assigned': {
      textClass: 'text-sky-800',
      icon: <Truck className="w-3.5 h-3.5 text-sky-600 shrink-0" />,
    },
    'Awaiting Transport': {
      textClass: 'text-amber-800',
      icon: <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
    },
    'Pickup Scheduled': {
      textClass: 'text-sky-800',
      icon: <PackageCheck className="w-3.5 h-3.5 text-sky-600 shrink-0" />,
    },
    'In Transit': {
      textClass: 'text-emerald-800',
      icon: <Truck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
    },
    'Delivered to Plant': {
      textClass: 'text-[#14532D]',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#14532D] shrink-0" />,
    },
    'Processed & Settled': {
      textClass: 'text-[#14532D]',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#14532D] shrink-0" />,
    },
    Pending: {
      textClass: 'text-amber-800',
      icon: <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
    },
    Accepted: {
      textClass: 'text-[#14532D]',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#14532D] shrink-0" />,
    },
    Declined: {
      textClass: 'text-slate-500',
      icon: <XCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" />,
    },
  };

  const item = config[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${item.textClass}`}>
      {item.icon}
      <span>{status}</span>
    </span>
  );
}
