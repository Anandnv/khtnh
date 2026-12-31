export type StaffRole = 'doctor' | 'pharmacy' | 'pharmacy_incharge' | 'reception';
export type PatientSex = '' | 'Female' | 'Male' | 'Other';
export type PrescriptionStatus = 'waiting_print' | 'printed' | 'dispensed';
export type AuditEntityType = 'patient' | 'clinical_note' | 'prescription' | 'medicine' | 'staff';
export type AuditAction = 'created' | 'updated' | 'signed' | 'printed' | 'dispensed' | 'role_assigned';

// Clinic administrator. Override per-deployment with VITE_ADMIN_EMAIL.
// IMPORTANT: this must match isAdmin() in firestore.rules — the rules
// file has its own hard-coded copy because deployed rules cannot read
// environment variables. Change it in both places together.
export const ADMIN_EMAIL = (
  import.meta.env.VITE_ADMIN_EMAIL || 'anandnv.kh@gmail.com'
).toLowerCase();

export const VALIDATION_LIMITS = {
  UHID_MIN: 2,
  UHID_MAX: 40,
  UHID_REGEX: /^[A-Z0-9_-]+$/,
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  NAME_MIN: 2,
  NAME_MAX: 140,
  STAFF_NAME_MAX: 120,
  REG_NO_MAX: 64,
  AGE_MAX: 24,
  MOBILE_MAX: 24,
  NOTE_TEXT_MAX: 4000,
  FOLLOWUP_MAX: 2000,
  MED_NAME_MAX: 160,
  MED_SHORT_MAX: 80,
  MED_FORM_ROUTE_MAX: 60,
  MED_INSTRUCTIONS_MAX: 300,
  MAX_MEDICINES: 20,
  AUDIT_SUMMARY_MAX: 400,
} as const;

export interface StaffMember {
  uid: string;
  displayName: string;
  email: string;
  role: StaffRole;
  registrationNumber: string;
  isActive: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface StaffInvite {
  email: string;
  displayName: string;
  role: StaffRole;
  registrationNumber: string;
  invitedByUid: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface Patient {
  uhid: string;
  patientName: string;
  age: string;
  sex: PatientSex;
  mobileNumber: string;
  registeredAt: Date | null;
  createdByUid: string;
  createdByName: string;
  createdAt: Date | null;
  updatedByUid: string;
  updatedByName: string;
  updatedAt: Date | null;
}

export interface ClinicalNote {
  id: string;
  patientUhid: string;
  patientName: string;
  visitAt: Date;
  doctorUid: string;
  doctorName: string;
  doctorRegNo: string;
  findings: string;
  plan: string;
  followUpAdvice: string;
  editCount: number;
  createdByUid: string;
  createdByName: string;
  createdAt: Date | null;
  updatedByUid: string;
  updatedByName: string;
  updatedAt: Date | null;
}

export interface MedicineItem {
  name: string;
  strength: string;
  dosageForm: string;
  dose: string;
  route: string;
  frequency: string;
  duration: string;
  quantity: string;
  instructions: string;
}

export interface MedicineCatalogItem {
  id: string;
  name: string;
  strength: string;
  dosageForm: string;
  defaultRoute: string;
  isActive: boolean;
  createdByUid: string;
  createdByName: string;
  createdAt: Date | null;
  updatedByUid: string;
  updatedByName: string;
  updatedAt: Date | null;
}

export interface Prescription {
  id: string;
  patientUhid: string;
  patientName: string;
  prescribedAt: Date;
  doctorUid: string;
  doctorName: string;
  doctorRegNo: string;
  medicines: MedicineItem[];
  status: PrescriptionStatus;
  linkedNoteId: string;
  signedByUid: string;
  signedByName: string;
  signedAt: Date | null;
  printedByUid: string;
  printedByName: string;
  printedAt: Date | null;
  dispensedByUid: string;
  dispensedByName: string;
  dispensedAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface AuditLog {
  id: string;
  entityType: AuditEntityType;
  entityId: string;
  patientUhid: string;
  action: AuditAction;
  actorUid: string;
  actorName: string;
  actorRole: StaffRole | 'admin';
  summary: string;
  changes: string[];
  timestamp: Date | null;
}

export function normalizeUhid(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

export function validateUhid(raw: string): string | null {
  const normalized = normalizeUhid(raw);
  if (normalized.length < VALIDATION_LIMITS.UHID_MIN || normalized.length > VALIDATION_LIMITS.UHID_MAX) {
    return `UHID must be between ${VALIDATION_LIMITS.UHID_MIN} and ${VALIDATION_LIMITS.UHID_MAX} characters.`;
  }
  if (!VALIDATION_LIMITS.UHID_REGEX.test(normalized)) {
    return 'UHID may contain only letters, numbers, hyphens (-), and underscores (_).';
  }
  return null;
}

export function clampStr(val: string, max: number): string {
  return val.trim().slice(0, max);
}

export function formatDateTime(date: Date | null | undefined): string {
  if (!date) return 'Pending timestamp';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatDateOnly(date: Date | null | undefined): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function toDateTimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function toDateInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function normalizeMedicineId(
  name: string,
  strength = '',
  dosageForm = ''
): string {
  const combined = [name, strength, dosageForm]
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .join('-')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
  return combined || `med-${Date.now()}`;
}

export function roleLabel(role: StaffRole): string {
  switch (role) {
    case 'doctor':
      return 'Doctor';
    case 'pharmacy':
      return 'Pharmacy Staff';
    case 'pharmacy_incharge':
      return 'Pharmacy In-Charge';
    case 'reception':
      return 'Reception';
  }
}

export function prescriptionStatusLabel(status: PrescriptionStatus): string {
  switch (status) {
    case 'waiting_print':
      return 'Waiting to Print';
    case 'printed':
      return 'Printed';
    case 'dispensed':
      return 'Dispensed';
  }
}
