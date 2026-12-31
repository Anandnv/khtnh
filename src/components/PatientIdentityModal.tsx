import { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { type Patient } from '../types/clinic';

interface PatientIdentityModalProps {
  open: boolean;
  patient: Patient;
  actionTitle: string;
  actionSummary: string;
  confirmLabel: string;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void> | void;
}

export function PatientIdentityModal({
  open,
  patient,
  actionTitle,
  actionSummary,
  confirmLabel,
  submitting,
  onCancel,
  onConfirm,
}: PatientIdentityModalProps) {
  const [checked, setChecked] = useState(false);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="identity-confirm-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-teal-700 shrink-0" />
            <h3 id="identity-confirm-title" className="text-base font-semibold text-slate-900">
              {actionTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="p-1 text-slate-500 hover:text-slate-800 rounded transition-colors"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-5 space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-2">
            <div className="text-xs font-medium text-slate-500">
              Verified Patient Identity
            </div>
            <div className="text-xl font-semibold text-slate-900">
              {patient.patientName}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
              <span className="font-mono font-semibold text-teal-800">
                {patient.uhid}
              </span>
              {patient.age && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Age {patient.age}</span>
                </>
              )}
              {patient.sex && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{patient.sex}</span>
                </>
              )}
            </div>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">
            {actionSummary}
          </p>

          <label className="flex items-start gap-3 p-3 border border-slate-200 rounded-md cursor-pointer hover:bg-slate-50 transition-colors">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            <span className="text-sm text-slate-800 leading-snug">
              I confirm that the HMIS UHID{' '}
              <span className="font-mono font-semibold">{patient.uhid}</span> and
              patient name <span className="font-semibold">{patient.patientName}</span>{' '}
              match the patient in consultation.
            </span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!checked || submitting}
            onClick={() => void onConfirm()}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-45 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            {submitting ? 'Saving...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
