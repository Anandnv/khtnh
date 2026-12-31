import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { listAuditLogs } from '../services/clinicService';
import { type AuditLog, formatDateTime, roleLabel, type StaffMember } from '../types/clinic';

interface AuditHistoryViewProps {
  staff: StaffMember;
}

export function AuditHistoryView({ staff }: AuditHistoryViewProps) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [uhidFilter, setUhidFilter] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listAuditLogs({
        role: staff.role,
        patientUhid: uhidFilter.trim() || undefined,
        max: 100,
      });
      setLogs(data);
    } finally {
      setLoading(false);
    }
  }, [staff.role, uhidFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="bg-white border border-slate-200 rounded-lg overflow-hidden no-print">
      <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Clinic Audit History
          </h2>
          <p className="text-xs text-slate-500">
            {staff.role === 'pharmacy' || staff.role === 'pharmacy_incharge'
              ? 'Showing patient, prescription, and medicine catalog events. Clinical note audit events are restricted to doctors.'
              : staff.role === 'reception'
                ? 'Showing patient registration audit events. Clinical notes and prescriptions are restricted.'
                : 'Immutable record of all patient, clinical note, prescription, medicine catalog, and staff access changes.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={uhidFilter}
              onChange={(e) => setUhidFilter(e.target.value.toUpperCase())}
              placeholder="Filter by UHID..."
              className="pl-8 pr-3 py-1.5 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-6 text-xs text-slate-500">Loading audit trail...</div>
      ) : logs.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-600">
          No audit events recorded yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-4 font-semibold">Timestamp</th>
                <th className="py-2.5 px-4 font-semibold">Actor &amp; Role</th>
                <th className="py-2.5 px-4 font-semibold">Entity</th>
                <th className="py-2.5 px-4 font-semibold">Patient UHID</th>
                <th className="py-2.5 px-4 font-semibold">Action &amp; Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50 align-top">
                  <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                    {formatDateTime(log.timestamp)}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">{log.actorName}</div>
                    <div className="text-slate-500">
                      {log.actorRole === 'admin'
                        ? 'Administrator'
                        : roleLabel(log.actorRole)}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-700">
                    {log.entityType.replace('_', ' ')}
                  </td>
                  <td className="py-3 px-4 font-mono font-semibold text-teal-800">
                    {log.patientUhid || '—'}
                  </td>
                  <td className="py-3 px-4 space-y-1">
                    <div className="font-medium text-slate-900">{log.summary}</div>
                    {log.changes.length > 0 && (
                      <div className="text-slate-500">{log.changes.join(' · ')}</div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
