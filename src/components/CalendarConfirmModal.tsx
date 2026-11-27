import { Calendar, X, Trash2 } from 'lucide-react';

export interface CalendarPendingAction {
  type: 'create' | 'delete';
  shipmentId?: string;
  eventId?: string;
  summary: string;
  location: string;
  description: string;
  startIso: string;
  endIso: string;
}

interface CalendarConfirmModalProps {
  pending: CalendarPendingAction | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (action: CalendarPendingAction) => void;
}

export function CalendarConfirmModal({
  pending,
  busy,
  onCancel,
  onConfirm,
}: CalendarConfirmModalProps) {
  if (!pending) return null;

  const isDelete = pending.type === 'delete';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2 text-slate-900">
            {isDelete ? (
              <Trash2 className="w-5 h-5 text-red-600" />
            ) : (
              <Calendar className="w-5 h-5 text-[#14532D]" />
            )}
            <h3 className="text-base font-semibold">
              {isDelete
                ? 'Remove Google Calendar Event?'
                : 'Schedule Pickup on Google Calendar?'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-3 text-sm text-slate-700">
          <p>
            {isDelete
              ? 'This will delete the following pickup event from your primary Google Calendar:'
              : 'EcoLink will add the following logistics pickup window to your primary Google Calendar:'}
          </p>
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1 text-xs">
            <p className="font-semibold text-slate-900 text-sm">{pending.summary}</p>
            {pending.location && <p className="text-slate-600">Location: {pending.location}</p>}
            {pending.startIso && (
              <p className="text-slate-600 font-mono">
                Window: {new Date(pending.startIso).toLocaleString('en-IN')} IST
              </p>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onConfirm(pending)}
            className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors ${
              isDelete
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#14532D] hover:bg-emerald-900'
            }`}
          >
            {busy ? 'Syncing...' : isDelete ? 'Confirm Delete' : 'Confirm & Add Event'}
          </button>
        </div>
      </div>
    </div>
  );
}
