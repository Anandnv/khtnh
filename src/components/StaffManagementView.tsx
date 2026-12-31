import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Database, Trash2, UserPlus } from 'lucide-react';
import {
  adminUpdateStaffMember,
  deleteStaffInvite,
  getStaffProfile,
  listStaffInvites,
  listStaffMembers,
  seedSampleClinicData,
  upsertStaffInvite,
} from '../services/clinicService';
import {
  roleLabel,
  type StaffInvite,
  type StaffMember,
  type StaffRole,
  VALIDATION_LIMITS,
} from '../types/clinic';

interface StaffManagementViewProps {
  staff: StaffMember;
  onStaffUpdated: (updated: StaffMember) => void;
  onDataSeeded: () => void;
}

export function StaffManagementView({
  staff,
  onStaffUpdated,
  onDataSeeded,
}: StaffManagementViewProps) {
  const [members, setMembers] = useState<StaffMember[]>([]);
  const [invites, setInvites] = useState<StaffInvite[]>([]);
  const [loading, setLoading] = useState(true);

  // Admin role switch state
  const [myRole, setMyRole] = useState<StaffRole>(staff.role);
  const [myRegNo, setMyRegNo] = useState(staff.registrationNumber || 'MCI-2026-4812');
  const [myDisplayName, setMyDisplayName] = useState(staff.displayName);
  const [savingRole, setSavingRole] = useState(false);

  // Invite form state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<StaffRole>('doctor');
  const [inviteRegNo, setInviteRegNo] = useState('');
  const [inviting, setInviting] = useState(false);

  // Sample data seeder state
  const [seeding, setSeeding] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    try {
      const [m, i] = await Promise.all([listStaffMembers(), listStaffInvites()]);
      setMembers(m);
      setInvites(i);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  async function handleSaveMyRole(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    if (myRole === 'doctor' && myRegNo.trim().length < 2) {
      setErrorMsg('Medical registration number is required for Doctor role.');
      return;
    }
    setSavingRole(true);
    try {
      await adminUpdateStaffMember({
        targetUid: staff.uid,
        displayName: myDisplayName,
        role: myRole,
        registrationNumber: myRole === 'doctor' ? myRegNo : '',
        isActive: true,
        actor: staff,
      });
      const updated = await getStaffProfile(staff.uid);
      if (updated) onStaffUpdated(updated);
      await loadDirectory();
      setFeedback(
        `Active workspace role switched to ${roleLabel(myRole)}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update role.');
    } finally {
      setSavingRole(false);
    }
  }

  async function handleAddInvite(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    if (!inviteEmail.trim().includes('@')) {
      setErrorMsg('Enter a valid clinic staff email address.');
      return;
    }
    if (inviteRole === 'doctor' && inviteRegNo.trim().length < 2) {
      setErrorMsg('Medical registration number is required when inviting a Doctor.');
      return;
    }
    setInviting(true);
    try {
      await upsertStaffInvite({
        email: inviteEmail,
        displayName: inviteName,
        role: inviteRole,
        registrationNumber: inviteRole === 'doctor' ? inviteRegNo : '',
        actor: staff,
      });
      setInviteEmail('');
      setInviteName('');
      setInviteRegNo('');
      await loadDirectory();
      setFeedback('Pre-authorized clinic staff invite saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save staff invite.');
    } finally {
      setInviting(false);
    }
  }

  async function handleSeedSampleData() {
    setErrorMsg(null);
    setFeedback(null);
    setSeeding(true);
    try {
      const count = await seedSampleClinicData(staff);
      onDataSeeded();
      setFeedback(
        count > 0
          ? `Loaded ${count} fictitious sample patient record${count === 1 ? '' : 's'} with dated clinical notes and prescriptions.`
          : 'Sample fictitious patient records are already present in Firestore.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load sample data.');
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="space-y-6 no-print">
      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-md px-4 py-3 flex items-center gap-2.5 text-sm text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Administrator Role Switcher */}
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Active Clinic Role &amp; Credentials
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Switch between Doctor, Reception, Pharmacy In-Charge, and Pharmacy Staff workspaces.
              Security rules enforce role boundaries immediately on every read and write.
            </p>
          </div>

          <form onSubmit={(e) => void handleSaveMyRole(e)} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Display Name
              </label>
              <input
                type="text"
                required
                value={myDisplayName}
                onChange={(e) => setMyDisplayName(e.target.value)}
                maxLength={VALIDATION_LIMITS.STAFF_NAME_MAX}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Workspace Role
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1 bg-slate-100 rounded-md">
                <button
                  type="button"
                  onClick={() => setMyRole('doctor')}
                  className={`py-2 px-3 text-xs font-medium rounded transition-colors ${
                    myRole === 'doctor'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Doctor
                </button>
                <button
                  type="button"
                  onClick={() => setMyRole('reception')}
                  className={`py-2 px-3 text-xs font-medium rounded transition-colors ${
                    myRole === 'reception'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Reception
                </button>
                <button
                  type="button"
                  onClick={() => setMyRole('pharmacy_incharge')}
                  className={`py-2 px-3 text-xs font-medium rounded transition-colors ${
                    myRole === 'pharmacy_incharge'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pharmacy In-Charge
                </button>
                <button
                  type="button"
                  onClick={() => setMyRole('pharmacy')}
                  className={`py-2 px-3 text-xs font-medium rounded transition-colors ${
                    myRole === 'pharmacy'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pharmacy Staff
                </button>
              </div>
            </div>

            {myRole === 'doctor' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Doctor Registration Number
                </label>
                <input
                  type="text"
                  required
                  value={myRegNo}
                  onChange={(e) => setMyRegNo(e.target.value)}
                  maxLength={VALIDATION_LIMITS.REG_NO_MAX}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={savingRole}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md"
            >
              {savingRole ? 'Updating...' : 'Apply Role Change'}
            </button>
          </form>
        </section>

        {/* Fictitious Sample Data Loader */}
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-teal-800">
              <Database className="w-4 h-4" />
              <h2 className="text-base font-semibold text-slate-900">
                Fictitious Sample Clinic Data
              </h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Populate 3 fictitious clinic patients (HMIS UHIDs{' '}
              <span className="font-mono">UHID-240819</span>,{' '}
              <span className="font-mono">UHID-240902</span>,{' '}
              <span className="font-mono">UHID-241015</span>) with dated clinical notes
              and prescriptions waiting to be printed by Pharmacy Staff.
            </p>
            {staff.role !== 'doctor' && (
              <p className="text-xs text-amber-700">
                Switch your active role to Doctor first so Firestore allows creating sample
                clinical notes and prescriptions.
              </p>
            )}
          </div>

          <div>
            <button
              type="button"
              disabled={seeding || staff.role !== 'doctor'}
              onClick={() => void handleSeedSampleData()}
              className="px-4 py-2 text-sm font-medium text-teal-800 border border-teal-300 hover:bg-teal-50 disabled:opacity-45 disabled:cursor-not-allowed rounded-md"
            >
              {seeding ? 'Loading Sample Records...' : 'Load Fictitious Sample Data'}
            </button>
          </div>
        </section>
      </div>

      {/* Pre-authorize Clinic Staff */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-teal-700" />
          <h2 className="text-base font-semibold text-slate-900">
            Authorize Doctor, Reception, Pharmacy In-Charge, or Pharmacy Staff by Email
          </h2>
        </div>

        <form onSubmit={(e) => void handleAddInvite(e)} className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Google Email *
            </label>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="clinician@clinic.org"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Staff Name *
            </label>
            <input
              type="text"
              required
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Dr. Kavita Rao"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Role *
            </label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as StaffRole)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="doctor">Doctor</option>
              <option value="reception">Reception</option>
              <option value="pharmacy_incharge">Pharmacy In-Charge</option>
              <option value="pharmacy">Pharmacy Staff</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {inviteRole === 'doctor' ? 'Reg. Number *' : 'License / ID (Optional)'}
            </label>
            <input
              type="text"
              required={inviteRole === 'doctor'}
              value={inviteRegNo}
              onChange={(e) => setInviteRegNo(e.target.value)}
              placeholder={inviteRole === 'doctor' ? 'MCI-2026-9910' : 'PHARM-04'}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
            />
          </div>
          <button
            type="submit"
            disabled={inviting}
            className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md whitespace-nowrap"
          >
            {inviting ? 'Saving...' : 'Authorize Email'}
          </button>
        </form>

        {!loading && invites.length > 0 && (
          <div className="pt-3 border-t border-slate-200">
            <h3 className="text-xs font-semibold text-slate-600 mb-2">
              Pending Pre-Authorized Staff Invites
            </h3>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
              {invites.map((inv) => (
                <div
                  key={inv.email}
                  className="px-3.5 py-2.5 text-xs flex items-center justify-between gap-4"
                >
                  <div>
                    <span className="font-medium text-slate-900">{inv.displayName}</span>{' '}
                    <span className="font-mono text-slate-500">({inv.email})</span>
                    <span className="text-slate-600">
                      {' '}
                      · {inv.role === 'doctor' ? `Doctor · Reg. ${inv.registrationNumber}` : roleLabel(inv.role)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteStaffInvite(inv.email).then(loadDirectory)}
                    className="text-red-700 hover:text-red-900 flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Revoke
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Active Staff Directory */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Registered Clinic Staff ({members.length})
          </h2>
        </div>
        {loading ? (
          <div className="p-6 text-xs text-slate-500">Loading staff directory...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-4 font-semibold">Name</th>
                  <th className="py-2.5 px-4 font-semibold">Email</th>
                  <th className="py-2.5 px-4 font-semibold">Role</th>
                  <th className="py-2.5 px-4 font-semibold">Registration No.</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {members.map((m) => (
                  <tr key={m.uid}>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{m.displayName}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-600">{m.email}</td>
                    <td className="py-2.5 px-4 text-slate-800">
                      {roleLabel(m.role)}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-600">
                      {m.registrationNumber || '—'}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className={m.isActive ? 'text-emerald-700' : 'text-red-700'}>
                        {m.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
