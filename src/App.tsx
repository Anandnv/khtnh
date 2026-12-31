import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  FileSpreadsheet,
  History,
  LogOut,
  Pill,
  Shield,
  Stethoscope,
  UserPlus,
  Users,
} from 'lucide-react';
import { AuditHistoryView } from './components/AuditHistoryView';
import { AuthGate } from './components/AuthGate';
import { DoctorWorkspace } from './components/DoctorWorkspace';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MedicineCatalogView } from './components/MedicineCatalogView';
import { PharmacyWorkspace } from './components/PharmacyWorkspace';
import { ReceptionWorkspace } from './components/ReceptionWorkspace';
import { StaffManagementView } from './components/StaffManagementView';
import { TnhLogo } from './components/TnhLogo';
import { auth } from './firebase';
import { getStaffInvite, getStaffProfile } from './services/clinicService';
import { ADMIN_EMAIL, roleLabel, type StaffInvite, type StaffMember } from './types/clinic';

type NavSection = 'workspace' | 'medicines' | 'audit' | 'staff';

function ClinicShell() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [staff, setStaff] = useState<StaffMember | null>(null);
  const [invite, setInvite] = useState<StaffInvite | null>(null);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [staffLoadError, setStaffLoadError] = useState<Error | null>(null);

  const [navSection, setNavSection] = useState<NavSection>('workspace');
  const [refreshSignal, setRefreshSignal] = useState(0);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser || !firebaseUser.emailVerified) {
        setStaff(null);
        setInvite(null);
        setLoadingStaff(false);
        return;
      }

      setLoadingStaff(true);
      setStaffLoadError(null);
      try {
        const profile = await getStaffProfile(firebaseUser.uid);
        setStaff(profile);
        if (profile?.role === 'pharmacy_incharge') {
          setNavSection('medicines');
        }
        if (!profile && firebaseUser.email) {
          const inv = await getStaffInvite(firebaseUser.email);
          setInvite(inv);
        } else {
          setInvite(null);
        }
      } catch (err) {
        setStaffLoadError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        setLoadingStaff(false);
      }
    });
    return unsubscribe;
  }, []);

  if (staffLoadError) {
    throw staffLoadError;
  }

  if (!authReady || !user || !user.emailVerified || !staff || !staff.isActive) {
    return (
      <AuthGate
        user={user}
        authReady={authReady}
        staff={staff}
        invite={invite}
        loadingStaff={loadingStaff}
        onStaffActivated={(activated) => {
          setStaff(activated);
          setInvite(null);
          setNavSection(activated.role === 'pharmacy_incharge' ? 'medicines' : 'workspace');
        }}
      />
    );
  }

  const isAdmin = (user.email || '').toLowerCase() === ADMIN_EMAIL;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Left Workspace Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col justify-between shrink-0 no-print">
        <div>
          <div className="h-14 px-5 border-b border-slate-200 flex items-center gap-2.5">
            <TnhLogo size={24} />
            <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
              Tirur Nursing Home
            </span>
          </div>

          <nav className="p-3 space-y-1">
            {staff.role === 'pharmacy_incharge' && (
              <button
                type="button"
                onClick={() => setNavSection('medicines')}
                className={`w-full px-3 py-2 text-sm font-medium rounded-md flex items-center gap-2.5 transition-colors whitespace-nowrap ${
                  navSection === 'medicines'
                    ? 'bg-teal-50 text-teal-900'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                Medicine Catalog
              </button>
            )}

            <button
              type="button"
              onClick={() => setNavSection('workspace')}
              className={`w-full px-3 py-2 text-sm font-medium rounded-md flex items-center gap-2.5 transition-colors whitespace-nowrap ${
                navSection === 'workspace'
                  ? 'bg-teal-50 text-teal-900'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {staff.role === 'doctor' ? (
                <>
                  <Stethoscope className="w-4 h-4 shrink-0" />
                  Patient Consultation
                </>
              ) : staff.role === 'reception' ? (
                <>
                  <UserPlus className="w-4 h-4 shrink-0" />
                  Patient Registration
                </>
              ) : (
                <>
                  <Pill className="w-4 h-4 shrink-0" />
                  Pharmacy Print Queue
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setNavSection('audit')}
              className={`w-full px-3 py-2 text-sm font-medium rounded-md flex items-center gap-2.5 transition-colors whitespace-nowrap ${
                navSection === 'audit'
                  ? 'bg-teal-50 text-teal-900'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <History className="w-4 h-4 shrink-0" />
              Audit History
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setNavSection('staff')}
                className={`w-full px-3 py-2 text-sm font-medium rounded-md flex items-center gap-2.5 transition-colors whitespace-nowrap ${
                  navSection === 'staff'
                    ? 'bg-teal-50 text-teal-900'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Users className="w-4 h-4 shrink-0" />
                Staff Access &amp; Roles
              </button>
            )}
          </nav>
        </div>

        {/* Staff Identity Footer */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="space-y-0.5 text-xs">
            <div className="font-semibold text-slate-900 truncate">
              {staff.displayName}
            </div>
            <div className="text-slate-600">
              {roleLabel(staff.role)}
              {staff.role === 'doctor' && staff.registrationNumber
                ? ` · ${staff.registrationNumber}`
                : ''}
            </div>
            <div className="text-slate-400 font-mono truncate">{staff.email}</div>
          </div>

          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8 shrink-0 no-print">
          <div className="text-sm text-slate-600 whitespace-nowrap truncate">
            <span className="font-medium text-slate-900">
              {staff.role === 'doctor'
                ? 'Doctor Workstation'
                : staff.role === 'reception'
                  ? 'Reception Desk'
                  : staff.role === 'pharmacy_incharge'
                    ? 'Pharmacy In-Charge'
                    : 'Pharmacy Fulfillment'}
            </span>
            <span className="mx-2 text-slate-300">/</span>
            <span>
              {navSection === 'medicines'
                ? 'Medicine Catalog & Excel Upload'
                : navSection === 'workspace'
                  ? staff.role === 'doctor'
                    ? 'UHID Lookup, Clinical Notes & Prescriptions'
                    : staff.role === 'reception'
                      ? 'Patient Registration & Demographics'
                      : 'Waiting to Print & Dispensing Queue'
                  : navSection === 'audit'
                    ? 'Audit History'
                    : 'Staff Access & Role Management'}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600 shrink-0">
            <Shield className="w-3.5 h-3.5 text-teal-700" />
            <span>
              {staff.role === 'doctor'
                ? 'Doctor Permissions'
                : staff.role === 'reception'
                  ? 'Reception Permissions (Clinical Notes & Rx Restricted)'
                  : staff.role === 'pharmacy_incharge'
                    ? 'Pharmacy In-Charge Permissions (Notes Restricted)'
                    : 'Pharmacy Permissions (Notes Restricted)'}
            </span>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-[1320px] w-full mx-auto">
          {navSection === 'medicines' && staff.role === 'pharmacy_incharge' && (
            <MedicineCatalogView staff={staff} />
          )}

          {navSection === 'workspace' && staff.role === 'doctor' && (
            <DoctorWorkspace staff={staff} refreshSignal={refreshSignal} />
          )}

          {navSection === 'workspace' && staff.role === 'reception' && (
            <ReceptionWorkspace staff={staff} />
          )}

          {navSection === 'workspace' &&
            (staff.role === 'pharmacy' || staff.role === 'pharmacy_incharge') && (
              <PharmacyWorkspace staff={staff} refreshSignal={refreshSignal} />
            )}

          {navSection === 'audit' && <AuditHistoryView staff={staff} />}

          {navSection === 'staff' && isAdmin && (
            <StaffManagementView
              staff={staff}
              onStaffUpdated={(updated) => {
                setStaff(updated);
                setNavSection(updated.role === 'pharmacy_incharge' ? 'medicines' : 'workspace');
                setRefreshSignal((s) => s + 1);
              }}
              onDataSeeded={() => {
                setRefreshSignal((s) => s + 1);
                setNavSection('workspace');
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ClinicShell />
    </ErrorBoundary>
  );
}
