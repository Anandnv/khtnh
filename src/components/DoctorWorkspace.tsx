import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  FileText,
  History,
  Pill,
  Plus,
  Printer,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  createClinicalNote,
  createPatient,
  createPrescription,
  getPatientByUhid,
  listAuditLogs,
  listClinicalNotes,
  listMedicineCatalog,
  listPrescriptionsByPatient,
  subscribePatients,
  updateClinicalNote,
  updatePatient,
  updateWaitingPrescription,
} from '../services/clinicService';
import {
  type AuditLog,
  type ClinicalNote,
  formatDateOnly,
  formatDateTime,
  type MedicineCatalogItem,
  type MedicineItem,
  normalizeUhid,
  type Patient,
  type PatientSex,
  type Prescription,
  prescriptionStatusLabel,
  type StaffMember,
  toDateTimeLocalValue,
  validateUhid,
  VALIDATION_LIMITS,
} from '../types/clinic';
import { PatientIdentityModal } from './PatientIdentityModal';
import { PrintablePrescription } from './PrintablePrescription';

interface DoctorWorkspaceProps {
  staff: StaffMember;
  refreshSignal: number;
}

const EMPTY_MEDICINE = (): MedicineItem => ({
  name: '',
  strength: '',
  dosageForm: 'Tablet',
  dose: '',
  route: 'Oral',
  frequency: '',
  duration: '',
  quantity: '',
  instructions: '',
});

const DOSAGE_FORMS = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Suspension',
  'Injection',
  'Cream',
  'Gel',
  'Ointment',
  'Drops',
  'Inhaler',
  'Powder',
];

const ROUTES = [
  'Oral',
  'Topical',
  'Intravenous',
  'Intramuscular',
  'Subcutaneous',
  'Inhalation',
  'Ophthalmic',
  'Otic',
  'Nasal',
];

type PendingConfirm =
  | { kind: 'create_note' }
  | { kind: 'update_note'; note: ClinicalNote }
  | { kind: 'create_rx' }
  | { kind: 'update_rx'; rx: Prescription }
  | null;

export function DoctorWorkspace({ staff, refreshSignal }: DoctorWorkspaceProps) {
  // Search & patient state
  const [uhidQuery, setUhidQuery] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [recentPatients, setRecentPatients] = useState<Patient[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(true);

  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [notFoundUhid, setNotFoundUhid] = useState<string | null>(null);

  // Register new patient form
  const [newPatientName, setNewPatientName] = useState('');
  const [newPatientAge, setNewPatientAge] = useState('');
  const [newPatientSex, setNewPatientSex] = useState<PatientSex>('');
  const [newPatientMobile, setNewPatientMobile] = useState('');
  const [registeringPatient, setRegisteringPatient] = useState(false);

  // Edit existing minimal patient details
  const [editingPatient, setEditingPatient] = useState(false);
  const [editPatientName, setEditPatientName] = useState('');
  const [editPatientAge, setEditPatientAge] = useState('');
  const [editPatientSex, setEditPatientSex] = useState<PatientSex>('');
  const [editPatientMobile, setEditPatientMobile] = useState('');

  // Patient sub-tabs
  const [activePanel, setActivePanel] = useState<'notes' | 'prescriptions'>('notes');

  // Clinical Notes state
  const [notes, setNotes] = useState<ClinicalNote[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [selectedNote, setSelectedNote] = useState<ClinicalNote | null>(null);
  const [noteMode, setNoteMode] = useState<'view' | 'new' | 'edit'>('new');
  const [noteVisitAt, setNoteVisitAt] = useState(toDateTimeLocalValue(new Date()));
  const [noteFindings, setNoteFindings] = useState('');
  const [notePlan, setNotePlan] = useState('');
  const [noteFollowUp, setNoteFollowUp] = useState('');
  const [noteHistory, setNoteHistory] = useState<AuditLog[]>([]);
  const [showNoteHistory, setShowNoteHistory] = useState(false);

  // Prescriptions state
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loadingRx, setLoadingRx] = useState(false);
  const [rxMode, setRxMode] = useState<'list' | 'new' | 'edit' | 'preview'>('list');
  const [previewRx, setPreviewRx] = useState<Prescription | null>(null);
  const [editingRx, setEditingRx] = useState<Prescription | null>(null);
  const [rxDateAt, setRxDateAt] = useState(toDateTimeLocalValue(new Date()));
  const [rxLinkedNoteId, setRxLinkedNoteId] = useState('');
  const [medicines, setMedicines] = useState<MedicineItem[]>([EMPTY_MEDICINE()]);
  const [medicineCatalog, setMedicineCatalog] = useState<MedicineCatalogItem[]>([]);
  const [activeMedSuggestIdx, setActiveMedSuggestIdx] = useState<number | null>(null);

  // Feedback & confirmation modal
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setLoadingPatients(true);
    const unsubscribe = subscribePatients(
      (list) => {
        setRecentPatients(list);
        setLoadingPatients(false);
      },
      (err) => {
        setSearchError(err.message);
        setLoadingPatients(false);
      },
      50
    );
    return unsubscribe;
  }, [refreshSignal]);

  useEffect(() => {
    let cancelled = false;
    listMedicineCatalog(true, 1000)
      .then((items) => {
        if (!cancelled) setMedicineCatalog(items);
      })
      .catch(() => {
        // Non-blocking: doctor can still enter medicine details manually
      });
    return () => {
      cancelled = true;
    };
  }, [refreshSignal]);

  async function loadPatientRecords(patient: Patient) {
    setSelectedPatient(patient);
    setNotFoundUhid(null);
    setEditingPatient(false);
    setFormError(null);
    setBannerMsg(null);
    setLoadingNotes(true);
    setLoadingRx(true);

    try {
      const [fetchedNotes, fetchedRx] = await Promise.all([
        listClinicalNotes(patient.uhid, 50),
        listPrescriptionsByPatient(patient.uhid, 50),
      ]);
      setNotes(fetchedNotes);
      setPrescriptions(fetchedRx);
      if (fetchedNotes.length > 0) {
        setSelectedNote(fetchedNotes[0]);
        setNoteMode('view');
      } else {
        setSelectedNote(null);
        setNoteMode('new');
        setNoteVisitAt(toDateTimeLocalValue(new Date()));
        setNoteFindings('');
        setNotePlan('');
        setNoteFollowUp('');
      }
      setRxMode('list');
      setPreviewRx(null);
      setEditingRx(null);
    } finally {
      setLoadingNotes(false);
      setLoadingRx(false);
    }
  }

  async function handleSearchUhid(e: React.FormEvent) {
    e.preventDefault();
    setSearchError(null);
    setBannerMsg(null);
    const err = validateUhid(uhidQuery);
    if (err) {
      setSearchError(err);
      return;
    }
    const normalized = normalizeUhid(uhidQuery);
    setUhidQuery(normalized);
    setSearching(true);
    try {
      const patient = await getPatientByUhid(normalized);
      if (patient) {
        await loadPatientRecords(patient);
      } else {
        setSelectedPatient(null);
        setNotFoundUhid(normalized);
        setNewPatientName('');
        setNewPatientAge('');
        setNewPatientSex('');
        setNewPatientMobile('');
      }
    } finally {
      setSearching(false);
    }
  }

  async function handleRegisterPatient(e: React.FormEvent) {
    e.preventDefault();
    if (!notFoundUhid) return;
    if (newPatientName.trim().length < VALIDATION_LIMITS.NAME_MIN) {
      setSearchError('Patient name must be at least 2 characters.');
      return;
    }
    setSearchError(null);
    setRegisteringPatient(true);
    try {
      const created = await createPatient({
        uhid: notFoundUhid,
        patientName: newPatientName,
        age: newPatientAge,
        sex: newPatientSex,
        mobileNumber: newPatientMobile,
        registeredAt: new Date(),
        actor: staff,
      });
      await loadPatientRecords(created);
      setBannerMsg(`Registered HMIS patient ${created.patientName} (${created.uhid}).`);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Unable to register patient.');
    } finally {
      setRegisteringPatient(false);
    }
  }

  async function handleSavePatientEdits(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPatient) return;
    if (editPatientName.trim().length < VALIDATION_LIMITS.NAME_MIN) {
      setFormError('Patient name must be at least 2 characters.');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      const updated = await updatePatient({
        uhid: selectedPatient.uhid,
        patientName: editPatientName,
        age: editPatientAge,
        sex: editPatientSex,
        mobileNumber: editPatientMobile,
        existing: selectedPatient,
        actor: staff,
      });
      setSelectedPatient(updated);
      setEditingPatient(false);
      setBannerMsg('Updated patient demographics and recorded audit entry.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to update patient.');
    } finally {
      setSubmitting(false);
    }
  }

  function startNewNote() {
    setSelectedNote(null);
    setNoteMode('new');
    setShowNoteHistory(false);
    setNoteVisitAt(toDateTimeLocalValue(new Date()));
    setNoteFindings('');
    setNotePlan('');
    setNoteFollowUp('');
    setFormError(null);
  }

  function startEditNote(note: ClinicalNote) {
    setSelectedNote(note);
    setNoteMode('edit');
    setShowNoteHistory(false);
    setNoteVisitAt(toDateTimeLocalValue(note.visitAt));
    setNoteFindings(note.findings);
    setNotePlan(note.plan);
    setNoteFollowUp(note.followUpAdvice);
    setFormError(null);
  }

  async function openNoteAuditHistory(note: ClinicalNote) {
    setShowNoteHistory((prev) => !prev);
    const logs = await listAuditLogs({
      role: staff.role,
      entityId: note.id,
      patientUhid: note.patientUhid,
      max: 40,
    });
    setNoteHistory(logs);
  }

  function requestSaveNote(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!noteFindings.trim()) {
      setFormError('Clinical findings are required.');
      return;
    }
    if (!notePlan.trim()) {
      setFormError('Recommendations / plan are required.');
      return;
    }
    if (noteMode === 'edit' && selectedNote) {
      setPendingConfirm({ kind: 'update_note', note: selectedNote });
    } else {
      setPendingConfirm({ kind: 'create_note' });
    }
  }

  function startNewPrescription(linkedNoteId = '') {
    setEditingRx(null);
    setRxMode('new');
    setRxDateAt(toDateTimeLocalValue(new Date()));
    setRxLinkedNoteId(linkedNoteId);
    setMedicines([EMPTY_MEDICINE()]);
    setFormError(null);
    setActivePanel('prescriptions');
  }

  function startEditPrescription(rx: Prescription) {
    setEditingRx(rx);
    setRxMode('edit');
    setRxDateAt(toDateTimeLocalValue(rx.prescribedAt));
    setRxLinkedNoteId(rx.linkedNoteId);
    setMedicines(rx.medicines.map((m) => ({ ...m })));
    setFormError(null);
  }

  function updateMedicineField(index: number, field: keyof MedicineItem, value: string) {
    setMedicines((prev) =>
      prev.map((m, i) => (i === index ? { ...m, [field]: value } : m))
    );
  }

  function applyCatalogMedicine(index: number, item: MedicineCatalogItem) {
    setMedicines((prev) =>
      prev.map((m, i) =>
        i === index
          ? {
              ...m,
              name: item.name,
              strength: item.strength || m.strength,
              dosageForm: item.dosageForm || m.dosageForm,
              route: item.defaultRoute || m.route,
            }
          : m
      )
    );
    setActiveMedSuggestIdx(null);
  }

  function getCatalogSuggestions(queryText: string): MedicineCatalogItem[] {
    if (medicineCatalog.length === 0) return [];
    const q = queryText.trim().toLowerCase();
    const matches = q
      ? medicineCatalog.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.strength.toLowerCase().includes(q)
        )
      : medicineCatalog;
    return matches.slice(0, 8);
  }

  function requestSavePrescription(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (medicines.length === 0) {
      setFormError('Add at least one medicine.');
      return;
    }
    for (let i = 0; i < medicines.length; i += 1) {
      const m = medicines[i];
      if (
        !m.name.trim() ||
        !m.strength.trim() ||
        !m.dosageForm.trim() ||
        !m.dose.trim() ||
        !m.route.trim() ||
        !m.frequency.trim() ||
        !m.duration.trim() ||
        !m.quantity.trim()
      ) {
        setFormError(
          `Medicine #${i + 1}: Name, strength, dosage form, dose, route, frequency, duration, and quantity are all required.`
        );
        return;
      }
    }
    if (rxMode === 'edit' && editingRx) {
      setPendingConfirm({ kind: 'update_rx', rx: editingRx });
    } else {
      setPendingConfirm({ kind: 'create_rx' });
    }
  }

  async function executeConfirmedAction() {
    if (!selectedPatient || !pendingConfirm) return;
    setSubmitting(true);
    setFormError(null);
    try {
      if (pendingConfirm.kind === 'create_note') {
        const created = await createClinicalNote({
          patient: selectedPatient,
          visitAt: new Date(noteVisitAt),
          findings: noteFindings,
          plan: notePlan,
          followUpAdvice: noteFollowUp,
          actor: staff,
        });
        const refreshed = await listClinicalNotes(selectedPatient.uhid, 50);
        setNotes(refreshed);
        setSelectedNote(created);
        setNoteMode('view');
        setBannerMsg(
          `Clinical note saved for ${selectedPatient.patientName} (${selectedPatient.uhid}) without creating a prescription.`
        );
      } else if (pendingConfirm.kind === 'update_note') {
        const updated = await updateClinicalNote({
          existing: pendingConfirm.note,
          visitAt: new Date(noteVisitAt),
          findings: noteFindings,
          plan: notePlan,
          followUpAdvice: noteFollowUp,
          actor: staff,
        });
        const refreshed = await listClinicalNotes(selectedPatient.uhid, 50);
        setNotes(refreshed);
        setSelectedNote(updated);
        setNoteMode('view');
        setBannerMsg('Clinical note updated and logged to audit history.');
      } else if (pendingConfirm.kind === 'create_rx') {
        const created = await createPrescription({
          patient: selectedPatient,
          prescribedAt: new Date(rxDateAt),
          medicines,
          linkedNoteId: rxLinkedNoteId,
          actor: staff,
        });
        const refreshed = await listPrescriptionsByPatient(selectedPatient.uhid, 50);
        setPrescriptions(refreshed);
        setPreviewRx(created);
        setRxMode('preview');
        setBannerMsg(
          `Prescription signed and queued for Pharmacy (Waiting to Print) for ${selectedPatient.patientName}.`
        );
      } else if (pendingConfirm.kind === 'update_rx') {
        const updated = await updateWaitingPrescription({
          existing: pendingConfirm.rx,
          prescribedAt: new Date(rxDateAt),
          medicines,
          linkedNoteId: rxLinkedNoteId,
          actor: staff,
        });
        const refreshed = await listPrescriptionsByPatient(selectedPatient.uhid, 50);
        setPrescriptions(refreshed);
        setPreviewRx(updated);
        setRxMode('preview');
        setBannerMsg('Waiting prescription updated and recorded in audit history.');
      }
      setPendingConfirm(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save record.');
      setPendingConfirm(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* UHID Search & Lookup Bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 no-print">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <form onSubmit={(e) => void handleSearchUhid(e)} className="flex-1 min-w-[320px] max-w-2xl">
            <label htmlFor="uhid-search" className="block text-xs font-medium text-slate-700 mb-1.5">
              Find Patient by HMIS UHID
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="uhid-search"
                  type="text"
                  value={uhidQuery}
                  onChange={(e) => setUhidQuery(e.target.value.toUpperCase())}
                  placeholder="Enter HMIS UHID (e.g. UHID-240819)"
                  maxLength={VALIDATION_LIMITS.UHID_MAX}
                  className="w-full pl-9 pr-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {searching ? 'Searching...' : 'Lookup UHID'}
              </button>
            </div>
          </form>

          <div className="text-xs text-slate-500">
            Signed-in Prescriber:{' '}
            <span className="font-medium text-slate-900">{staff.displayName}</span>{' '}
            <span aria-hidden="true">·</span>{' '}
            <span className="font-mono text-slate-700">Reg. {staff.registrationNumber}</span>
          </div>
        </div>

        {searchError && (
          <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
            {searchError}
          </div>
        )}
      </section>

      {bannerMsg && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-md px-4 py-3 flex items-center gap-2.5 text-sm text-emerald-900 no-print">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{bannerMsg}</span>
        </div>
      )}

      {/* UHID Not Found -> Register New HMIS Patient */}
      {notFoundUhid && !selectedPatient && (
        <section className="bg-white border border-slate-200 rounded-lg p-6 max-w-2xl no-print">
          <div className="flex items-start gap-3 pb-4 border-b border-slate-200">
            <UserPlus className="w-5 h-5 text-teal-700 mt-0.5 shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                No Clinic Record Found for UHID{' '}
                <span className="font-mono text-teal-800">{notFoundUhid}</span>
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Register the patient using the HMIS-issued UHID, full name, and only the
                minimum additional details required by the clinic. Duplicate UHIDs are blocked.
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleRegisterPatient(e)} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  HMIS UHID (Unique Key)
                </label>
                <input
                  type="text"
                  value={notFoundUhid}
                  readOnly
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-100 border border-slate-300 rounded-md text-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Patient Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={newPatientName}
                  onChange={(e) => setNewPatientName(e.target.value)}
                  maxLength={VALIDATION_LIMITS.NAME_MAX}
                  placeholder="Enter patient name as on HMIS"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Age (Optional)
                </label>
                <input
                  type="text"
                  value={newPatientAge}
                  onChange={(e) => setNewPatientAge(e.target.value)}
                  maxLength={VALIDATION_LIMITS.AGE_MAX}
                  placeholder="e.g. 42 yrs"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Sex (Optional)
                </label>
                <select
                  value={newPatientSex}
                  onChange={(e) => setNewPatientSex(e.target.value as PatientSex)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
                >
                  <option value="">Not specified</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Mobile Number (Optional)
                </label>
                <input
                  type="tel"
                  value={newPatientMobile}
                  onChange={(e) => setNewPatientMobile(e.target.value)}
                  maxLength={VALIDATION_LIMITS.MOBILE_MAX}
                  placeholder="e.g. +91 98765 43210"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setNotFoundUhid(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={registeringPatient}
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md"
              >
                {registeringPatient ? 'Registering...' : 'Register Patient Record'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Selected Patient Workspace */}
      {selectedPatient && (
        <div className="space-y-5">
          {/* Patient Identity Confirmation Header */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 no-print">
            {!editingPatient ? (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>Confirmed Patient</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-teal-800">
                      {selectedPatient.uhid}
                    </span>
                    {selectedPatient.age && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Age {selectedPatient.age}</span>
                      </>
                    )}
                    {selectedPatient.sex && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{selectedPatient.sex}</span>
                      </>
                    )}
                    {selectedPatient.mobileNumber && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{selectedPatient.mobileNumber}</span>
                      </>
                    )}
                    {selectedPatient.registeredAt && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Reg. {formatDateOnly(selectedPatient.registeredAt)}</span>
                      </>
                    )}
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {selectedPatient.patientName}
                  </h2>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                    <button
                      type="button"
                      onClick={() => setActivePanel('notes')}
                      className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                        activePanel === 'notes'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Clinical Notes ({notes.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivePanel('prescriptions')}
                      className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                        activePanel === 'prescriptions'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Pill className="w-3.5 h-3.5" />
                      Prescriptions ({prescriptions.length})
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditPatientName(selectedPatient.patientName);
                      setEditPatientAge(selectedPatient.age);
                      setEditPatientSex(selectedPatient.sex);
                      setEditPatientMobile(selectedPatient.mobileNumber);
                      setEditingPatient(true);
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                  >
                    Edit Patient Details
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedPatient(null)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
                  >
                    Close Patient
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSavePatientEdits(e)} className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Patient Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editPatientName}
                    onChange={(e) => setEditPatientName(e.target.value)}
                    maxLength={VALIDATION_LIMITS.NAME_MAX}
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Age
                  </label>
                  <input
                    type="text"
                    value={editPatientAge}
                    onChange={(e) => setEditPatientAge(e.target.value)}
                    maxLength={VALIDATION_LIMITS.AGE_MAX}
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Sex
                  </label>
                  <select
                    value={editPatientSex}
                    onChange={(e) => setEditPatientSex(e.target.value as PatientSex)}
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="">Not specified</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Mobile (Optional)
                  </label>
                  <input
                    type="tel"
                    value={editPatientMobile}
                    onChange={(e) => setEditPatientMobile(e.target.value)}
                    maxLength={VALIDATION_LIMITS.MOBILE_MAX}
                    className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingPatient(false)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>

          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 no-print">
              {formError}
            </div>
          )}

          {/* PANEL 1: CLINICAL NOTES WINDOW */}
          {activePanel === 'notes' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 no-print">
              {/* Date-wise Previous Notes List (Newest First) */}
              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
                <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Visit Notes Timeline
                    </h3>
                    <p className="text-xs text-slate-500">Newest visit first</p>
                  </div>
                  <button
                    type="button"
                    onClick={startNewNote}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New Note
                  </button>
                </div>

                <div className="divide-y divide-slate-200 max-h-[540px] overflow-y-auto">
                  {loadingNotes ? (
                    <div className="p-6 text-xs text-slate-500">Loading visit notes...</div>
                  ) : notes.length === 0 ? (
                    <div className="p-6 text-xs text-slate-500 leading-relaxed">
                      No previous clinical notes recorded for {selectedPatient.patientName}.
                      Use the form on the right to document this visit.
                    </div>
                  ) : (
                    notes.map((n) => {
                      const active = selectedNote?.id === n.id && noteMode !== 'new';
                      return (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setSelectedNote(n);
                            setNoteMode('view');
                            setShowNoteHistory(false);
                            setFormError(null);
                          }}
                          className={`w-full text-left p-4 transition-colors ${
                            active ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono font-semibold text-slate-900">
                              {formatDateTime(n.visitAt)}
                            </span>
                            {n.editCount > 0 && (
                              <span className="text-slate-500">
                                Edited {n.editCount}x
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-xs font-medium text-teal-800">
                            {n.doctorName}
                          </div>
                          <div className="mt-1 text-xs text-slate-600 line-clamp-2">
                            {n.findings}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Clinical Note Reader / Editor */}
              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-6">
                {noteMode === 'view' && selectedNote ? (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
                      <div>
                        <div className="text-xs text-slate-500 font-mono">
                          Visit: {formatDateTime(selectedNote.visitAt)}
                        </div>
                        <h3 className="mt-1 text-base font-semibold text-slate-900">
                          Clinical Note — {selectedNote.doctorName}
                        </h3>
                        <div className="mt-1 text-xs text-slate-500">
                          Created by {selectedNote.createdByName} on{' '}
                          <span className="font-mono">
                            {formatDateTime(selectedNote.createdAt)}
                          </span>
                          {selectedNote.editCount > 0 && (
                            <>
                              {' '}
                              · Last edited by {selectedNote.updatedByName} on{' '}
                              <span className="font-mono">
                                {formatDateTime(selectedNote.updatedAt)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void openNoteAuditHistory(selectedNote)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <History className="w-3.5 h-3.5" />
                          {showNoteHistory ? 'Hide History' : 'Note History'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditNote(selectedNote)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit Note
                        </button>
                        <button
                          type="button"
                          onClick={() => startNewPrescription(selectedNote.id)}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Pill className="w-3.5 h-3.5" />
                          Create Rx for Visit
                        </button>
                      </div>
                    </div>

                    <div className="space-y-4 text-sm">
                      <div>
                        <div className="text-xs font-semibold text-slate-500 mb-1">
                          Clinical Findings
                        </div>
                        <p className="text-slate-900 whitespace-pre-wrap leading-relaxed bg-slate-50 border border-slate-200 rounded-md p-3.5">
                          {selectedNote.findings}
                        </p>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-500 mb-1">
                          Recommendations / Plan
                        </div>
                        <p className="text-slate-900 whitespace-pre-wrap leading-relaxed bg-slate-50 border border-slate-200 rounded-md p-3.5">
                          {selectedNote.plan}
                        </p>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-500 mb-1">
                          Follow-up Advice
                        </div>
                        <p className="text-slate-900 whitespace-pre-wrap leading-relaxed bg-slate-50 border border-slate-200 rounded-md p-3.5">
                          {selectedNote.followUpAdvice || 'No specific follow-up advice recorded.'}
                        </p>
                      </div>
                    </div>

                    {showNoteHistory && (
                      <div className="pt-4 border-t border-slate-200 space-y-2">
                        <div className="text-xs font-semibold text-slate-700">
                          Audit History for This Note
                        </div>
                        {noteHistory.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            Original creation by {selectedNote.createdByName} on{' '}
                            {formatDateTime(selectedNote.createdAt)}.
                          </p>
                        ) : (
                          <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                            {noteHistory.map((h) => (
                              <div key={h.id} className="p-3 text-xs space-y-1">
                                <div className="flex items-center justify-between text-slate-800 font-medium">
                                  <span>
                                    {h.action === 'created' ? 'Created' : 'Edited'} by {h.actorName}
                                  </span>
                                  <span className="font-mono text-slate-500">
                                    {formatDateTime(h.timestamp)}
                                  </span>
                                </div>
                                {h.changes.length > 0 && (
                                  <div className="text-slate-600">
                                    {h.changes.join(' · ')}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <form onSubmit={requestSaveNote} className="space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">
                          {noteMode === 'edit' ? 'Edit Clinical Note' : 'New Clinical Visit Note'}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {noteMode === 'edit' && selectedNote
                            ? `Original author (${selectedNote.createdByName}) and timestamp are preserved; this edit will be logged in audit history.`
                            : 'Can be saved independently without creating a prescription.'}
                        </p>
                      </div>
                      {notes.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedNote(notes[0]);
                            setNoteMode('view');
                          }}
                          className="text-xs text-slate-600 hover:text-slate-900"
                        >
                          Cancel
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Visit Date &amp; Time *
                        </label>
                        <input
                          type="datetime-local"
                          required
                          value={noteVisitAt}
                          onChange={(e) => setNoteVisitAt(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Documenting Doctor
                        </label>
                        <input
                          type="text"
                          readOnly
                          value={`${noteMode === 'edit' && selectedNote ? selectedNote.doctorName : staff.displayName}`}
                          className="w-full px-3 py-2 text-sm bg-slate-100 border border-slate-300 rounded-md text-slate-700"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Findings *
                      </label>
                      <textarea
                        required
                        rows={4}
                        value={noteFindings}
                        onChange={(e) => setNoteFindings(e.target.value)}
                        maxLength={VALIDATION_LIMITS.NOTE_TEXT_MAX}
                        placeholder="Record clinical examination findings, vitals, and history..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Recommendations / Plan *
                      </label>
                      <textarea
                        required
                        rows={3}
                        value={notePlan}
                        onChange={(e) => setNotePlan(e.target.value)}
                        maxLength={VALIDATION_LIMITS.NOTE_TEXT_MAX}
                        placeholder="Record assessment plan, investigations, or non-drug care..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Follow-up Advice
                      </label>
                      <textarea
                        rows={2}
                        value={noteFollowUp}
                        onChange={(e) => setNoteFollowUp(e.target.value)}
                        maxLength={VALIDATION_LIMITS.FOLLOWUP_MAX}
                        placeholder="Next review date, warning signs, or red-flag instructions..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                      <button
                        type="submit"
                        className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap"
                      >
                        {noteMode === 'edit' ? 'Confirm & Update Note' : 'Confirm Identity & Save Note'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}

          {/* PANEL 2: PRESCRIPTIONS WORKSPACE (SEPARATE FROM CLINICAL NOTES) */}
          {activePanel === 'prescriptions' && (
            <div className="space-y-5">
              {rxMode === 'list' && (
                <section className="bg-white border border-slate-200 rounded-lg overflow-hidden no-print">
                  <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-4">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Patient Prescriptions
                      </h3>
                      <p className="text-xs text-slate-500">
                        Separate from clinical notes; signed prescriptions enter the Pharmacy
                        print queue.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startNewPrescription('')}
                      className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      New Prescription
                    </button>
                  </div>

                  {loadingRx ? (
                    <div className="p-6 text-xs text-slate-500">Loading prescriptions...</div>
                  ) : prescriptions.length === 0 ? (
                    <div className="p-8 text-center space-y-2">
                      <p className="text-sm text-slate-600">
                        No prescriptions recorded for {selectedPatient.patientName}.
                      </p>
                      <button
                        type="button"
                        onClick={() => startNewPrescription('')}
                        className="px-3.5 py-2 text-xs font-medium text-teal-800 border border-teal-300 rounded-md hover:bg-teal-50"
                      >
                        Create First Prescription
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <th className="py-2.5 px-4 font-semibold">Date &amp; Time</th>
                            <th className="py-2.5 px-4 font-semibold">Doctor &amp; Reg. No</th>
                            <th className="py-2.5 px-4 font-semibold">Medicines</th>
                            <th className="py-2.5 px-4 font-semibold">Status</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {prescriptions.map((rx) => (
                            <tr key={rx.id} className="hover:bg-slate-50">
                              <td className="py-3 px-4 font-mono text-slate-800">
                                {formatDateTime(rx.prescribedAt)}
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-medium text-slate-900">{rx.doctorName}</div>
                                <div className="font-mono text-slate-500">{rx.doctorRegNo}</div>
                              </td>
                              <td className="py-3 px-4 text-slate-700">
                                {rx.medicines.map((m) => `${m.name} ${m.strength}`).join(', ')}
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
                              <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPreviewRx(rx);
                                    setRxMode('preview');
                                  }}
                                  className="px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-300 rounded hover:bg-slate-50"
                                >
                                  Open / Print
                                </button>
                                {rx.status === 'waiting_print' && rx.doctorUid === staff.uid && (
                                  <button
                                    type="button"
                                    onClick={() => startEditPrescription(rx)}
                                    className="px-2.5 py-1 text-xs font-medium text-teal-800 border border-teal-300 rounded hover:bg-teal-50"
                                  >
                                    Edit
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {(rxMode === 'new' || rxMode === 'edit') && (
                <form
                  onSubmit={requestSavePrescription}
                  className="bg-white border border-slate-200 rounded-lg p-6 space-y-5 no-print"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        {rxMode === 'edit' ? 'Edit Waiting Prescription' : 'Create & Sign Prescription'}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Patient: <span className="font-semibold text-slate-800">{selectedPatient.patientName}</span>{' '}
                        · UHID: <span className="font-mono text-slate-800">{selectedPatient.uhid}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRxMode('list')}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      Back to Prescriptions
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Prescription Date &amp; Time *
                      </label>
                      <input
                        type="datetime-local"
                        required
                        value={rxDateAt}
                        onChange={(e) => setRxDateAt(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Prescribing Doctor
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={staff.displayName}
                        className="w-full px-3 py-2 text-sm bg-slate-100 border border-slate-300 rounded-md text-slate-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Registration Number
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={staff.registrationNumber}
                        className="w-full px-3 py-2 text-sm font-mono bg-slate-100 border border-slate-300 rounded-md text-slate-700"
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-semibold text-slate-900">
                          Medicines ({medicines.length})
                        </h4>
                        {medicineCatalog.length > 0 && (
                          <p className="text-xs text-slate-500">
                            {medicineCatalog.length} medicines loaded from Pharmacy catalog — type a medicine name to pick or enter manually.
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={medicines.length >= VALIDATION_LIMITS.MAX_MEDICINES}
                        onClick={() => setMedicines((prev) => [...prev, EMPTY_MEDICINE()])}
                        className="px-3 py-1.5 text-xs font-medium text-teal-800 border border-teal-300 hover:bg-teal-50 rounded-md flex items-center gap-1 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Medicine
                      </button>
                    </div>

                    {medicines.map((med, idx) => {
                      const suggestions =
                        activeMedSuggestIdx === idx ? getCatalogSuggestions(med.name) : [];
                      return (
                      <div
                        key={idx}
                        className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-700 font-mono">
                            Medicine #{idx + 1}
                          </span>
                          {medicines.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setMedicines((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-xs text-red-700 hover:text-red-900 flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remove
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                          <div className="md:col-span-2 relative">
                            <label className="block text-xs text-slate-600 mb-1">
                              Medicine Name *
                            </label>
                            <input
                              type="text"
                              required
                              value={med.name}
                              onFocus={() => setActiveMedSuggestIdx(idx)}
                              onBlur={() =>
                                setTimeout(() => {
                                  setActiveMedSuggestIdx((curr) => (curr === idx ? null : curr));
                                }, 120)
                              }
                              onChange={(e) => {
                                updateMedicineField(idx, 'name', e.target.value);
                                setActiveMedSuggestIdx(idx);
                              }}
                              maxLength={VALIDATION_LIMITS.MED_NAME_MAX}
                              placeholder="Type to search clinic medicines or enter manually"
                              className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded"
                            />
                            {suggestions.length > 0 && (
                              <div className="absolute left-0 right-0 top-full mt-1 z-20 bg-white border border-slate-300 rounded-md shadow-sm max-h-56 overflow-y-auto divide-y divide-slate-100">
                                {suggestions.map((item) => (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      applyCatalogMedicine(idx, item);
                                    }}
                                    className="w-full text-left px-3 py-2 text-xs hover:bg-teal-50 flex items-center justify-between gap-2"
                                  >
                                    <span className="font-medium text-slate-900">
                                      {item.name}
                                    </span>
                                    <span className="text-slate-500 shrink-0">
                                      {[item.strength, item.dosageForm, item.defaultRoute]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">
                              Strength *
                            </label>
                            <input
                              type="text"
                              required
                              value={med.strength}
                              onChange={(e) => updateMedicineField(idx, 'strength', e.target.value)}
                              maxLength={VALIDATION_LIMITS.MED_SHORT_MAX}
                              placeholder="e.g. 500 mg"
                              className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">
                              Dosage Form *
                            </label>
                            <select
                              value={med.dosageForm}
                              onChange={(e) => updateMedicineField(idx, 'dosageForm', e.target.value)}
                              className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded"
                            >
                              {med.dosageForm && !DOSAGE_FORMS.includes(med.dosageForm) && (
                                <option value={med.dosageForm}>{med.dosageForm}</option>
                              )}
                              {DOSAGE_FORMS.map((f) => (
                                <option key={f} value={f}>
                                  {f}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs text-slate-600 mb-1">
                              Dose *
                            </label>
                            <input
                              type="text"
                              required
                              value={med.dose}
                              onChange={(e) => updateMedicineField(idx, 'dose', e.target.value)}
                              maxLength={VALIDATION_LIMITS.MED_SHORT_MAX}
                              placeholder="e.g. 1 tablet"
                              className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">
                              Route *
                            </label>
                            <select
                              value={med.route}
                              onChange={(e) => updateMedicineField(idx, 'route', e.target.value)}
                              className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded"
                            >
                              {med.route && !ROUTES.includes(med.route) && (
                                <option value={med.route}>{med.route}</option>
                              )}
                              {ROUTES.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">
                              Frequency *
                            </label>
                            <input
                              type="text"
                              required
                              value={med.frequency}
                              onChange={(e) => updateMedicineField(idx, 'frequency', e.target.value)}
                              maxLength={VALIDATION_LIMITS.MED_SHORT_MAX}
                              placeholder="e.g. Twice daily (BD)"
                              className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded"
                            />
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">
                              Duration *
                            </label>
                            <input
                              type="text"
                              required
                              value={med.duration}
                              onChange={(e) => updateMedicineField(idx, 'duration', e.target.value)}
                              maxLength={VALIDATION_LIMITS.MED_SHORT_MAX}
                              placeholder="e.g. 5 days"
                              className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded"
                            />
                          </div>

                          <div>
                            <label className="block text-xs text-slate-600 mb-1">
                              Quantity *
                            </label>
                            <input
                              type="text"
                              required
                              value={med.quantity}
                              onChange={(e) => updateMedicineField(idx, 'quantity', e.target.value)}
                              maxLength={VALIDATION_LIMITS.MED_FORM_ROUTE_MAX}
                              placeholder="e.g. 10 tablets"
                              className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded"
                            />
                          </div>
                          <div className="md:col-span-3">
                            <label className="block text-xs text-slate-600 mb-1">
                              Instructions
                            </label>
                            <input
                              type="text"
                              value={med.instructions}
                              onChange={(e) =>
                                updateMedicineField(idx, 'instructions', e.target.value)
                              }
                              maxLength={VALIDATION_LIMITS.MED_INSTRUCTIONS_MAX}
                              placeholder="e.g. Take after food; complete full course"
                              className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded"
                            />
                          </div>
                        </div>
                      </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setRxMode('list')}
                      className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md"
                    >
                      {rxMode === 'edit'
                        ? 'Confirm Identity & Update Prescription'
                        : 'Confirm Identity & Sign Prescription'}
                    </button>
                  </div>
                </form>
              )}

              {rxMode === 'preview' && previewRx && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between no-print">
                    <button
                      type="button"
                      onClick={() => setRxMode('list')}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      ← Back to Patient Prescriptions
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print Prescription
                    </button>
                  </div>
                  <PrintablePrescription
                    prescription={previewRx}
                    patientAge={selectedPatient.age}
                    patientSex={selectedPatient.sex}
                    printContainer
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Recent Clinic Patients Directory (when no patient is open) */}
      {!selectedPatient && !notFoundUhid && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden no-print">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Registered &amp; Recent Clinic Patients
              </h2>
              <p className="text-xs text-slate-500">
                Updates live when Reception registers a patient. Select a patient to write
                a clinical note or prescribe.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500">
              {recentPatients.length} record{recentPatients.length === 1 ? '' : 's'}
            </span>
          </div>

          {loadingPatients ? (
            <div className="p-6 text-xs text-slate-500">Loading patients...</div>
          ) : recentPatients.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-600">
              No patient records yet. Register a patient at Reception or enter an HMIS UHID
              above to begin.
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
                    <th className="py-2.5 px-4 font-semibold">Last Updated</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {recentPatients.map((p) => (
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
                          onClick={() => {
                            setUhidQuery(p.uhid);
                            void loadPatientRecords(p);
                          }}
                          className="px-3 py-1.5 text-xs font-medium text-teal-800 border border-teal-300 rounded hover:bg-teal-50"
                        >
                          Open Chart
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

      {/* Explicit Patient Identity Confirmation Modal */}
      {selectedPatient && (
        <PatientIdentityModal
          open={pendingConfirm !== null}
          patient={selectedPatient}
          actionTitle={
            pendingConfirm?.kind === 'create_note'
              ? 'Confirm Patient Identity — Save Clinical Note'
              : pendingConfirm?.kind === 'update_note'
                ? 'Confirm Patient Identity — Update Clinical Note'
                : pendingConfirm?.kind === 'update_rx'
                  ? 'Confirm Patient Identity — Update Prescription'
                  : 'Confirm Patient Identity — Sign Prescription'
          }
          actionSummary={
            pendingConfirm?.kind === 'create_note' || pendingConfirm?.kind === 'update_note'
              ? `Saving clinical visit note for ${noteVisitAt.replace('T', ' ')} under ${staff.displayName}.`
              : `Signing prescription with ${medicines.length} structured medicine${medicines.length === 1 ? '' : 's'} and queueing it for Pharmacy printing.`
          }
          confirmLabel={
            pendingConfirm?.kind === 'create_note'
              ? 'Save Clinical Note'
              : pendingConfirm?.kind === 'update_note'
                ? 'Update Clinical Note'
                : pendingConfirm?.kind === 'update_rx'
                  ? 'Update Prescription'
                  : 'Sign & Queue Prescription'
          }
          submitting={submitting}
          onCancel={() => setPendingConfirm(null)}
          onConfirm={executeConfirmedAction}
        />
      )}
    </div>
  );
}
