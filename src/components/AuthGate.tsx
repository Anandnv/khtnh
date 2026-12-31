import { useState } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { KeyRound, LogOut, ShieldAlert, UserCheck } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { createStaffProfile } from '../services/clinicService';
import { ADMIN_EMAIL, roleLabel, type StaffInvite, type StaffMember, type StaffRole, VALIDATION_LIMITS } from '../types/clinic';
import { TnhLogo } from './TnhLogo';

interface AuthGateProps {
  user: User | null;
  authReady: boolean;
  staff: StaffMember | null;
  invite: StaffInvite | null;
  loadingStaff: boolean;
  onStaffActivated: (staff: StaffMember) => void;
}

export function AuthGate({
  user,
  authReady,
  staff,
  invite,
  loadingStaff,
  onStaffActivated,
}: AuthGateProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Admin onboarding state
  const [displayName, setDisplayName] = useState(user?.displayName || 'Dr. Clinic Lead');
  const [role, setRole] = useState<StaffRole>('doctor');
  const [regNo, setRegNo] = useState('MCI-2026-4812');
  const [activating, setActivating] = useState(false);

  const isAdminUser =
    Boolean(user?.emailVerified) &&
    (user?.email || '').toLowerCase() === ADMIN_EMAIL;

  async function handleGoogleSignIn() {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setSigningIn(false);
    }
  }

  async function handleAdminSetup(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !user.email) return;
    if (displayName.trim().length < VALIDATION_LIMITS.NAME_MIN) {
      setAuthError('Please enter your full staff display name.');
      return;
    }
    if (role === 'doctor' && regNo.trim().length < 2) {
      setAuthError('Medical registration number is required for Doctor role.');
      return;
    }
    setAuthError(null);
    setActivating(true);
    try {
      const created = await createStaffProfile({
        uid: user.uid,
        displayName: displayName.trim(),
        email: user.email,
        role,
        registrationNumber: role === 'doctor' ? regNo.trim() : '',
      });
      onStaffActivated(created);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to create staff profile.');
    } finally {
      setActivating(false);
    }
  }

  async function handleClaimInvite() {
    if (!user || !user.email || !invite) return;
    setAuthError(null);
    setActivating(true);
    try {
      const created = await createStaffProfile({
        uid: user.uid,
        displayName: invite.displayName || user.displayName || user.email,
        email: user.email,
        role: invite.role,
        registrationNumber: invite.registrationNumber,
      });
      onStaffActivated(created);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to activate invited profile.');
    } finally {
      setActivating(false);
    }
  }

  if (!authReady || loadingStaff) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-lg px-8 py-6 text-sm text-slate-600">
          Verifying clinic credentials...
        </div>
      </div>
    );
  }

  // Not signed in
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <TnhLogo size={32} />
              <span className="font-display text-xl font-bold tracking-tight text-slate-900">
                Tirur Nursing Home
              </span>
            </div>
            <h1 className="text-lg font-semibold text-slate-900">
              Prescription &amp; Clinical Notes Portal
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Dr. K. Alikutty Road, Tirur, Malappuram, PIN 676101 · Phone: +91 9847 45 55 05
            </p>
            <p className="text-sm text-slate-600 leading-relaxed">
              Independent outpatient workstation for HMIS UHID patient lookup, dated
              clinical documentation, and pharmacy prescription fulfillment.
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleGoogleSignIn()}
            className="w-full py-2.5 px-4 bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-medium rounded-md transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <KeyRound className="w-4 h-4" />
            {signingIn ? 'Signing in...' : 'Sign in with Clinic Google Account'}
          </button>

            <div className="text-xs text-slate-500 space-y-1">
              <div>Role-restricted access: Doctor, Reception, Pharmacy In-Charge &amp; Pharmacy Staff</div>
              <div>UHIDs are issued by the clinic HMIS and verified prior to saving.</div>
            </div>
        </div>
      </div>
    );
  }

  // Email not verified
  if (!user.emailVerified) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-8 space-y-4">
          <div className="flex items-center gap-2 text-amber-700">
            <ShieldAlert className="w-5 h-5" />
            <h2 className="text-base font-semibold text-slate-900">
              Verified Email Required
            </h2>
          </div>
          <p className="text-sm text-slate-600">
            Your signed-in account ({user.email}) must have a verified email address to
            access clinic records.
          </p>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // Deactivated staff account
  if (staff && !staff.isActive) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-8 space-y-4">
          <div className="flex items-center gap-2 text-red-700">
            <ShieldAlert className="w-5 h-5" />
            <h2 className="text-base font-semibold text-slate-900">
              Staff Access Deactivated
            </h2>
          </div>
          <p className="text-sm text-slate-600">
            Access for <span className="font-mono">{staff.email}</span> is currently
            inactive. Contact the clinic administrator to restore permissions.
          </p>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // Admin first-time setup
  if (!staff && isAdminUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-lg p-8 space-y-6">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h1 className="text-lg font-semibold text-slate-900">
                Complete Clinic Administrator Setup
              </h1>
              <p className="mt-1 text-xs text-slate-500 font-mono">
                Signed in as {user.email}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="text-xs text-slate-600 hover:text-slate-900 flex items-center gap-1 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>

          {authError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
              {authError}
            </div>
          )}

          <form onSubmit={(e) => void handleAdminSetup(e)} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Clinician / Staff Display Name
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={VALIDATION_LIMITS.STAFF_NAME_MAX}
                placeholder="e.g. Dr. Ananya Verma"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Initial Workspace Role
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1 bg-slate-100 rounded-md">
                <button
                  type="button"
                  onClick={() => setRole('doctor')}
                  className={`py-2 px-3 text-xs font-medium rounded transition-colors ${
                    role === 'doctor'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Doctor
                </button>
                <button
                  type="button"
                  onClick={() => setRole('reception')}
                  className={`py-2 px-3 text-xs font-medium rounded transition-colors ${
                    role === 'reception'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Reception
                </button>
                <button
                  type="button"
                  onClick={() => setRole('pharmacy_incharge')}
                  className={`py-2 px-3 text-xs font-medium rounded transition-colors ${
                    role === 'pharmacy_incharge'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pharmacy In-Charge
                </button>
                <button
                  type="button"
                  onClick={() => setRole('pharmacy')}
                  className={`py-2 px-3 text-xs font-medium rounded transition-colors ${
                    role === 'pharmacy'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pharmacy Staff
                </button>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                As clinic administrator, you can switch roles or authorize additional
                doctors, receptionists, and pharmacy staff from Staff Access at any time.
              </p>
            </div>

            {role === 'doctor' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Medical Registration Number
                </label>
                <input
                  type="text"
                  required
                  value={regNo}
                  onChange={(e) => setRegNo(e.target.value)}
                  maxLength={VALIDATION_LIMITS.REG_NO_MAX}
                  placeholder="e.g. MCI-2026-4812"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={activating}
              className="w-full py-2.5 px-4 bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-medium rounded-md transition-colors"
            >
              {activating ? 'Activating Profile...' : 'Enter Clinic Workspace'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Invited staff activation
  if (!staff && invite) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-8 space-y-5">
          <div className="flex items-center gap-2.5 text-teal-700">
            <UserCheck className="w-5 h-5" />
            <h1 className="text-lg font-semibold text-slate-900">
              Activate Authorized Staff Profile
            </h1>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-1.5 text-sm">
            <div className="font-semibold text-slate-900">{invite.displayName}</div>
            <div className="text-xs text-slate-600 font-mono">{invite.email}</div>
            <div className="text-xs text-slate-700 pt-1">
              Assigned Role:{' '}
              <span className="font-semibold">
                {roleLabel(invite.role)}
              </span>
              {invite.role === 'doctor' && invite.registrationNumber && (
                <>
                  {' '}
                  · Reg. No:{' '}
                  <span className="font-mono">{invite.registrationNumber}</span>
                </>
              )}
            </div>
          </div>

          {authError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
              {authError}
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={activating}
              onClick={() => void handleClaimInvite()}
              className="flex-1 py-2.5 px-4 bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-medium rounded-md transition-colors"
            >
              {activating ? 'Activating...' : 'Activate Account'}
            </button>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="py-2.5 px-4 text-sm font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Signed in but not invited
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-8 space-y-4">
        <div className="flex items-center gap-2 text-amber-700">
          <ShieldAlert className="w-5 h-5" />
          <h2 className="text-base font-semibold text-slate-900">
            Clinic Authorization Required
          </h2>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          Your account (<span className="font-mono text-slate-900">{user.email}</span>)
          does not yet have an assigned Doctor, Reception, or Pharmacy role. For patient safety,
          staff roles cannot be self-assigned. Ask your clinic administrator to add
          your email in Staff Access Management.
        </p>
        <button
          type="button"
          onClick={() => void signOut(auth)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
}
