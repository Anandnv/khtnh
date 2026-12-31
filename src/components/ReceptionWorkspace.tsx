import { useEffect, useState } from 'react';
import { CheckCircle2, Edit3, Search, UserPlus } from 'lucide-react';
import {
  createPatient,
  subscribePatients,
  updatePatient,
} from '../services/clinicService';
import {
  formatDateOnly,
  formatDateTime,
  normalizeUhid,
  type Patient,
  type PatientSex,
  type StaffMember,
  toDateInputValue,
  validateUhid,
  VALIDATION_LIMITS,
} from '../types/clinic';

interface ReceptionWorkspaceProps {
  staff: StaffMember;
}

export function ReceptionWorkspace({ staff }: ReceptionWorkspaceProps) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterText, setFilterText] = useState('');

  // Form state (Create or Edit)
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [patientName, setPatientName] = useState('');
  const [uhid, setUhid] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<PatientSex>('');
  const [regDate, setRegDate] = useState(toDateInputValue(new Date()));
  const [mobileNumber, setMobileNumber] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsubscribe = subscribePatients(
      (list) => {
        setPatients(list);
        setLoading(false);
      },
      (err) => {
        setErrorMsg(err.message);
        setLoading(false);
      },
      100
    );
    return unsubscribe;
  }, []);

  function resetForm() {
    setEditingPatient(null);
    setPatientName('');
    setUhid('');
    setAge('');
    setSex('');
    setRegDate(toDateInputValue(new Date()));
    setMobileNumber('');
    setErrorMsg(null);
  }

  function startEdit(p: Patient) {
    setEditingPatient(p);
    setPatientName(p.patientName);
    setUhid(p.uhid);
    setAge(p.age);
    setSex(p.sex);
    setRegDate(toDateInputValue(p.registeredAt || p.createdAt || new Date()));
    setMobileNumber(p.mobileNumber || '');
    setErrorMsg(null);
    setBannerMsg(null);
  }

  function parseDateInput(dateStr: string): Date {
    if (!dateStr) return new Date();
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return new Date();
    const now = new Date();
    return new Date(y, m - 1, d, now.getHours(), now.getMinutes(), 0, 0);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setBannerMsg(null);

    if (patientName.trim().length < VALIDATION_LIMITS.NAME_MIN) {
      setErrorMsg('Patient name must be at least 2 characters.');
      return;
    }

    const normalizedUhid = normalizeUhid(uhid);
    const uhidErr = validateUhid(normalizedUhid);
    if (uhidErr) {
      setErrorMsg(uhidErr);
      return;
    }

    const registeredAt = parseDateInput(regDate);
    setSubmitting(true);

    try {
      if (editingPatient) {
        const updated = await updatePatient({
          uhid: editingPatient.uhid,
          patientName,
          age,
          sex,
          mobileNumber,
          registeredAt,
          existing: editingPatient,
          actor: staff,
        });
        setBannerMsg(
          `Updated details for ${updated.patientName} (${updated.uhid}).`
        );
        resetForm();
      } else {
        const existingLocal = patients.find((p) => p.uhid === normalizedUhid);
        if (existingLocal) {
          setErrorMsg(
            `UHID ${normalizedUhid} is already registered for ${existingLocal.patientName}. Select "Edit" in the table below to update their record instead of creating a duplicate.`
          );
          setSubmitting(false);
          return;
        }
        const created = await createPatient({
          uhid: normalizedUhid,
          patientName,
          age,
          sex,
          mobileNumber,
          registeredAt,
          actor: staff,
        });
        setBannerMsg(
          `Registered ${created.patientName} (${created.uhid}). Patient is now visible on the Doctor's screen.`
        );
        resetForm();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save patient registration.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const filteredPatients = patients.filter((p) => {
    if (!filterText.trim()) return true;
    const term = filterText.trim().toLowerCase();
    return (
      p.uhid.toLowerCase().includes(term) ||
      p.patientName.toLowerCase().includes(term) ||
      p.mobileNumber.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6 no-print">
      {bannerMsg && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-md px-4 py-3 flex items-center gap-2.5 text-sm text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{bannerMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Patient Registration Form */}
        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="pb-3 border-b border-slate-200 flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-teal-800">
                <UserPlus className="w-4 h-4 shrink-0" />
                <h2 className="text-base font-semibold text-slate-900">
                  {editingPatient ? 'Edit Patient Registration' : 'Reception Patient Registration'}
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Enter the HMIS UHID manually along with patient details. Registered
                patients appear immediately on the Doctor screen.
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Patient Name *
              </label>
              <input
                type="text"
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                maxLength={VALIDATION_LIMITS.NAME_MAX}
                placeholder="Full name as on HMIS"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                UHID (Entered Manually) *
              </label>
              <input
                type="text"
                required
                readOnly={Boolean(editingPatient)}
                value={uhid}
                onChange={(e) => setUhid(e.target.value.toUpperCase())}
                maxLength={VALIDATION_LIMITS.UHID_MAX}
                placeholder="e.g. UHID-241208"
                className={`w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700 ${
                  editingPatient ? 'bg-slate-100 text-slate-600' : 'bg-white'
                }`}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Age
                </label>
                <input
                  type="text"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  maxLength={VALIDATION_LIMITS.AGE_MAX}
                  placeholder="e.g. 34 yrs"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Sex
                </label>
                <select
                  value={sex}
                  onChange={(e) => setSex(e.target.value as PatientSex)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
                >
                  <option value="">Not specified</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Date *
              </label>
              <input
                type="date"
                required
                value={regDate}
                onChange={(e) => setRegDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mobile Number <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="tel"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                maxLength={VALIDATION_LIMITS.MOBILE_MAX}
                placeholder="e.g. +91 98765 43210"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div className="pt-2 flex items-center gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-2.5 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
              >
                {submitting
                  ? 'Saving...'
                  : editingPatient
                    ? 'Update Patient'
                    : 'Register Patient'}
              </button>
              {editingPatient && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="py-2.5 px-3.5 text-sm font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Live Registered Patients Directory */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Registered Clinic Patients ({filteredPatients.length})
              </h2>
              <p className="text-xs text-slate-500">
                Synced live with Doctor consultation queue. Clinical notes and prescriptions are restricted.
              </p>
            </div>
            <div className="relative min-w-[240px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Search UHID, name, or mobile..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
          </div>

          {loading ? (
            <div className="p-6 text-xs text-slate-500">Loading registered patients...</div>
          ) : filteredPatients.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-600">
              No patients registered yet. Use the form on the left to register a patient.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">HMIS UHID</th>
                    <th className="py-2.5 px-4 font-semibold">Patient Name</th>
                    <th className="py-2.5 px-4 font-semibold">Age / Sex</th>
                    <th className="py-2.5 px-4 font-semibold">Reg. Date</th>
                    <th className="py-2.5 px-4 font-semibold">Mobile</th>
                    <th className="py-2.5 px-4 font-semibold">Updated</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredPatients.map((p) => (
                    <tr key={p.uhid} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono font-semibold text-teal-800 whitespace-nowrap">
                        {p.uhid}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {p.patientName}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {[p.age, p.sex].filter(Boolean).join(' · ') || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                        {formatDateOnly(p.registeredAt || p.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {p.mobileNumber || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                        {formatDateTime(p.updatedAt)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => startEdit(p)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-300 rounded hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" />
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
