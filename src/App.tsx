import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { Link2 } from 'lucide-react';
import { DashboardTab } from './components/DashboardTab';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SurveyForm } from './components/SurveyForm';
import { DEFAULT_SCHOOL_LOGO } from './constants/indicators';
import {
  auth,
  googleProvider,
  PRIMARY_ADMIN_EMAIL,
  testConnection,
} from './firebase';
import {
  checkIsExtraAdmin,
  fetchSchoolSetting,
  subscribeResponses,
} from './services/surveyService';
import { SurveyResponse } from './types/survey';

type ActiveTab = 'form' | 'dashboard';

interface ToastState {
  message: string;
  variant: 'success' | 'error';
}

function AppContent() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('form');
  const [schoolLogo, setSchoolLogo] = useState<string>(DEFAULT_SCHOOL_LOGO);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [responses, setResponses] = useState<SurveyResponse[]>([]);
  const [responsesLoading, setResponsesLoading] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, variant: 'success' | 'error' = 'success') => {
    setToast({ message, variant });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Startup connection check & public school logo fetch
  useEffect(() => {
    testConnection();
    fetchSchoolSetting()
      .then((setting) => {
        if (setting.logoData) {
          setSchoolLogo(setting.logoData);
        }
      })
      .catch(() => {
        // Keep default logo if initial read fails
      });
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser && currentUser.emailVerified) {
        const isPrimary =
          currentUser.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();
        if (isPrimary) {
          setIsAdmin(true);
        } else {
          const extra = await checkIsExtraAdmin(currentUser.uid);
          setIsAdmin(extra);
        }
      } else {
        setIsAdmin(false);
      }
      setAuthLoading(false);
    });
    return unsubscribe;
  }, []);

  // Live Firestore listener gated strictly on auth readiness and verified admin role
  useEffect(() => {
    if (authLoading || !user || !isAdmin) {
      setResponses([]);
      setResponsesLoading(false);
      return;
    }

    setResponsesLoading(true);
    const unsubscribe = subscribeResponses(
      (items) => {
        setResponses(items);
        setResponsesLoading(false);
      },
      (err) => {
        setResponsesLoading(false);
        showToast(err.message || 'Gagal memuat data Firestore.', 'error');
      }
    );
    return unsubscribe;
  }, [authLoading, user, isAdmin, showToast]);

  const handleAdminLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Berhasil masuk sebagai Admin.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login dibatalkan atau gagal.';
      showToast(msg, 'error');
    }
  };

  const handleAdminLogout = async () => {
    try {
      await signOut(auth);
      setActiveTab('form');
      showToast('Dashboard dikunci dan sesi Admin ditutup.');
    } catch {
      showToast('Gagal keluar dari sesi Admin.', 'error');
    }
  };

  const handleCopyShareLink = async () => {
    const url = window.location.origin;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Link survei berhasil disalin ke clipboard.');
    } catch {
      showToast(`Salin tautan berikut: ${url}`);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Three-Zone Top Navigation Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('form')}
            className="flex items-center gap-2.5 text-left cursor-pointer whitespace-nowrap shrink-0"
          >
            <img
              id="school-logo"
              src={schoolLogo}
              alt="Logo SDN Bendunganjati"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-contain shrink-0"
            />
            <span className="font-display text-base sm:text-lg font-extrabold tracking-tight text-blue-950 whitespace-nowrap shrink-0">
              SDN Bendunganjati
            </span>
          </button>

          {/* Zone 2: Clean text navigation */}
          <nav className="flex items-center gap-6 text-sm font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('form')}
              className={`py-1 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'form'
                  ? 'border-blue-900 text-blue-950'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              Isi Survei
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className={`py-1 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'dashboard'
                  ? 'border-blue-900 text-blue-950'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              Dashboard Analisis
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="hidden sm:flex items-center shrink-0">
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-900 text-white text-xs font-bold hover:bg-blue-950 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Link2 className="w-3.5 h-3.5" />
              Bagikan Survei
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'form' ? (
          <SurveyForm schoolLogo={schoolLogo} onShowToast={showToast} />
        ) : (
          <DashboardTab
            user={user}
            isAdmin={isAdmin}
            authLoading={authLoading}
            responses={responses}
            responsesLoading={responsesLoading}
            schoolLogo={schoolLogo}
            onSchoolLogoChange={setSchoolLogo}
            onAdminLogin={handleAdminLogin}
            onAdminLogout={handleAdminLogout}
            onCopyShareLink={handleCopyShareLink}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 px-4 sm:px-6 no-print">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>Survei Kepuasan Masyarakat (SKM) · SDN Bendunganjati</span>
          <span>Data tersimpan aman di Firebase Firestore</span>
        </div>
      </footer>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-bold no-print transition-opacity ${
            toast.variant === 'error'
              ? 'bg-rose-900 text-white border-rose-800'
              : 'bg-blue-950 text-white border-blue-900'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
