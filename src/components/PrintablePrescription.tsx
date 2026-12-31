import { formatDateTime, type Prescription, prescriptionStatusLabel } from '../types/clinic';
import { TnhLogo } from './TnhLogo';

interface PrintablePrescriptionProps {
  prescription: Prescription;
  patientAge?: string;
  patientSex?: string;
  printContainer?: boolean;
}

export function PrintablePrescription({
  prescription,
  patientAge,
  patientSex,
  printContainer = false,
}: PrintablePrescriptionProps) {
  return (
    <div
      id={printContainer ? 'printable-prescription' : undefined}
      className={`bg-white border border-slate-300 rounded-md p-8 text-slate-900 flex flex-col justify-between min-h-[760px] ${
        printContainer ? 'print-only-container' : ''
      }`}
    >
      <div>
        {/* Official Clinic Letterhead */}
        <div className="flex items-start justify-between gap-6 pb-4 border-b-2 border-slate-800">
          <TnhLogo showWordmark size={46} />

          <div className="text-right text-xs leading-relaxed text-slate-700">
            <div className="text-sm font-bold tracking-wide text-slate-900">
              TIRUR NURSING HOME
            </div>
            <div className="font-medium text-slate-800">Haven Health LLP</div>
            <div>Dr. K. Alikutty Road, Tirur, Malappuram</div>
            <div>Kerala. PIN Code: 676101</div>
          </div>
        </div>

        {/* Prescription Reference & Timestamp Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 py-2.5 border-b border-slate-200 text-xs text-slate-700">
          <div className="flex items-center gap-3">
            <span className="font-mono font-semibold text-slate-900">
              Rx #{prescription.id.slice(0, 10).toUpperCase()}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">
              {formatDateTime(prescription.prescribedAt)}
            </span>
          </div>
          <div className="font-medium text-slate-800">
            Status: {prescriptionStatusLabel(prescription.status)}
          </div>
        </div>

        {/* Patient & Prescriber Identity */}
        <div className="grid grid-cols-2 gap-6 py-4 border-b border-slate-200 text-sm">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">Patient Details</div>
            <div className="text-base font-semibold text-slate-900">
              {prescription.patientName}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <span>UHID:</span>
              <span className="font-mono font-semibold text-slate-900">
                {prescription.patientUhid}
              </span>
              {patientAge && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Age {patientAge}</span>
                </>
              )}
              {patientSex && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{patientSex}</span>
                </>
              )}
            </div>
          </div>

          <div className="space-y-1 text-right">
            <div className="text-xs font-medium text-slate-500">Prescribing Physician</div>
            <div className="text-base font-semibold text-slate-900">
              {prescription.doctorName}
            </div>
            <div className="text-xs text-slate-700">
              Reg. No:{' '}
              <span className="font-mono font-semibold text-slate-900">
                {prescription.doctorRegNo}
              </span>
            </div>
          </div>
        </div>

        {/* Rx Heading */}
        <div className="pt-5 pb-3 flex items-baseline justify-between">
          <div className="text-lg font-bold tracking-tight text-slate-900">
            Rx — Prescribed Medications
          </div>
          <div className="text-xs text-slate-500 font-mono">
            {prescription.medicines.length} item{prescription.medicines.length === 1 ? '' : 's'}
          </div>
        </div>

        {/* Structured 9-Field Medicine Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-y border-slate-300 bg-slate-50 text-left text-slate-700">
                <th className="py-2 px-2 font-semibold w-8">#</th>
                <th className="py-2 px-2 font-semibold">Medicine &amp; Strength</th>
                <th className="py-2 px-2 font-semibold">Form</th>
                <th className="py-2 px-2 font-semibold">Dose</th>
                <th className="py-2 px-2 font-semibold">Route</th>
                <th className="py-2 px-2 font-semibold">Frequency</th>
                <th className="py-2 px-2 font-semibold">Duration</th>
                <th className="py-2 px-2 font-semibold">Qty</th>
                <th className="py-2 px-2 font-semibold">Instructions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {prescription.medicines.map((med, idx) => (
                <tr key={`${med.name}-${idx}`} className="align-top">
                  <td className="py-2.5 px-2 font-mono text-slate-500">{idx + 1}</td>
                  <td className="py-2.5 px-2">
                    <div className="font-semibold text-slate-900">{med.name}</div>
                    <div className="text-slate-600 font-mono">{med.strength}</div>
                  </td>
                  <td className="py-2.5 px-2 text-slate-800">{med.dosageForm}</td>
                  <td className="py-2.5 px-2 text-slate-800 font-mono">{med.dose}</td>
                  <td className="py-2.5 px-2 text-slate-800">{med.route}</td>
                  <td className="py-2.5 px-2 text-slate-800">{med.frequency}</td>
                  <td className="py-2.5 px-2 text-slate-800 font-mono">{med.duration}</td>
                  <td className="py-2.5 px-2 text-slate-900 font-medium font-mono">
                    {med.quantity}
                  </td>
                  <td className="py-2.5 px-2 text-slate-700">
                    {med.instructions || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Signature & Official Letterhead Footer */}
      <div className="mt-10 space-y-5">
        <div className="pt-4 border-t border-slate-200 grid grid-cols-2 gap-6 text-xs text-slate-600">
          <div className="space-y-1">
            <div>
              Digitally signed by{' '}
              <span className="font-medium text-slate-900">{prescription.signedByName}</span>
            </div>
            <div className="font-mono">
              Signed at: {formatDateTime(prescription.signedAt)}
            </div>
            {prescription.printedAt && (
              <div className="font-mono">
                Printed by {prescription.printedByName} · {formatDateTime(prescription.printedAt)}
              </div>
            )}
            {prescription.dispensedAt && (
              <div className="font-mono">
                Dispensed by {prescription.dispensedByName} · {formatDateTime(prescription.dispensedAt)}
              </div>
            )}
          </div>
          <div className="text-right space-y-1">
            <div className="font-semibold text-slate-900">{prescription.doctorName}</div>
            <div className="font-mono">Medical Reg. No: {prescription.doctorRegNo}</div>
            <div className="text-slate-500">Valid for clinic pharmacy dispensing</div>
          </div>
        </div>

        <div className="pt-3 border-t-2 border-slate-800 flex flex-wrap items-center justify-between gap-4 text-[11px] text-slate-600 font-mono">
          <span>GSTIN # : 32AASFH8662H1ZY</span>
          <span>Ph: 0494 2422002 / +91 9847 45 55 05</span>
          <span>www.tirurnursinghome.com</span>
        </div>
      </div>
    </div>
  );
}
