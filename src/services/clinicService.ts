import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  type AuditAction,
  type AuditEntityType,
  type AuditLog,
  clampStr,
  type ClinicalNote,
  type MedicineCatalogItem,
  type MedicineItem,
  normalizeMedicineId,
  normalizeUhid,
  type Patient,
  type PatientSex,
  type Prescription,
  type PrescriptionStatus,
  roleLabel,
  type StaffInvite,
  type StaffMember,
  type StaffRole,
  VALIDATION_LIMITS,
} from '../types/clinic';

function toDate(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  return null;
}

function parseRole(raw: unknown): StaffRole {
  if (raw === 'pharmacy') return 'pharmacy';
  if (raw === 'pharmacy_incharge') return 'pharmacy_incharge';
  if (raw === 'reception') return 'reception';
  return 'doctor';
}

function mapStaff(data: DocumentData): StaffMember {
  return {
    uid: String(data.uid || ''),
    displayName: String(data.displayName || ''),
    email: String(data.email || ''),
    role: parseRole(data.role),
    registrationNumber: String(data.registrationNumber || ''),
    isActive: Boolean(data.isActive),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapInvite(data: DocumentData): StaffInvite {
  return {
    email: String(data.email || ''),
    displayName: String(data.displayName || ''),
    role: parseRole(data.role),
    registrationNumber: String(data.registrationNumber || ''),
    invitedByUid: String(data.invitedByUid || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapPatient(data: DocumentData): Patient {
  return {
    uhid: String(data.uhid || ''),
    patientName: String(data.patientName || ''),
    age: String(data.age || ''),
    sex: (data.sex as PatientSex) || '',
    mobileNumber: String(data.mobileNumber || ''),
    registeredAt: toDate(data.registeredAt) || toDate(data.createdAt),
    createdByUid: String(data.createdByUid || ''),
    createdByName: String(data.createdByName || ''),
    createdAt: toDate(data.createdAt),
    updatedByUid: String(data.updatedByUid || ''),
    updatedByName: String(data.updatedByName || ''),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapClinicalNote(id: string, data: DocumentData): ClinicalNote {
  return {
    id,
    patientUhid: String(data.patientUhid || ''),
    patientName: String(data.patientName || ''),
    visitAt: toDate(data.visitAt) || new Date(),
    doctorUid: String(data.doctorUid || ''),
    doctorName: String(data.doctorName || ''),
    doctorRegNo: String(data.doctorRegNo || ''),
    findings: String(data.findings || ''),
    plan: String(data.plan || ''),
    followUpAdvice: String(data.followUpAdvice || ''),
    editCount: Number(data.editCount || 0),
    createdByUid: String(data.createdByUid || ''),
    createdByName: String(data.createdByName || ''),
    createdAt: toDate(data.createdAt),
    updatedByUid: String(data.updatedByUid || ''),
    updatedByName: String(data.updatedByName || ''),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapPrescription(id: string, data: DocumentData): Prescription {
  const rawMeds = Array.isArray(data.medicines) ? data.medicines : [];
  return {
    id,
    patientUhid: String(data.patientUhid || ''),
    patientName: String(data.patientName || ''),
    prescribedAt: toDate(data.prescribedAt) || new Date(),
    doctorUid: String(data.doctorUid || ''),
    doctorName: String(data.doctorName || ''),
    doctorRegNo: String(data.doctorRegNo || ''),
    medicines: rawMeds.map((m: DocumentData) => ({
      name: String(m.name || ''),
      strength: String(m.strength || ''),
      dosageForm: String(m.dosageForm || ''),
      dose: String(m.dose || ''),
      route: String(m.route || ''),
      frequency: String(m.frequency || ''),
      duration: String(m.duration || ''),
      quantity: String(m.quantity || ''),
      instructions: String(m.instructions || ''),
    })),
    status: (data.status as PrescriptionStatus) || 'waiting_print',
    linkedNoteId: String(data.linkedNoteId || ''),
    signedByUid: String(data.signedByUid || ''),
    signedByName: String(data.signedByName || ''),
    signedAt: toDate(data.signedAt),
    printedByUid: String(data.printedByUid || ''),
    printedByName: String(data.printedByName || ''),
    printedAt: toDate(data.printedAt),
    dispensedByUid: String(data.dispensedByUid || ''),
    dispensedByName: String(data.dispensedByName || ''),
    dispensedAt: toDate(data.dispensedAt),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapMedicineCatalog(id: string, data: DocumentData): MedicineCatalogItem {
  return {
    id,
    name: String(data.name || ''),
    strength: String(data.strength || ''),
    dosageForm: String(data.dosageForm || ''),
    defaultRoute: String(data.defaultRoute || ''),
    isActive: data.isActive !== false,
    createdByUid: String(data.createdByUid || ''),
    createdByName: String(data.createdByName || ''),
    createdAt: toDate(data.createdAt),
    updatedByUid: String(data.updatedByUid || ''),
    updatedByName: String(data.updatedByName || ''),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapAuditLog(id: string, data: DocumentData): AuditLog {
  return {
    id,
    entityType: data.entityType as AuditEntityType,
    entityId: String(data.entityId || ''),
    patientUhid: String(data.patientUhid || ''),
    action: data.action as AuditAction,
    actorUid: String(data.actorUid || ''),
    actorName: String(data.actorName || ''),
    actorRole: data.actorRole as StaffRole | 'admin',
    summary: String(data.summary || ''),
    changes: Array.isArray(data.changes) ? data.changes.map(String) : [],
    timestamp: toDate(data.timestamp),
  };
}

function buildAuditEntryPayload(params: {
  entityType: AuditEntityType;
  entityId: string;
  patientUhid: string;
  action: AuditAction;
  actorUid: string;
  actorName: string;
  actorRole: StaffRole | 'admin';
  summary: string;
  changes: string[];
}) {
  return {
    entityType: params.entityType,
    entityId: clampStr(params.entityId, 128),
    patientUhid: clampStr(params.patientUhid, VALIDATION_LIMITS.UHID_MAX),
    action: params.action,
    actorUid: params.actorUid,
    actorName: clampStr(params.actorName, VALIDATION_LIMITS.STAFF_NAME_MAX),
    actorRole: params.actorRole,
    summary: clampStr(params.summary, VALIDATION_LIMITS.AUDIT_SUMMARY_MAX),
    changes: params.changes.slice(0, 20).map((c) => clampStr(c, 200)),
    timestamp: serverTimestamp(),
  };
}

function sanitizeMedicines(items: MedicineItem[]): MedicineItem[] {
  return items.slice(0, VALIDATION_LIMITS.MAX_MEDICINES).map((item) => ({
    name: clampStr(item.name, VALIDATION_LIMITS.MED_NAME_MAX),
    strength: clampStr(item.strength, VALIDATION_LIMITS.MED_SHORT_MAX),
    dosageForm: clampStr(item.dosageForm, VALIDATION_LIMITS.MED_FORM_ROUTE_MAX),
    dose: clampStr(item.dose, VALIDATION_LIMITS.MED_SHORT_MAX),
    route: clampStr(item.route, VALIDATION_LIMITS.MED_FORM_ROUTE_MAX),
    frequency: clampStr(item.frequency, VALIDATION_LIMITS.MED_SHORT_MAX),
    duration: clampStr(item.duration, VALIDATION_LIMITS.MED_SHORT_MAX),
    quantity: clampStr(item.quantity, VALIDATION_LIMITS.MED_FORM_ROUTE_MAX),
    instructions: clampStr(item.instructions, VALIDATION_LIMITS.MED_INSTRUCTIONS_MAX),
  }));
}

// ---------------------------------------------------------------------------
// Staff & Invites
// ---------------------------------------------------------------------------

export async function getStaffProfile(uid: string): Promise<StaffMember | null> {
  const path = `staff/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'staff', uid));
    return snap.exists() ? mapStaff(snap.data()) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getStaffInvite(email: string): Promise<StaffInvite | null> {
  const normalized = email.trim().toLowerCase();
  const path = `staffInvites/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'staffInvites', normalized));
    return snap.exists() ? mapInvite(snap.data()) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createStaffProfile(params: {
  uid: string;
  displayName: string;
  email: string;
  role: StaffRole;
  registrationNumber: string;
}): Promise<StaffMember> {
  const path = `staff/${params.uid}`;
  const cleanName = clampStr(params.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX);
  const cleanReg =
    params.role === 'doctor'
      ? clampStr(params.registrationNumber, VALIDATION_LIMITS.REG_NO_MAX)
      : clampStr(params.registrationNumber, VALIDATION_LIMITS.REG_NO_MAX);

  try {
    await setDoc(doc(db, 'staff', params.uid), {
      uid: params.uid,
      displayName: cleanName,
      email: params.email.trim().toLowerCase(),
      role: params.role,
      registrationNumber: cleanReg,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const auditRef = doc(collection(db, 'auditLogs'));
    await setDoc(
      auditRef,
      buildAuditEntryPayload({
        entityType: 'staff',
        entityId: params.uid,
        patientUhid: '',
        action: 'role_assigned',
        actorUid: params.uid,
        actorName: cleanName,
        actorRole: params.role,
        summary: `Activated ${roleLabel(params.role)} profile for ${cleanName}`,
        changes: [`role: ${params.role}`],
      })
    );
    const created = await getStaffProfile(params.uid);
    if (!created) throw new Error('Staff profile creation failed.');
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminUpdateStaffMember(params: {
  targetUid: string;
  displayName: string;
  role: StaffRole;
  registrationNumber: string;
  isActive: boolean;
  actor: StaffMember;
}): Promise<void> {
  const path = `staff/${params.targetUid}`;
  const cleanName = clampStr(params.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX);
  const cleanReg = clampStr(params.registrationNumber, VALIDATION_LIMITS.REG_NO_MAX);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'staff', params.targetUid), {
      displayName: cleanName,
      role: params.role,
      registrationNumber: cleanReg,
      isActive: params.isActive,
      updatedAt: serverTimestamp(),
    });
    const auditRef = doc(collection(db, 'auditLogs'));
    batch.set(
      auditRef,
      buildAuditEntryPayload({
        entityType: 'staff',
        entityId: params.targetUid,
        patientUhid: '',
        action: 'role_assigned',
        actorUid: params.actor.uid,
        actorName: params.actor.displayName,
        actorRole: 'admin',
        summary: `Updated staff access for ${cleanName} (${params.role}, ${params.isActive ? 'active' : 'inactive'})`,
        changes: [`role: ${params.role}`, `isActive: ${String(params.isActive)}`],
      })
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listStaffMembers(): Promise<StaffMember[]> {
  const path = 'staff';
  try {
    const q = query(collection(db, 'staff'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapStaff(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listStaffInvites(): Promise<StaffInvite[]> {
  const path = 'staffInvites';
  try {
    const q = query(collection(db, 'staffInvites'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapInvite(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertStaffInvite(params: {
  email: string;
  displayName: string;
  role: StaffRole;
  registrationNumber: string;
  actor: StaffMember;
}): Promise<void> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const path = `staffInvites/${normalizedEmail}`;
  const cleanName = clampStr(params.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX);
  const cleanReg = clampStr(params.registrationNumber, VALIDATION_LIMITS.REG_NO_MAX);
  try {
    const existingSnap = await getDoc(doc(db, 'staffInvites', normalizedEmail));
    if (existingSnap.exists()) {
      await updateDoc(doc(db, 'staffInvites', normalizedEmail), {
        displayName: cleanName,
        role: params.role,
        registrationNumber: cleanReg,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'staffInvites', normalizedEmail), {
        email: normalizedEmail,
        displayName: cleanName,
        role: params.role,
        registrationNumber: cleanReg,
        invitedByUid: params.actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStaffInvite(email: string): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  const path = `staffInvites/${normalizedEmail}`;
  try {
    await deleteDoc(doc(db, 'staffInvites', normalizedEmail));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Patients (UHID-keyed to prevent duplicates)
// ---------------------------------------------------------------------------

export async function getPatientByUhid(rawUhid: string): Promise<Patient | null> {
  const uhid = normalizeUhid(rawUhid);
  const path = `patients/${uhid}`;
  try {
    const snap = await getDoc(doc(db, 'patients', uhid));
    return snap.exists() ? mapPatient(snap.data()) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listRecentPatients(max = 50): Promise<Patient[]> {
  const path = 'patients';
  try {
    const q = query(collection(db, 'patients'), orderBy('updatedAt', 'desc'), limit(max));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapPatient(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribePatients(
  onData: (patients: Patient[]) => void,
  onError?: (error: Error) => void,
  max = 50
): () => void {
  const path = 'patients';
  const q = query(collection(db, 'patients'), orderBy('updatedAt', 'desc'), limit(max));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => mapPatient(d.data())));
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function createPatient(params: {
  uhid: string;
  patientName: string;
  age: string;
  sex: PatientSex;
  mobileNumber?: string;
  registeredAt?: Date;
  actor: StaffMember;
}): Promise<Patient> {
  const uhid = normalizeUhid(params.uhid);
  const path = `patients/${uhid}`;
  const cleanName = clampStr(params.patientName, VALIDATION_LIMITS.NAME_MAX);
  const cleanAge = clampStr(params.age, VALIDATION_LIMITS.AGE_MAX);
  const cleanMobile = clampStr(params.mobileNumber || '', VALIDATION_LIMITS.MOBILE_MAX);
  const regDate = params.registeredAt || new Date();

  try {
    await runTransaction(db, async (tx) => {
      const patientRef = doc(db, 'patients', uhid);
      const existingSnap = await tx.get(patientRef);
      if (existingSnap.exists()) {
        throw new Error(`DUPLICATE_UHID: Patient record for UHID ${uhid} already exists.`);
      }
      tx.set(patientRef, {
        uhid,
        patientName: cleanName,
        age: cleanAge,
        sex: params.sex,
        mobileNumber: cleanMobile,
        registeredAt: Timestamp.fromDate(regDate),
        createdByUid: params.actor.uid,
        createdByName: clampStr(params.actor.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX),
        createdAt: serverTimestamp(),
        updatedByUid: params.actor.uid,
        updatedByName: clampStr(params.actor.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX),
        updatedAt: serverTimestamp(),
      });
      const auditRef = doc(collection(db, 'auditLogs'));
      tx.set(
        auditRef,
        buildAuditEntryPayload({
          entityType: 'patient',
          entityId: uhid,
          patientUhid: uhid,
          action: 'created',
          actorUid: params.actor.uid,
          actorName: params.actor.displayName,
          actorRole: params.actor.role,
          summary: `Registered patient ${cleanName} (${uhid})`,
          changes: [`uhid: ${uhid}`, `patientName: ${cleanName}`],
        })
      );
    });
    const created = await getPatientByUhid(uhid);
    if (!created) throw new Error('Patient registration failed.');
    return created;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('DUPLICATE_UHID:')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePatient(params: {
  uhid: string;
  patientName: string;
  age: string;
  sex: PatientSex;
  mobileNumber?: string;
  registeredAt?: Date;
  existing: Patient;
  actor: StaffMember;
}): Promise<Patient> {
  const uhid = normalizeUhid(params.uhid);
  const path = `patients/${uhid}`;
  const cleanName = clampStr(params.patientName, VALIDATION_LIMITS.NAME_MAX);
  const cleanAge = clampStr(params.age, VALIDATION_LIMITS.AGE_MAX);
  const cleanMobile = clampStr(
    params.mobileNumber !== undefined ? params.mobileNumber : params.existing.mobileNumber,
    VALIDATION_LIMITS.MOBILE_MAX
  );
  const regDate = params.registeredAt || params.existing.registeredAt || new Date();

  const changes: string[] = [];
  if (params.existing.patientName !== cleanName) {
    changes.push(`Name: "${params.existing.patientName}" -> "${cleanName}"`);
  }
  if (params.existing.age !== cleanAge) {
    changes.push(`Age: "${params.existing.age || '—'}" -> "${cleanAge || '—'}"`);
  }
  if (params.existing.sex !== params.sex) {
    changes.push(`Sex: "${params.existing.sex || '—'}" -> "${params.sex || '—'}"`);
  }
  if (params.existing.mobileNumber !== cleanMobile) {
    changes.push('Updated mobile number');
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'patients', uhid), {
      patientName: cleanName,
      age: cleanAge,
      sex: params.sex,
      mobileNumber: cleanMobile,
      registeredAt: Timestamp.fromDate(regDate),
      updatedByUid: params.actor.uid,
      updatedByName: clampStr(params.actor.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX),
      updatedAt: serverTimestamp(),
    });
    const auditRef = doc(collection(db, 'auditLogs'));
    batch.set(
      auditRef,
      buildAuditEntryPayload({
        entityType: 'patient',
        entityId: uhid,
        patientUhid: uhid,
        action: 'updated',
        actorUid: params.actor.uid,
        actorName: params.actor.displayName,
        actorRole: params.actor.role,
        summary: `Updated patient details for ${cleanName} (${uhid})`,
        changes: changes.length > 0 ? changes : ['No field value changed'],
      })
    );
    await batch.commit();
    const updated = await getPatientByUhid(uhid);
    if (!updated) throw new Error('Patient update failed.');
    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Clinical Notes (Doctor-only subcollection under /patients/{uhid})
// ---------------------------------------------------------------------------

export async function listClinicalNotes(uhid: string, max = 50): Promise<ClinicalNote[]> {
  const normalized = normalizeUhid(uhid);
  const path = `patients/${normalized}/clinicalNotes`;
  try {
    const q = query(
      collection(db, 'patients', normalized, 'clinicalNotes'),
      orderBy('visitAt', 'desc'),
      limit(max)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapClinicalNote(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createClinicalNote(params: {
  patient: Patient;
  visitAt: Date;
  findings: string;
  plan: string;
  followUpAdvice: string;
  actor: StaffMember;
}): Promise<ClinicalNote> {
  const noteRef = doc(collection(db, 'patients', params.patient.uhid, 'clinicalNotes'));
  const path = `patients/${params.patient.uhid}/clinicalNotes/${noteRef.id}`;

  const cleanFindings = clampStr(params.findings, VALIDATION_LIMITS.NOTE_TEXT_MAX);
  const cleanPlan = clampStr(params.plan, VALIDATION_LIMITS.NOTE_TEXT_MAX);
  const cleanFollowUp = clampStr(params.followUpAdvice, VALIDATION_LIMITS.FOLLOWUP_MAX);

  try {
    const batch = writeBatch(db);
    batch.set(noteRef, {
      patientUhid: params.patient.uhid,
      patientName: params.patient.patientName,
      visitAt: Timestamp.fromDate(params.visitAt),
      doctorUid: params.actor.uid,
      doctorName: clampStr(params.actor.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX),
      doctorRegNo: clampStr(params.actor.registrationNumber, VALIDATION_LIMITS.REG_NO_MAX),
      findings: cleanFindings,
      plan: cleanPlan,
      followUpAdvice: cleanFollowUp,
      editCount: 0,
      createdByUid: params.actor.uid,
      createdByName: clampStr(params.actor.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX),
      createdAt: serverTimestamp(),
      updatedByUid: params.actor.uid,
      updatedByName: clampStr(params.actor.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX),
      updatedAt: serverTimestamp(),
    });
    const auditRef = doc(collection(db, 'auditLogs'));
    batch.set(
      auditRef,
      buildAuditEntryPayload({
        entityType: 'clinical_note',
        entityId: noteRef.id,
        patientUhid: params.patient.uhid,
        action: 'created',
        actorUid: params.actor.uid,
        actorName: params.actor.displayName,
        actorRole: 'doctor',
        summary: `Created clinical note for ${params.patient.patientName} (${params.patient.uhid})`,
        changes: [`Visit: ${params.visitAt.toISOString()}`],
      })
    );
    await batch.commit();

    const snap = await getDoc(noteRef);
    return mapClinicalNote(noteRef.id, snap.data() || {});
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateClinicalNote(params: {
  existing: ClinicalNote;
  visitAt: Date;
  findings: string;
  plan: string;
  followUpAdvice: string;
  actor: StaffMember;
}): Promise<ClinicalNote> {
  const path = `patients/${params.existing.patientUhid}/clinicalNotes/${params.existing.id}`;
  const noteRef = doc(db, 'patients', params.existing.patientUhid, 'clinicalNotes', params.existing.id);

  const cleanFindings = clampStr(params.findings, VALIDATION_LIMITS.NOTE_TEXT_MAX);
  const cleanPlan = clampStr(params.plan, VALIDATION_LIMITS.NOTE_TEXT_MAX);
  const cleanFollowUp = clampStr(params.followUpAdvice, VALIDATION_LIMITS.FOLLOWUP_MAX);

  const changes: string[] = [];
  if (params.existing.visitAt.getTime() !== params.visitAt.getTime()) {
    changes.push('Updated visit date/time');
  }
  if (params.existing.findings !== cleanFindings) {
    changes.push('Edited clinical findings');
  }
  if (params.existing.plan !== cleanPlan) {
    changes.push('Edited recommendations / plan');
  }
  if (params.existing.followUpAdvice !== cleanFollowUp) {
    changes.push('Edited follow-up advice');
  }

  try {
    const batch = writeBatch(db);
    batch.update(noteRef, {
      visitAt: Timestamp.fromDate(params.visitAt),
      findings: cleanFindings,
      plan: cleanPlan,
      followUpAdvice: cleanFollowUp,
      editCount: params.existing.editCount + 1,
      updatedByUid: params.actor.uid,
      updatedByName: clampStr(params.actor.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX),
      updatedAt: serverTimestamp(),
    });
    const auditRef = doc(collection(db, 'auditLogs'));
    batch.set(
      auditRef,
      buildAuditEntryPayload({
        entityType: 'clinical_note',
        entityId: params.existing.id,
        patientUhid: params.existing.patientUhid,
        action: 'updated',
        actorUid: params.actor.uid,
        actorName: params.actor.displayName,
        actorRole: 'doctor',
        summary: `Edited clinical note (${params.existing.patientUhid}, revision #${params.existing.editCount + 1})`,
        changes: changes.length > 0 ? changes : ['Note saved with no text changes'],
      })
    );
    await batch.commit();

    const snap = await getDoc(noteRef);
    return mapClinicalNote(noteRef.id, snap.data() || {});
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Prescriptions
// ---------------------------------------------------------------------------

export async function listPrescriptionsByPatient(uhid: string, max = 50): Promise<Prescription[]> {
  const normalized = normalizeUhid(uhid);
  const path = 'prescriptions';
  try {
    const q = query(
      collection(db, 'prescriptions'),
      where('patientUhid', '==', normalized),
      limit(max)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapPrescription(d.id, d.data()))
      .sort((a, b) => b.prescribedAt.getTime() - a.prescribedAt.getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listPrescriptionsQueue(
  statusFilter: PrescriptionStatus | 'all',
  max = 100
): Promise<Prescription[]> {
  const path = 'prescriptions';
  try {
    const q =
      statusFilter === 'all'
        ? query(collection(db, 'prescriptions'), orderBy('prescribedAt', 'desc'), limit(max))
        : query(collection(db, 'prescriptions'), where('status', '==', statusFilter), limit(max));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapPrescription(d.id, d.data()))
      .sort((a, b) => b.prescribedAt.getTime() - a.prescribedAt.getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPrescription(params: {
  patient: Patient;
  prescribedAt: Date;
  medicines: MedicineItem[];
  linkedNoteId: string;
  actor: StaffMember;
}): Promise<Prescription> {
  const rxRef = doc(collection(db, 'prescriptions'));
  const path = `prescriptions/${rxRef.id}`;
  const cleanMeds = sanitizeMedicines(params.medicines);

  try {
    const batch = writeBatch(db);
    batch.set(rxRef, {
      patientUhid: params.patient.uhid,
      patientName: params.patient.patientName,
      prescribedAt: Timestamp.fromDate(params.prescribedAt),
      doctorUid: params.actor.uid,
      doctorName: clampStr(params.actor.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX),
      doctorRegNo: clampStr(params.actor.registrationNumber, VALIDATION_LIMITS.REG_NO_MAX),
      medicines: cleanMeds,
      status: 'waiting_print',
      linkedNoteId: clampStr(params.linkedNoteId, 128),
      signedByUid: params.actor.uid,
      signedByName: clampStr(params.actor.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX),
      signedAt: serverTimestamp(),
      printedByUid: '',
      printedByName: '',
      dispensedByUid: '',
      dispensedByName: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const auditRef = doc(collection(db, 'auditLogs'));
    batch.set(
      auditRef,
      buildAuditEntryPayload({
        entityType: 'prescription',
        entityId: rxRef.id,
        patientUhid: params.patient.uhid,
        action: 'signed',
        actorUid: params.actor.uid,
        actorName: params.actor.displayName,
        actorRole: 'doctor',
        summary: `Created & signed prescription (${cleanMeds.length} medicine${cleanMeds.length === 1 ? '' : 's'}) for ${params.patient.patientName} (${params.patient.uhid})`,
        changes: cleanMeds.map((m) => `${m.name} ${m.strength} (${m.quantity})`),
      })
    );
    await batch.commit();

    const snap = await getDoc(rxRef);
    return mapPrescription(rxRef.id, snap.data() || {});
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWaitingPrescription(params: {
  existing: Prescription;
  prescribedAt: Date;
  medicines: MedicineItem[];
  linkedNoteId: string;
  actor: StaffMember;
}): Promise<Prescription> {
  const path = `prescriptions/${params.existing.id}`;
  const rxRef = doc(db, 'prescriptions', params.existing.id);
  const cleanMeds = sanitizeMedicines(params.medicines);

  try {
    const batch = writeBatch(db);
    batch.update(rxRef, {
      prescribedAt: Timestamp.fromDate(params.prescribedAt),
      medicines: cleanMeds,
      linkedNoteId: clampStr(params.linkedNoteId, 128),
      updatedAt: serverTimestamp(),
    });
    const auditRef = doc(collection(db, 'auditLogs'));
    batch.set(
      auditRef,
      buildAuditEntryPayload({
        entityType: 'prescription',
        entityId: params.existing.id,
        patientUhid: params.existing.patientUhid,
        action: 'updated',
        actorUid: params.actor.uid,
        actorName: params.actor.displayName,
        actorRole: 'doctor',
        summary: `Updated prescription medicines before printing (${params.existing.patientUhid})`,
        changes: cleanMeds.map((m) => `${m.name} ${m.strength} (${m.quantity})`),
      })
    );
    await batch.commit();

    const snap = await getDoc(rxRef);
    return mapPrescription(rxRef.id, snap.data() || {});
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markPrescriptionPrinted(rx: Prescription, actor: StaffMember): Promise<void> {
  const path = `prescriptions/${rx.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'prescriptions', rx.id), {
      status: 'printed',
      printedByUid: actor.uid,
      printedByName: clampStr(actor.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX),
      printedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const auditRef = doc(collection(db, 'auditLogs'));
    batch.set(
      auditRef,
      buildAuditEntryPayload({
        entityType: 'prescription',
        entityId: rx.id,
        patientUhid: rx.patientUhid,
        action: 'printed',
        actorUid: actor.uid,
        actorName: actor.displayName,
        actorRole: actor.role,
        summary: `Marked prescription ${rx.id.slice(0, 8).toUpperCase()} as Printed for ${rx.patientName} (${rx.patientUhid})`,
        changes: ['status: waiting_print -> printed'],
      })
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markPrescriptionDispensed(rx: Prescription, actor: StaffMember): Promise<void> {
  const path = `prescriptions/${rx.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'prescriptions', rx.id), {
      status: 'dispensed',
      dispensedByUid: actor.uid,
      dispensedByName: clampStr(actor.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX),
      dispensedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const auditRef = doc(collection(db, 'auditLogs'));
    batch.set(
      auditRef,
      buildAuditEntryPayload({
        entityType: 'prescription',
        entityId: rx.id,
        patientUhid: rx.patientUhid,
        action: 'dispensed',
        actorUid: actor.uid,
        actorName: actor.displayName,
        actorRole: actor.role,
        summary: `Marked prescription ${rx.id.slice(0, 8).toUpperCase()} as Dispensed for ${rx.patientName} (${rx.patientUhid})`,
        changes: [`status: ${rx.status} -> dispensed`],
      })
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Medicine Catalog (Managed by Pharmacy In-Charge)
// ---------------------------------------------------------------------------

export async function listMedicineCatalog(
  activeOnly = false,
  max = 500
): Promise<MedicineCatalogItem[]> {
  const path = 'medicines';
  try {
    const q = activeOnly
      ? query(collection(db, 'medicines'), where('isActive', '==', true), limit(max))
      : query(collection(db, 'medicines'), limit(max));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapMedicineCatalog(d.id, d.data()))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertMedicineCatalogItem(params: {
  name: string;
  strength: string;
  dosageForm: string;
  defaultRoute: string;
  isActive?: boolean;
  existing?: MedicineCatalogItem | null;
  actor: StaffMember;
}): Promise<MedicineCatalogItem> {
  const cleanName = clampStr(params.name, VALIDATION_LIMITS.MED_NAME_MAX);
  const cleanStrength = clampStr(params.strength, VALIDATION_LIMITS.MED_SHORT_MAX);
  const cleanForm = clampStr(params.dosageForm, VALIDATION_LIMITS.MED_FORM_ROUTE_MAX);
  const cleanRoute = clampStr(params.defaultRoute, VALIDATION_LIMITS.MED_FORM_ROUTE_MAX);
  const medId =
    params.existing?.id || normalizeMedicineId(cleanName, cleanStrength, cleanForm);
  const path = `medicines/${medId}`;
  const isActive = params.isActive !== undefined ? params.isActive : true;

  try {
    const existingSnap = params.existing
      ? { exists: () => true }
      : await getDoc(doc(db, 'medicines', medId));

    const batch = writeBatch(db);
    const medRef = doc(db, 'medicines', medId);

    if (existingSnap.exists()) {
      batch.update(medRef, {
        name: cleanName,
        strength: cleanStrength,
        dosageForm: cleanForm,
        defaultRoute: cleanRoute,
        isActive,
        updatedByUid: params.actor.uid,
        updatedByName: clampStr(params.actor.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(medRef, {
        id: medId,
        name: cleanName,
        strength: cleanStrength,
        dosageForm: cleanForm,
        defaultRoute: cleanRoute,
        isActive,
        createdByUid: params.actor.uid,
        createdByName: clampStr(params.actor.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX),
        createdAt: serverTimestamp(),
        updatedByUid: params.actor.uid,
        updatedByName: clampStr(params.actor.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX),
        updatedAt: serverTimestamp(),
      });
    }

    const auditRef = doc(collection(db, 'auditLogs'));
    batch.set(
      auditRef,
      buildAuditEntryPayload({
        entityType: 'medicine',
        entityId: medId,
        patientUhid: '',
        action: existingSnap.exists() ? 'updated' : 'created',
        actorUid: params.actor.uid,
        actorName: params.actor.displayName,
        actorRole: params.actor.role,
        summary: `${existingSnap.exists() ? 'Updated' : 'Added'} medicine ${cleanName}${cleanStrength ? ` ${cleanStrength}` : ''}`,
        changes: [`name: ${cleanName}`, `isActive: ${String(isActive)}`],
      })
    );

    await batch.commit();
    const savedSnap = await getDoc(medRef);
    return mapMedicineCatalog(medId, savedSnap.data() || {});
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function bulkUploadMedicines(params: {
  rows: Array<{
    name: string;
    strength: string;
    dosageForm: string;
    defaultRoute: string;
  }>;
  sourceFileName: string;
  actor: StaffMember;
}): Promise<{ createdCount: number; updatedCount: number }> {
  const path = 'medicines';
  try {
    // Deduplicate rows by normalized ID
    const deduped = new Map<
      string,
      { id: string; name: string; strength: string; dosageForm: string; defaultRoute: string }
    >();
    for (const row of params.rows) {
      const cleanName = clampStr(row.name, VALIDATION_LIMITS.MED_NAME_MAX);
      if (!cleanName) continue;
      const cleanStrength = clampStr(row.strength, VALIDATION_LIMITS.MED_SHORT_MAX);
      const cleanForm = clampStr(row.dosageForm, VALIDATION_LIMITS.MED_FORM_ROUTE_MAX);
      const cleanRoute = clampStr(row.defaultRoute, VALIDATION_LIMITS.MED_FORM_ROUTE_MAX);
      const id = normalizeMedicineId(cleanName, cleanStrength, cleanForm);
      deduped.set(id, {
        id,
        name: cleanName,
        strength: cleanStrength,
        dosageForm: cleanForm,
        defaultRoute: cleanRoute,
      });
    }

    const existingSnap = await getDocs(query(collection(db, 'medicines'), limit(1000)));
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));

    const entries = Array.from(deduped.values());
    let createdCount = 0;
    let updatedCount = 0;
    const actorName = clampStr(params.actor.displayName, VALIDATION_LIMITS.STAFF_NAME_MAX);

    const CHUNK_SIZE = 400;
    for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
      const chunk = entries.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const ref = doc(db, 'medicines', item.id);
        if (existingIds.has(item.id)) {
          batch.update(ref, {
            name: item.name,
            strength: item.strength,
            dosageForm: item.dosageForm,
            defaultRoute: item.defaultRoute,
            isActive: true,
            updatedByUid: params.actor.uid,
            updatedByName: actorName,
            updatedAt: serverTimestamp(),
          });
          updatedCount += 1;
        } else {
          batch.set(ref, {
            id: item.id,
            name: item.name,
            strength: item.strength,
            dosageForm: item.dosageForm,
            defaultRoute: item.defaultRoute,
            isActive: true,
            createdByUid: params.actor.uid,
            createdByName: actorName,
            createdAt: serverTimestamp(),
            updatedByUid: params.actor.uid,
            updatedByName: actorName,
            updatedAt: serverTimestamp(),
          });
          createdCount += 1;
        }
      }
      await batch.commit();
    }

    if (entries.length > 0) {
      await setDoc(
        doc(collection(db, 'auditLogs')),
        buildAuditEntryPayload({
          entityType: 'medicine',
          entityId: 'bulk-upload',
          patientUhid: '',
          action: 'created',
          actorUid: params.actor.uid,
          actorName: params.actor.displayName,
          actorRole: params.actor.role,
          summary: `Imported ${entries.length} medicines from ${clampStr(params.sourceFileName, 80)} (${createdCount} new, ${updatedCount} updated)`,
          changes: [`file: ${clampStr(params.sourceFileName, 120)}`, `total: ${entries.length}`],
        })
      );
    }

    return { createdCount, updatedCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Audit Logs
// ---------------------------------------------------------------------------

export async function listAuditLogs(params: {
  role: StaffRole;
  entityId?: string;
  patientUhid?: string;
  max?: number;
}): Promise<AuditLog[]> {
  const path = 'auditLogs';
  const max = params.max ?? 100;
  try {
    const q =
      params.role === 'pharmacy' || params.role === 'pharmacy_incharge'
        ? query(
            collection(db, 'auditLogs'),
            where('entityType', 'in', ['patient', 'prescription', 'medicine']),
            limit(max)
          )
        : params.role === 'reception'
          ? query(collection(db, 'auditLogs'), where('entityType', '==', 'patient'), limit(max))
          : query(collection(db, 'auditLogs'), orderBy('timestamp', 'desc'), limit(max));
    const snap = await getDocs(q);
    let logs = snap.docs
      .map((d) => mapAuditLog(d.id, d.data()))
      .sort((a, b) => (b.timestamp?.getTime() || 0) - (a.timestamp?.getTime() || 0));

    if (params.entityId) {
      logs = logs.filter((l) => l.entityId === params.entityId);
    }
    if (params.patientUhid) {
      const targetUhid = normalizeUhid(params.patientUhid);
      logs = logs.filter((l) => l.patientUhid === targetUhid);
    }
    return logs;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------------------------------------------------------------------------
// Fictitious Clinic Sample Data Seeder (Explicit User Action Only)
// ---------------------------------------------------------------------------

export async function seedSampleClinicData(actor: StaffMember): Promise<number> {
  if (actor.role !== 'doctor') {
    throw new Error('Switch to Doctor role to load sample patient records, clinical notes, and prescriptions.');
  }

  const samples: Array<{
    uhid: string;
    patientName: string;
    age: string;
    sex: PatientSex;
    notes: Array<{ daysAgo: number; findings: string; plan: string; followUpAdvice: string }>;
    medicines: MedicineItem[];
  }> = [
    {
      uhid: 'UHID-240819',
      patientName: 'Aarav Kulkarni',
      age: '42 yrs',
      sex: 'Male',
      notes: [
        {
          daysAgo: 14,
          findings: 'Persistent dry cough for 6 days, afebrile, BP 126/82 mmHg, chest clear on auscultation.',
          plan: 'Rule out post-viral bronchial hyperreactivity. Advise warm saline gargles and steam inhalation.',
          followUpAdvice: 'Return in 10 days if cough persists or if fever develops.',
        },
        {
          daysAgo: 0,
          findings: 'Cough frequency reduced by 70%. Mild nocturnal wheeze resolved. SpO2 99% on room air.',
          plan: 'Continue supportive hydration; initiate short-course bronchodilator if occasional chest tightness recurs.',
          followUpAdvice: 'Follow up in 3 weeks or sooner if shortness of breath occurs.',
        },
      ],
      medicines: [
        {
          name: 'Amoxicillin + Clavulanic Acid',
          strength: '625 mg',
          dosageForm: 'Tablet',
          dose: '1 tablet',
          route: 'Oral',
          frequency: 'Twice daily (BD)',
          duration: '5 days',
          quantity: '10 tablets',
          instructions: 'Take after meals; complete full course.',
        },
        {
          name: 'Dextromethorphan + Chlorpheniramine',
          strength: '10 mg / 4 mg per 5 ml',
          dosageForm: 'Syrup',
          dose: '5 ml',
          route: 'Oral',
          frequency: 'At bedtime (HS)',
          duration: '5 days',
          quantity: '1 bottle (100 ml)',
          instructions: 'Shake well before use. May cause mild drowsiness.',
        },
      ],
    },
    {
      uhid: 'UHID-240902',
      patientName: 'Meera Deshmukh',
      age: '58 yrs',
      sex: 'Female',
      notes: [
        {
          daysAgo: 5,
          findings: 'Routine hypertension & glycemic review. Home BP average 132/84 mmHg; fasting glucose 118 mg/dL.',
          plan: 'Maintain current antihypertensive and metformin regimen. Reinforce low-sodium diet and 30-min daily walk.',
          followUpAdvice: 'Repeat HbA1c and lipid panel in 8 weeks.',
        },
      ],
      medicines: [
        {
          name: 'Telmisartan',
          strength: '40 mg',
          dosageForm: 'Tablet',
          dose: '1 tablet',
          route: 'Oral',
          frequency: 'Once daily (OD)',
          duration: '30 days',
          quantity: '30 tablets',
          instructions: 'Take every morning at the same time.',
        },
        {
          name: 'Metformin Sustained Release',
          strength: '500 mg',
          dosageForm: 'Tablet',
          dose: '1 tablet',
          route: 'Oral',
          frequency: 'Once daily (OD)',
          duration: '30 days',
          quantity: '30 tablets',
          instructions: 'Take immediately after dinner.',
        },
      ],
    },
    {
      uhid: 'UHID-241015',
      patientName: 'Rohan Nair',
      age: '29 yrs',
      sex: 'Male',
      notes: [
        {
          daysAgo: 1,
          findings: 'Acute right ankle inversion sprain during recreational badminton. Mild lateral malleolus swelling, able to bear weight.',
          plan: 'Rest, ice compression, elevation for 48 hours. Short course oral analgesic for pain control.',
          followUpAdvice: 'Review in 7 days for ankle stability reassessment.',
        },
      ],
      medicines: [
        {
          name: 'Paracetamol',
          strength: '650 mg',
          dosageForm: 'Tablet',
          dose: '1 tablet',
          route: 'Oral',
          frequency: 'Three times daily (TDS)',
          duration: '4 days',
          quantity: '12 tablets',
          instructions: 'Take after food if pain persists; max 3 tablets in 24 hours.',
        },
        {
          name: 'Diclofenac Diethylamine',
          strength: '1.16% w/w',
          dosageForm: 'Gel',
          dose: 'Thin layer (2 g)',
          route: 'Topical',
          frequency: 'Twice daily (BD)',
          duration: '7 days',
          quantity: '1 tube (30 g)',
          instructions: 'Apply gently over right lateral ankle; avoid broken skin.',
        },
      ],
    },
  ];

  let createdCount = 0;
  for (const sample of samples) {
    const existing = await getPatientByUhid(sample.uhid);
    if (existing) continue;

    const patient = await createPatient({
      uhid: sample.uhid,
      patientName: sample.patientName,
      age: sample.age,
      sex: sample.sex,
      actor,
    });
    createdCount += 1;

    let latestNoteId = '';
    for (const note of sample.notes) {
      const visitAt = new Date(Date.now() - note.daysAgo * 24 * 60 * 60 * 1000);
      const createdNote = await createClinicalNote({
        patient,
        visitAt,
        findings: note.findings,
        plan: note.plan,
        followUpAdvice: note.followUpAdvice,
        actor,
      });
      latestNoteId = createdNote.id;
    }

    await createPrescription({
      patient,
      prescribedAt: new Date(),
      medicines: sample.medicines,
      linkedNoteId: latestNoteId,
      actor,
    });
  }

  return createdCount;
}
