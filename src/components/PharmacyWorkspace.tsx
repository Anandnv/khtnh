import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Printer,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  listAuditLogs,
  listPrescriptionsQueue,
  markPrescriptionDispensed,
  markPrescriptionPrinted,
} from '../services/clinicService';
import {
  type AuditLog,
  formatDateTime,
  type Prescription,
  type PrescriptionStatus,
  prescriptionStatusLabel,
  type StaffMember,
} from '../types/clinic';
import { PrintablePrescription } from './PrintablePrescription';

interface PharmacyWorkspaceProps {
  staff: StaffMember;
  refreshSignal: number;
}

export function PharmacyWorkspace({ staff, refreshSignal }: PharmacyWorkspaceProps) {
  const [statusFilter, setStatusFilter] = useState<PrescriptionStatus | 'all'>('waiting_print');
  const [uhidFilter, setUhidFilter] = useState('');
  const [queue, setQueue] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedRx, setSelectedRx] = useState<Prescription | null>(null);
  const [rxAudit, setRxAudit] = useState<AuditLog[]>([]);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const items = await listPrescriptionsQueue(statusFilter, 100);
      setQueue(items);
      if (selectedRx) {
        const updatedMatch = items.find((r) => r.id === selectedRx.id);
        if (updatedMatch) {
          setSelectedRx(updatedMatch);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, selectedRx]);

  useEffect(() => {
    void loadQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, refreshSignal]);

  async function openPrescription(rx: Prescription) {
    setSelectedRx(rx);
    setBannerMsg(null);
    const logs = await listAuditLogs({
      role: 'pharmacy',
      entityId: rx.id,
      patientUhid: rx.patientUhid,
      max: 30,
    });
    setRxAudit(logs);
  }

  async function handleMarkPrinted(rx: Prescription) {
    setUpdatingStatus(true);
    try {
      await markPrescriptionPrinted(rx, staff);
      setBannerMsg(`Prescription for ${rx.patientName} (${rx.patientUhid}) marked as Printed.`);
      const items = await listPrescriptionsQueue(statusFilter, 100);
      setQueue(items);
      const refreshed = items.find((item) => item.id === rx.id) || {
        ...rx,
        status: 'printed' as const,
        printedByName: staff.displayName,
        printedAt: new Date(),
      };
      setSelectedRx(refreshed);
      const logs = await listAuditLogs({
        role: 'pharmacy',
        entityId: rx.id,
        patientUhid: rx.patientUhid,
        max: 30,
      });
      setRxAudit(logs);
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleMarkDispensed(rx: Prescription) {
    setUpdatingStatus(true);
    try {
      await markPrescriptionDispensed(rx, staff);
      setBannerMsg(`Prescription for ${rx.patientName} (${rx.patientUhid}) marked as Dispensed.`);
      const items = await listPrescriptionsQueue(statusFilter, 100);
      setQueue(items);
      const refreshed = items.find((item) => item.id === rx.id) || {
        ...rx,
        status: 'dispensed' as const,
        dispensedByName: staff.displayName,
        dispensedAt: new Date(),
      };
      setSelectedRx(refreshed);
      const logs = await listAuditLogs({
        role: 'pharmacy',
        entityId: rx.id,
        patientUhid: rx.patientUhid,
        max: 30,
      });
      setRxAudit(logs);
    } finally {
      setUpdatingStatus(false);
    }
  }

  function handlePrint() {
    window.print();
  }

  const filteredQueue = queue.filter((rx) => {
    if (!uhidFilter.trim()) return true;
    const term = uhidFilter.trim().toLowerCase();
    return (
      rx.patientUhid.toLowerCase().includes(term) ||
      rx.patientName.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-5">
      {/* Pharmacy Controls Bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 no-print">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(
              [
                { id: 'waiting_print', label: 'Waiting to Print' },
                { id: 'printed', label: 'Printed' },
                { id: 'dispensed', label: 'Dispensed' },
                { id: 'all', label: 'All' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.id);
                  setSelectedRx(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-1 min-w-[260px] max-w-md">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={uhidFilter}
                onChange={(e) => setUhidFilter(e.target.value)}
                placeholder="Filter queue by UHID or patient name..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadQueue()}
              className="px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </div>
      </section>

      {bannerMsg && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-md px-4 py-3 flex items-center gap-2.5 text-sm text-emerald-900 no-print">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{bannerMsg}</span>
        </div>
      )}

      {/* Selected Prescription View + Print Layout */}
      {selectedRx ? (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4 no-print">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setSelectedRx(null)}
                className="text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                ← Back to Pharmacy Queue
              </button>
              <div className="text-xs text-slate-500">
                Read-only view · Clinical notes restricted
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md flex items-center gap-1.5 whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Prescription
              </button>

              {selectedRx.status === 'waiting_print' && (
                <button
                  type="button"
                  disabled={updatingStatus}
                  onClick={() => void handleMarkPrinted(selectedRx)}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 rounded-md whitespace-nowrap"
                >
                  {updatingStatus ? 'Updating...' : 'Mark as Printed'}
                </button>
              )}

              {selectedRx.status !== 'dispensed' && (
                <button
                  type="button"
                  disabled={updatingStatus}
                  onClick={() => void handleMarkDispensed(selectedRx)}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  {updatingStatus ? 'Updating...' : 'Mark as Dispensed'}
                </button>
              )}
            </div>
          </div>

          <PrintablePrescription
            prescription={selectedRx}
            printContainer
          />

          {/* Prescription Audit Trail */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 no-print">
            <h3 className="text-xs font-semibold text-slate-700 mb-3">
              Prescription Fulfillment Audit History
            </h3>
            {rxAudit.length === 0 ? (
              <p className="text-xs text-slate-500">
                Signed by {selectedRx.signedByName} at {formatDateTime(selectedRx.signedAt)}.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                {rxAudit.map((log) => (
                  <div key={log.id} className="p-3 text-xs flex items-center justify-between gap-4">
                    <div>
                      <span className="font-medium text-slate-900">{log.summary}</span>
                      <span className="text-slate-500"> · by {log.actorName}</span>
                    </div>
                    <span className="font-mono text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Pharmacy Queue Table */
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden no-print">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Pharmacy Prescription Queue — {statusFilter === 'all' ? 'All Prescriptions' : prescriptionStatusLabel(statusFilter)}
              </h2>
              <p className="text-xs text-slate-500">
                Open a prescription to view full medicine details, print, or update fulfillment status.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500">
              {filteredQueue.length} item{filteredQueue.length === 1 ? '' : 's'}
            </span>
          </div>

          {loading ? (
            <div className="p-6 text-xs text-slate-500">Loading prescriptions queue...</div>
          ) : filteredQueue.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-600">
              No prescriptions in "{statusFilter === 'all' ? 'All' : prescriptionStatusLabel(statusFilter)}" matching your filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">HMIS UHID</th>
                    <th className="py-2.5 px-4 font-semibold">Patient Name</th>
                    <th className="py-2.5 px-4 font-semibold">Prescribed Date &amp; Time</th>
                    <th className="py-2.5 px-4 font-semibold">Prescribing Doctor</th>
                    <th className="py-2.5 px-4 font-semibold">Items</th>
                    <th className="py-2.5 px-4 font-semibold">Status</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredQueue.map((rx) => (
                    <tr key={rx.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono font-semibold text-teal-800">
                        {rx.patientUhid}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {rx.patientName}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">
                        {formatDateTime(rx.prescribedAt)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-900 font-medium">{rx.doctorName}</div>
                        <div className="font-mono text-slate-500">{rx.doctorRegNo}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">
                        {rx.medicines.length}
                      </td>
                      <td className="py-3 px-4 font-medium">
                        <span
                          className={
                            rx.status === 'dispensed'
                              ? 'text-emerald-700'
                              : rx.status === 'printed'
                                ? 'text-sky-700'
                                : 'text-amber-700'
                          }
                        >
                          {prescriptionStatusLabel(rx.status)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void openPrescription(rx)}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded"
                        >
                          Open &amp; Print
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
