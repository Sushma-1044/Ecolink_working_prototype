import { useState } from 'react';
import { X } from 'lucide-react';
import { INDIAN_CLUSTERS, MATERIAL_CATEGORIES } from '../data/indianClusters';
import type { MaterialCategory, OrgRole } from '../types/ecolink';

interface RegisterOrgModalProps {
  open: boolean;
  defaultRole?: OrgRole;
  onClose: () => void;
  onRegister: (payload: {
    name: string;
    role: OrgRole;
    clusterIndex: number;
    acceptedMaterials: MaterialCategory[];
    fleetVehicles: string[];
  }) => void;
}

export function RegisterOrgModal({
  open,
  defaultRole = 'generator',
  onClose,
  onRegister,
}: RegisterOrgModalProps) {
  const [name, setName] = useState('');
  const [role, setRole] = useState<OrgRole>(defaultRole);
  const [clusterIndex, setClusterIndex] = useState(0);
  const [acceptedMaterials, setAcceptedMaterials] = useState<MaterialCategory[]>([
    'Organic/Food Sludge',
    'HDPE/PP Plastic Offcuts',
  ]);
  const [vehicleText, setVehicleText] = useState('Eicher Pro 2049 (14ft · 4.5T)');

  if (!open) return null;

  const toggleMaterial = (cat: MaterialCategory) => {
    setAcceptedMaterials((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onRegister({
      name: name.trim(),
      role,
      clusterIndex,
      acceptedMaterials: role === 'logistics' ? [] : acceptedMaterials,
      fleetVehicles:
        role === 'logistics'
          ? vehicleText
              .split(',')
              .map((v) => v.trim())
              .filter(Boolean)
          : [],
    });
    setName('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-xl"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium text-emerald-700">Onboarding</p>
            <h3 className="text-lg font-semibold text-slate-900">
              Register Industrial Organization
            </h3>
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
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">
              Organization Legal Name
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={140}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Sahyadri Polymers Pvt. Ltd."
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Portal Role</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'generator', label: 'Generator' },
                  { id: 'converter', label: 'Converter' },
                  { id: 'logistics', label: 'Logistics' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRole(opt.id)}
                  className={`py-2 px-3 rounded-lg text-xs font-medium border transition-colors ${
                    role === opt.id
                      ? 'bg-[#14532D] text-white border-[#14532D]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">
              Indian Industrial Cluster
            </label>
            <select
              value={clusterIndex}
              onChange={(e) => setClusterIndex(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {INDIAN_CLUSTERS.map((c, idx) => (
                <option key={c.cluster} value={idx}>
                  {c.cluster} — {c.city}, {c.state}
                </option>
              ))}
            </select>
          </div>

          {role !== 'logistics' ? (
            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-700">
                {role === 'converter' ? 'Accepted Feedstock Materials' : 'Primary Waste Streams'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {MATERIAL_CATEGORIES.map((cat) => {
                  const checked = acceptedMaterials.includes(cat);
                  return (
                    <label
                      key={cat}
                      className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs cursor-pointer ${
                        checked
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-medium'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMaterial(cat)}
                        className="accent-[#14532D]"
                      />
                      <span>{cat}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">
                Fleet Vehicles (comma-separated)
              </label>
              <input
                type="text"
                value={vehicleText}
                onChange={(e) => setVehicleText(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-3">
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
            Register & Switch
          </button>
        </div>
      </form>
    </div>
  );
}
