import { useCallback, useEffect, useState } from 'react';
import { DashboardTab, KopSuratState } from './components/DashboardTab';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SurveyForm } from './components/SurveyForm';
import {
  DEFAULT_SCHOOL_LOGO,
  IndicatorMeta,
  SURVEY_INDICATORS,
} from './constants/indicators';
import { testConnection } from './firebase';
import {
  fetchSchoolSetting,
  subscribeIndicators,
  subscribeQuestions,
  subscribeResponses,
} from './services/surveyService';
import { SchoolSignatories, SurveyQuestion, SurveyResponse } from './types/survey';

type ActiveTab = 'form' | 'dashboard';

interface ToastState {
  message: string;
  variant: 'success' | 'error';
}

const ADMIN_SESSION_KEY = 'skm_admin_logged_in';

function AppContent() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('form');
  const [schoolLogo, setSchoolLogo] = useState<string>(DEFAULT_SCHOOL_LOGO);
  const [kopSurat, setKopSurat] = useState<KopSuratState>({
    dataUrl: '',
    fileName: '',
    aspectRatio: 4,
  });
  const [signatories, setSignatories] = useState<SchoolSignatories>({
    principalName: '',
    principalNip: '',
    committeeName: '',
  });
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [responses, setResponses] = useState<SurveyResponse[]>([]);
  const [responsesLoading, setResponsesLoading] = useState<boolean>(false);
  const [indicators, setIndicators] = useState<IndicatorMeta[]>(SURVEY_INDICATORS);
  const [questions, setQuestions] = useState<SurveyQuestion[]>([]);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, variant: 'success' | 'error' = 'success') => {
    setToast({ message, variant });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Startup connection check, public school logo/kop fetch, & live questionnaire subscriptions
  useEffect(() => {
    testConnection();
    fetchSchoolSetting()
      .then((setting) => {
        if (setting.logoData) {
          setSchoolLogo(setting.logoData);
        }
        if (setting.kopSuratData) {
          setKopSurat({
            dataUrl: setting.kopSuratData,
            fileName: setting.kopSuratName || 'Kop surat kustom',
            aspectRatio: setting.kopSuratRatio || 4,
          });
        }
        setSignatories({
          principalName: setting.principalName || '',
          principalNip: setting.principalNip || '',
          committeeName: setting.committeeName || '',
        });
      })
      .catch(() => {
        // Keep defaults if initial read fails
      });

    const unsubscribeIndicators = subscribeIndicators(
      (items) => setIndicators(items),
      (err) => showToast(err.message || 'Gagal memuat daftar indikator.', 'error')
    );
    const unsubscribeQuestions = subscribeQuestions(
      (items) => setQuestions(items),
      (err) => showToast(err.message || 'Gagal memuat pertanyaan tambahan.', 'error')
    );
    return () => {
      unsubscribeIndicators();
      unsubscribeQuestions();
    };
  }, [showToast]);

  // Live Firestore listener synced automatically whenever admin is logged in
  useEffect(() => {
    if (!isAdminLoggedIn) {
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
  }, [isAdminLoggedIn, showToast]);

  const handleAdminLoginSuccess = () => {
    try {
      sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
    } catch {
      // Ignore storage failures in restricted contexts
    }
    setIsAdminLoggedIn(true);
    showToast('Berhasil masuk ke Dashboard Admin.');
  };

  const handleAdminLogout = () => {
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // Ignore storage failures
    }
    setIsAdminLoggedIn(false);
    setActiveTab('form');
    showToast('Anda telah keluar (Logout) dari Dashboard Admin.');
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
      {/* Clean Header without Logout or Bagikan Survei button */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Brand wordmark */}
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

          {/* Navigation Links */}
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
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'form' ? (
          <SurveyForm
            schoolLogo={schoolLogo}
            indicators={indicators}
            questions={questions}
            onShowToast={showToast}
          />
        ) : (
          <DashboardTab
            isAdminLoggedIn={isAdminLoggedIn}
            onAdminLoginSuccess={handleAdminLoginSuccess}
            onAdminLogout={handleAdminLogout}
            responses={responses}
            responsesLoading={responsesLoading}
            indicators={indicators}
            questions={questions}
            schoolLogo={schoolLogo}
            kopSurat={kopSurat}
            signatories={signatories}
            onSchoolLogoChange={setSchoolLogo}
            onKopSuratChange={setKopSurat}
            onSignatoriesChange={setSignatories}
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
