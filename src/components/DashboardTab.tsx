import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Title,
  Tooltip,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import {
  Download,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  Image as ImageIcon,
  Link2,
  ListPlus,
  Lock,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Undo2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  calculateIkmSummary,
  DEFAULT_SCHOOL_LOGO,
  IndicatorMeta,
} from '../constants/indicators';
import {
  clearKopSurat,
  createSurveyResponse,
  deleteSurveyQuestion,
  deleteSurveyResponse,
  saveKopSurat,
  saveSchoolLogo,
  saveSchoolSignatories,
  updateSurveyResponse,
} from '../services/surveyService';
import {
  GeneralRating,
  IkmCategory,
  IndicatorKey,
  IndicatorScores,
  MAX_NIP_LENGTH,
  MAX_SIGNATORY_NAME_LENGTH,
  RESPONDENT_STATUSES,
  RespondentStatus,
  SchoolSignatories,
  STUDENT_CLASSES,
  StudentClass,
  SurveyQuestion,
  SurveyResponse,
} from '../types/survey';
import { processKopSuratFile } from '../utils/kopSuratProcessor';
import { GeneratedPdfResult, generateSkmPdfReport } from '../utils/pdfReport';
import { EditResponseModal } from './EditResponseModal';
import { QuestionManagerModal } from './QuestionManagerModal';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const DEFAULT_ADMIN_USERNAME = 'admin';
const DEFAULT_ADMIN_PASS_HASH =
  'ac9689e2272427085e35b9d3e3e8bed88cb3434828b43b86fc0596cad4c6e270';

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return '';
}

async function verifyAdminCredentials(username: string, password: string): Promise<boolean> {
  const expectedUser = (import.meta.env.VITE_ADMIN_USERNAME || DEFAULT_ADMIN_USERNAME).trim();
  if (username.trim() !== expectedUser) {
    return false;
  }
  const envPass = import.meta.env.VITE_ADMIN_PASSWORD;
  if (envPass) {
    return password === envPass;
  }
  const hash = await sha256Hex(password);
  if (hash) {
    return hash === DEFAULT_ADMIN_PASS_HASH;
  }
  return false;
}

export interface KopSuratState {
  dataUrl: string;
  fileName: string;
  aspectRatio?: number;
}

interface DashboardTabProps {
  isAdminLoggedIn: boolean;
  onAdminLoginSuccess: () => void;
  onAdminLogout: () => void;
  responses: SurveyResponse[];
  responsesLoading: boolean;
  indicators: IndicatorMeta[];
  questions: SurveyQuestion[];
  schoolLogo: string;
  kopSurat: KopSuratState;
  signatories: SchoolSignatories;
  onSchoolLogoChange: (nextLogo: string) => void;
  onKopSuratChange: (nextKop: KopSuratState) => void;
  onSignatoriesChange: (nextSignatories: SchoolSignatories) => void;
  onCopyShareLink: () => void;
  onShowToast: (message: string, variant?: 'success' | 'error') => void;
}

function getCategoryTextClass(category: IkmCategory): string {
  switch (category) {
    case 'Sangat Baik':
      return 'text-emerald-700 font-bold';
    case 'Baik':
      return 'text-blue-700 font-bold';
    case 'Kurang Baik':
      return 'text-amber-700 font-bold';
    case 'Tidak Baik':
      return 'text-rose-700 font-bold';
    default:
      return 'text-slate-500 font-medium';
  }
}

function getBarColor(ikm: number): string {
  if (ikm >= 88.31) return '#059669';
  if (ikm >= 76.61) return '#1d4ed8';
  if (ikm >= 65.0) return '#d97706';
  return '#dc2626';
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function compressLogoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak valid.'));
      img.onload = () => {
        const maxDim = 240;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const pngData = canvas.toDataURL('image/png');
        if (pngData.length <= 180000) {
          resolve(pngData);
          return;
        }
        const jpgData = canvas.toDataURL('image/jpeg', 0.82);
        resolve(jpgData);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  isAdminLoggedIn,
  onAdminLoginSuccess,
  onAdminLogout,
  responses,
  responsesLoading,
  indicators,
  questions,
  schoolLogo,
  kopSurat,
  signatories,
  onSchoolLogoChange,
  onKopSuratChange,
  onSignatoriesChange,
  onCopyShareLink,
  onShowToast,
}) => {
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const kopInputRef = useRef<HTMLInputElement | null>(null);
  const chartContainerRef = useRef<HTMLDivElement | null>(null);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [isUploadingKop, setIsUploadingKop] = useState(false);
  const [showSignatoryMenu, setShowSignatoryMenu] = useState(true);
  const [principalName, setPrincipalName] = useState(signatories.principalName);
  const [principalNip, setPrincipalNip] = useState(signatories.principalNip);
  const [committeeName, setCommitteeName] = useState(signatories.committeeName);
  const [isSavingSignatories, setIsSavingSignatories] = useState(false);

  useEffect(() => {
    setPrincipalName(signatories.principalName);
    setPrincipalNip(signatories.principalNip);
    setCommitteeName(signatories.committeeName);
  }, [signatories]);

  const [editingItem, setEditingItem] = useState<SurveyResponse | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState(false);
  const [modalInitialTab, setModalInitialTab] = useState<'custom' | 'indicators'>('custom');
  const [modalInitialInd, setModalInitialInd] = useState<IndicatorKey | null>(null);

  const [lastDeleted, setLastDeleted] = useState<SurveyResponse | null>(null);
  const [pdfPreview, setPdfPreview] = useState<GeneratedPdfResult | null>(null);

  // Filters for respondent table
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('Semua');
  const [classFilter, setClassFilter] = useState<string>('Semua');

  const summary = useMemo(
    () => calculateIkmSummary(responses, indicators),
    [responses, indicators]
  );

  const filteredResponses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return responses.filter((item) => {
      if (statusFilter !== 'Semua' && item.status !== statusFilter) return false;
      if (classFilter !== 'Semua' && item.kelas !== classFilter) return false;
      if (q) {
        const haystack =
          `${item.nama} ${item.status} ${item.kelas} ${item.penilaian_umum}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [responses, searchQuery, statusFilter, classFilter]);

  const saranList = useMemo(
    () =>
      responses.filter(
        (r) => r.saran_puas?.trim() || r.saran_perbaikan?.trim() || r.saran_harapan?.trim()
      ),
    [responses]
  );

  const chartData = useMemo(
    () => ({
      labels: summary.indicators.map((ind) => ind.code),
      datasets: [
        {
          label: 'Nilai IKM (0–100)',
          data: summary.indicators.map((ind) => Number(ind.ikmValue.toFixed(2))),
          backgroundColor: summary.indicators.map((ind) => getBarColor(ind.ikmValue)),
          borderRadius: 6,
          maxBarThickness: 42,
        },
      ],
    }),
    [summary.indicators]
  );

  const chartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            title: (items: { dataIndex: number }[]) => {
              const idx = items[0]?.dataIndex ?? 0;
              const ind = summary.indicators[idx];
              return ind ? `${ind.code} · ${ind.label}` : '';
            },
            label: (ctx: { parsed: { y: number | null } }) => {
              const val = ctx.parsed.y ?? 0;
              return `Nilai IKM: ${val.toFixed(2)}`;
            },
          },
        },
      },
      scales: {
        y: {
          min: 0,
          max: 100,
          ticks: { stepSize: 20 },
          grid: { color: 'rgba(148, 163, 184, 0.2)' },
        },
        x: {
          grid: { display: false },
        },
      },
    }),
    [summary.indicators]
  );

  const signDateStr =
    'Bendunganjati, ' +
    new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

  const openAddCustomQuestionModal = () => {
    setModalInitialInd(null);
    setModalInitialTab('custom');
    setIsQuestionModalOpen(true);
  };

  const openEditIndicatorModal = (key?: IndicatorKey) => {
    setModalInitialInd(key ?? null);
    setModalInitialTab('indicators');
    setIsQuestionModalOpen(true);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      const ok = await verifyAdminCredentials(username, password);
      if (!ok) {
        setLoginError('Username atau password salah. Silakan periksa kembali.');
        return;
      }
      setUsername('');
      setPassword('');
      onAdminLoginSuccess();
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressLogoFile(file);
      await saveSchoolLogo(compressed, 'admin');
      onSchoolLogoChange(compressed);
      onShowToast('Logo sekolah berhasil diperbarui di Firebase.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui logo.';
      onShowToast(msg, 'error');
    }
  };

  const handleResetLogo = async () => {
    try {
      await saveSchoolLogo(DEFAULT_SCHOOL_LOGO, 'admin');
      onSchoolLogoChange(DEFAULT_SCHOOL_LOGO);
      onShowToast('Logo sekolah dikembalikan ke logo awal.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mereset logo.';
      onShowToast(msg, 'error');
    }
  };

  const handleKopSuratUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsUploadingKop(true);
    try {
      const processed = await processKopSuratFile(file);
      await saveKopSurat(
        processed.dataUrl,
        processed.fileName,
        processed.aspectRatio,
        schoolLogo,
        'admin'
      );
      onKopSuratChange({
        dataUrl: processed.dataUrl,
        fileName: processed.fileName,
        aspectRatio: processed.aspectRatio,
      });
      onShowToast(`Kop surat "${processed.fileName}" berhasil disimpan untuk ekspor PDF.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah kop surat.';
      onShowToast(msg, 'error');
    } finally {
      setIsUploadingKop(false);
    }
  };

  const handleClearKopSurat = async () => {
    try {
      await clearKopSurat(schoolLogo, 'admin');
      onKopSuratChange({ dataUrl: '', fileName: '', aspectRatio: 4 });
      onShowToast('Kop surat dikembalikan ke kop bawaan.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus kop surat.';
      onShowToast(msg, 'error');
    }
  };

  const handleSaveSignatories = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSignatories(true);
    try {
      const saved = await saveSchoolSignatories(
        {
          principalName,
          principalNip,
          committeeName,
        },
        schoolLogo,
        'admin'
      );
      onSignatoriesChange(saved);
      onShowToast('Data Nama Kepala Sekolah, NIP, dan Komite Sekolah berhasil disimpan.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan data pejabat penandatangan.';
      onShowToast(msg, 'error');
    } finally {
      setIsSavingSignatories(false);
    }
  };

  const handleExportCsv = () => {
    if (responses.length === 0) {
      onShowToast('Belum ada data responden untuk diekspor.', 'error');
      return;
    }

    const headers = [
      'No',
      'Nama Responden',
      'Status',
      'Kelas',
      ...indicators.map((ind) => `${ind.code} (${ind.title})`),
      ...questions.map((q, idx) => `P${idx + 1}: ${q.question}`),
      'Penilaian Umum',
      'Hal Memuaskan',
      'Saran Perbaikan',
      'Harapan',
      'Waktu Pengisian',
    ];

    const rows = responses.map((r, idx) => [
      idx + 1,
      r.nama,
      r.status,
      r.kelas,
      ...indicators.map((ind) => r.scores?.[ind.key] ?? 0),
      ...questions.map((q) => r.customAnswers?.[q.id] ?? '-'),
      r.penilaian_umum,
      r.saran_puas,
      r.saran_perbaikan,
      r.saran_harapan,
      r.waktu,
    ]);

    const csvLines = [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\r\n');

    const blob = new Blob(['\uFEFF' + csvLines], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SKM_SDN_Bendunganjati_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onShowToast('File Excel (CSV) berhasil diunduh.');
  };

  const handleGeneratePdfReport = () => {
    try {
      if (pdfPreview) {
        URL.revokeObjectURL(pdfPreview.blobUrl);
      }
      const chartCanvas = chartContainerRef.current?.querySelector('canvas') ?? null;
      const result = generateSkmPdfReport({
        summary,
        responses,
        questions,
        schoolLogo,
        kopSuratData: kopSurat.dataUrl || undefined,
        kopSuratRatio: kopSurat.aspectRatio,
        signatories: {
          principalName: principalName.trim(),
          principalNip: principalNip.trim(),
          committeeName: committeeName.trim(),
        },
        chartCanvas,
      });
      result.download();
      setPdfPreview(result);
      onShowToast('File PDF laporan siap cetak berhasil dibuat dan diunduh.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat file PDF laporan.';
      onShowToast(msg, 'error');
    }
  };

  const handleClosePdfPreview = () => {
    if (pdfPreview) {
      URL.revokeObjectURL(pdfPreview.blobUrl);
    }
    setPdfPreview(null);
  };

  const handleSaveEdit = async (
    id: string,
    updated: {
      nama: string;
      status: RespondentStatus;
      kelas: StudentClass;
      scores: IndicatorScores;
      penilaian_umum: GeneralRating;
      saran_puas: string;
      saran_perbaikan: string;
      saran_harapan: string;
    }
  ) => {
    setIsSavingEdit(true);
    try {
      await updateSurveyResponse(id, updated);
      setEditingItem(null);
      onShowToast('Data & jawaban responden berhasil diperbarui.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui data.';
      onShowToast(msg, 'error');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDelete = async (item: SurveyResponse) => {
    try {
      await deleteSurveyResponse(item.id);
      setLastDeleted(item);
      onShowToast("Data dihapus. Klik 'Undo Hapus' jika ingin mengembalikan.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus data.';
      onShowToast(msg, 'error');
    }
  };

  const handleDeleteCustomQuestion = async (id: string) => {
    try {
      await deleteSurveyQuestion(id);
      onShowToast('Soal kuesioner tambahan berhasil dihapus.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus soal.';
      onShowToast(msg, 'error');
    }
  };

  const handleUndoDelete = async () => {
    if (!lastDeleted) return;
    const itemToRestore = lastDeleted;
    setLastDeleted(null);
    try {
      await createSurveyResponse({
        nama: itemToRestore.nama,
        status: itemToRestore.status,
        kelas: itemToRestore.kelas,
        scores: itemToRestore.scores,
        customAnswers: itemToRestore.customAnswers ?? {},
        penilaian_umum: itemToRestore.penilaian_umum,
        saran_puas: itemToRestore.saran_puas,
        saran_perbaikan: itemToRestore.saran_perbaikan,
        saran_harapan: itemToRestore.saran_harapan,
        waktu: itemToRestore.waktu,
        isSample: itemToRestore.isSample,
      });
      onShowToast('Data responden berhasil dikembalikan.');
    } catch (err) {
      setLastDeleted(itemToRestore);
      const msg = err instanceof Error ? err.message : 'Gagal mengembalikan data.';
      onShowToast(msg, 'error');
    }
  };

  // Username & Password Admin Gate (no email login required)
  if (!isAdminLoggedIn) {
    return (
      <section className="max-w-md mx-auto py-8">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 mx-auto rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-900">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-extrabold text-blue-950">Login Admin Dashboard SKM</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Masukkan username dan password admin SDN Bendunganjati untuk melihat analisis IKM dan
              mengelola data responden.
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-username"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Username Admin
              </label>
              <input
                id="admin-username"
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="w-full rounded-xl border border-slate-300 pl-3.5 pr-10 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {loginError && (
              <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl blue-gradient text-white text-sm font-bold shadow-sm hover:brightness-110 disabled:opacity-60 transition cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {isLoggingIn ? 'Memverifikasi...' : 'Masuk ke Dashboard'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section id="tab-dashboard" className="space-y-6">
      {/* Kop Resmi Khusus Cetak / PDF */}
      <div className="hidden print:block text-center border-b-2 border-blue-900 pb-4 mb-4">
        {kopSurat.dataUrl ? (
          <div className="space-y-2">
            <img
              src={kopSurat.dataUrl}
              alt="Kop Surat SDN Bendunganjati"
              referrerPolicy="no-referrer"
              className="w-full max-h-40 object-contain mx-auto"
            />
            <h1 className="text-lg font-extrabold text-blue-950">
              LAPORAN SURVEI KEPUASAN MASYARAKAT (SKM)
            </h1>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-4">
            <img
              id="print-logo"
              src={schoolLogo}
              alt="Logo SDN Bendunganjati"
              referrerPolicy="no-referrer"
              className="w-16 h-16 object-contain"
            />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Laporan Resmi Evaluasi Pendidikan
              </p>
              <h1 className="text-xl font-extrabold text-blue-950">
                LAPORAN SURVEI KEPUASAN MASYARAKAT (SKM)
              </h1>
              <h2 className="text-lg font-bold text-amber-600">SDN BENDUNGANJATI</h2>
            </div>
          </div>
        )}
      </div>

      {/* Bar Aksi Dashboard */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-blue-950">Dashboard Analisis SKM Otomatis</h2>
            <p className="text-xs text-slate-500">
              Sinkronisasi otomatis dengan Firebase Firestore setiap ada responden mengisi survei.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openAddCustomQuestionModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 text-blue-800 border border-blue-200 text-xs font-bold hover:bg-blue-100 transition cursor-pointer whitespace-nowrap"
            >
              <ListPlus className="w-3.5 h-3.5" />
              Tambah Soal Kuesioner
            </button>

            <button
              type="button"
              onClick={() => openEditIndicatorModal()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-50 text-sky-900 border border-sky-200 text-xs font-bold hover:bg-sky-100 transition cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Soal Kuesioner
            </button>

            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 text-amber-900 border border-amber-300 text-xs font-bold hover:bg-amber-100 transition cursor-pointer whitespace-nowrap"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Ganti Logo
            </button>
            <input
              ref={logoInputRef}
              type="file"
              id="logo-upload-input"
              accept="image/*"
              className="hidden"
              onChange={handleLogoUpload}
            />

            <button
              type="button"
              onClick={handleResetLogo}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold hover:bg-slate-200 transition cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Logo
            </button>

            <button
              type="button"
              onClick={() => kopInputRef.current?.click()}
              disabled={isUploadingKop}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-50 text-violet-900 border border-violet-200 text-xs font-bold hover:bg-violet-100 disabled:opacity-60 transition cursor-pointer whitespace-nowrap"
            >
              <FileUp className="w-3.5 h-3.5" />
              {isUploadingKop ? 'Memproses Kop...' : 'Upload Kop Surat'}
            </button>
            <input
              ref={kopInputRef}
              type="file"
              id="kop-upload-input"
              className="hidden"
              onChange={handleKopSuratUpload}
            />

            {kopSurat.dataUrl && (
              <button
                type="button"
                onClick={handleClearKopSurat}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold hover:bg-slate-200 transition cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus Kop
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowSignatoryMenu((prev) => !prev)}
              aria-expanded={showSignatoryMenu}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                showSignatoryMenu
                  ? 'bg-teal-100 text-teal-950 border-teal-300'
                  : 'bg-teal-50 text-teal-900 border-teal-200 hover:bg-teal-100'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Kepala Sekolah & Komite
            </button>

            <button
              type="button"
              onClick={onCopyShareLink}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs font-bold hover:bg-indigo-100 transition cursor-pointer whitespace-nowrap"
            >
              <Link2 className="w-3.5 h-3.5" />
              Salin Link
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor Excel (CSV)
            </button>

            <button
              type="button"
              onClick={handleGeneratePdfReport}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl gold-gradient text-blue-950 text-xs font-extrabold hover:brightness-105 transition shadow-sm cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              Cetak / PDF Laporan
            </button>

            <button
              type="button"
              onClick={onAdminLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 transition cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Logout
            </button>
          </div>
        </div>

        {/* Status Kop Surat PDF Aktif */}
        {kopSurat.dataUrl && (
          <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={kopSurat.dataUrl}
                alt="Pratinjau Kop Surat"
                referrerPolicy="no-referrer"
                className="h-10 max-w-[200px] object-contain border border-slate-200 rounded-lg bg-white p-1"
              />
              <div className="text-xs">
                <p className="font-bold text-blue-950">Kop Surat PDF Aktif</p>
                <p className="text-slate-500">{kopSurat.fileName || 'Kop surat kustom'}</p>
              </div>
            </div>
          </div>
        )}

        {/* Menu Form Isian Nama Kepala Sekolah, NIP, dan Nama Komite Sekolah */}
        {showSignatoryMenu && (
          <form
            onSubmit={handleSaveSignatories}
            className="border-t border-slate-100 pt-3 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-extrabold text-blue-950 uppercase tracking-wide">
                  Form Penandatangan Laporan (Kepala Sekolah &amp; Komite Sekolah)
                </h3>
                <p className="text-xs text-slate-500">
                  Isian ini otomatis dicantumkan pada kolom tanda tangan halaman cetak dan ekspor PDF.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="input-principal-name"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Nama Kepala Sekolah
                </label>
                <input
                  id="input-principal-name"
                  type="text"
                  maxLength={MAX_SIGNATORY_NAME_LENGTH}
                  value={principalName}
                  onChange={(e) => setPrincipalName(e.target.value)}
                  placeholder="Contoh: Drs. Ahmad Fauzi, M.Pd."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
              <div>
                <label
                  htmlFor="input-principal-nip"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  NIP Kepala Sekolah
                </label>
                <input
                  id="input-principal-nip"
                  type="text"
                  maxLength={MAX_NIP_LENGTH}
                  value={principalNip}
                  onChange={(e) => setPrincipalNip(e.target.value)}
                  placeholder="Contoh: 19700101 200003 1 001"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
              <div>
                <label
                  htmlFor="input-committee-name"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Nama Komite Sekolah
                </label>
                <input
                  id="input-committee-name"
                  type="text"
                  maxLength={MAX_SIGNATORY_NAME_LENGTH}
                  value={committeeName}
                  onChange={(e) => setCommitteeName(e.target.value)}
                  placeholder="Contoh: H. Bambang Sutrisno"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSavingSignatories}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl blue-gradient text-white text-xs font-bold shadow-sm hover:brightness-110 disabled:opacity-60 transition cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {isSavingSignatories ? 'Menyimpan...' : 'Simpan Kepala Sekolah & Komite'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Ringkasan KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm print-shadow-none">
          <p className="text-xs font-medium text-slate-500">Total Responden</p>
          <p id="kpi-total" className="text-2xl font-extrabold text-blue-950 font-mono-tabular mt-1">
            {summary.totalResponses}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm print-shadow-none">
          <p className="text-xs font-medium text-slate-500">Nilai IKM Sekolah</p>
          <p className="text-2xl font-extrabold text-blue-950 font-mono-tabular mt-1">
            {summary.overallIkm.toFixed(2)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm print-shadow-none">
          <p className="text-xs font-medium text-slate-500">Kategori Mutu (Grade)</p>
          <p className={`text-xl mt-1.5 ${getCategoryTextClass(summary.overallCategory)}`}>
            {summary.overallGrade !== '-'
              ? `${summary.overallGrade} · ${summary.overallCategory}`
              : summary.overallCategory}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm print-shadow-none">
          <p className="text-xs font-medium text-slate-500">Rata-rata Skor (1–4)</p>
          <p className="text-2xl font-extrabold text-blue-950 font-mono-tabular mt-1">
            {summary.overallAverage.toFixed(2)}
          </p>
        </div>
      </div>

      {/* Informasi Identitas & Ringkasan Laporan Khusus Cetak PDF */}
      <div className="hidden print:block bg-white rounded-2xl border border-slate-300 p-4 space-y-2 text-xs text-slate-800">
        <h3 className="font-bold text-blue-950 text-sm uppercase">
          A. Identitas Sekolah & Metodologi
        </h3>
        <p>
          <strong>Nama Sekolah:</strong> SDN Bendunganjati &nbsp;|&nbsp;{' '}
          <strong>Judul Survei:</strong> Survei Kepuasan Masyarakat Terhadap Pelayanan Pendidikan
          SDN Bendunganjati
        </p>
        <p>
          <strong>Metode Penghitungan:</strong> IKM = (Total Skor Diperoleh / Total Skor Maksimal)
          × 100. Jawaban &ldquo;Tidak Tahu/Tidak Pernah Mengalami&rdquo; dikecualikan dari
          perhitungan.
        </p>
        <p>
          <strong>Kategori Interpretasi:</strong> 88,31–100,00 = Sangat Baik | 76,61–88,30 = Baik |
          65,00–76,60 = Kurang Baik | 25,00–64,99 = Tidak Baik.
        </p>
      </div>

      {/* Grafik Analisis 10 Indikator */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 print-shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="font-bold text-blue-950 text-sm">
              Grafik Nilai IKM per Indikator Pelayanan (U1–U10)
            </h3>
            <p className="text-xs text-slate-500">
              Skala 0–100 berdasarkan jawaban valid responden (nilai 1–4).
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span>Hijau: ≥ 88,31</span>
            <span aria-hidden="true">·</span>
            <span>Biru: 76,61–88,30</span>
            <span aria-hidden="true">·</span>
            <span>Kuning: 65,00–76,60</span>
            <span aria-hidden="true">·</span>
            <span>Merah: &lt; 65,00</span>
          </div>
        </div>
        <div ref={chartContainerRef} className="h-64 w-full">
          <Bar data={chartData} options={chartOptions} />
        </div>
      </div>

      {/* Tabel Rincian 10 Indikator + Tombol Edit Soal */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden print-shadow-none">
        <div className="p-4 border-b border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-blue-950 text-sm">
              Rincian Analisis 10 Indikator Pelayanan (Soal Kuesioner Utama)
            </h3>
            <p className="text-xs text-slate-500">
              Klik tombol Edit untuk mengubah teks soal kuesioner U1–U10 sesuai kebutuhan sekolah.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openEditIndicatorModal()}
            className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 text-xs font-bold hover:bg-blue-100 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit Semua Soal U1–U10
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-blue-900 text-white text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-center">Kode</th>
                <th className="px-4 py-3">Indikator / Soal Pelayanan</th>
                <th className="px-4 py-3 text-center">Jawaban Valid</th>
                <th className="px-4 py-3 text-center">Rata-rata</th>
                <th className="px-4 py-3 text-center">Nilai IKM</th>
                <th className="px-4 py-3 text-center">Kategori</th>
                <th className="px-4 py-3 text-center no-print">Aksi</th>
              </tr>
            </thead>
            <tbody id="tabel-indikator" className="divide-y divide-slate-200">
              {summary.indicators.map((ind) => (
                <tr key={ind.key} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 text-center font-mono-tabular font-bold text-blue-950 text-xs">
                    {ind.code}
                  </td>
                  <td className="px-4 py-2.5 text-xs sm:text-sm text-slate-800 font-medium">
                    {ind.label}
                  </td>
                  <td className="px-4 py-2.5 text-center font-mono-tabular text-xs text-slate-700">
                    {ind.validCount}
                  </td>
                  <td className="px-4 py-2.5 text-center font-mono-tabular text-xs text-slate-700">
                    {ind.validCount > 0 ? ind.averageScore.toFixed(2) : '-'}
                  </td>
                  <td className="px-4 py-2.5 text-center font-mono-tabular font-bold text-xs text-blue-950">
                    {ind.validCount > 0 ? ind.ikmValue.toFixed(2) : '-'}
                  </td>
                  <td className={`px-4 py-2.5 text-center text-xs ${getCategoryTextClass(ind.category)}`}>
                    {ind.category}
                  </td>
                  <td className="px-4 py-2.5 text-center no-print whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEditIndicatorModal(ind.key)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold hover:bg-blue-100 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      Edit Soal
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Kelola Soal Kuesioner Tambahan (Selalu Tampil di Dashboard) */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden print-shadow-none">
        <div className="p-4 border-b border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-blue-950 text-sm">
              Soal Kuesioner Tambahan ({questions.length})
            </h3>
            <p className="text-xs text-slate-500">
              Tambah, edit, atau hapus soal kuesioner tambahan beserta opsi jawabannya.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddCustomQuestionModal}
            className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg gold-gradient text-blue-950 text-xs font-extrabold hover:brightness-105 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Soal Baru
          </button>
        </div>
        <div className="divide-y divide-slate-200 p-4 space-y-3">
          {questions.length === 0 ? (
            <p className="text-xs text-slate-400 py-2">
              Belum ada soal kuesioner tambahan. Klik &ldquo;Tambah Soal Baru&rdquo; untuk
              menambahkan pertanyaan khusus di luar 10 indikator utama.
            </p>
          ) : (
            questions.map((q, idx) => (
              <div
                key={q.id}
                className="pt-3 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-xs sm:text-sm font-bold text-blue-950">
                    P{idx + 1}. {q.question}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                    {q.options.map((opt) => {
                      const count = responses.filter((r) => r.customAnswers?.[q.id] === opt).length;
                      return (
                        <span key={opt} className="font-mono-tabular">
                          {opt}: <strong className="text-blue-950">{count}</strong>
                        </span>
                      );
                    })}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 no-print">
                  <button
                    type="button"
                    onClick={openAddCustomQuestionModal}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold hover:bg-blue-100 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomQuestion(q.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Hapus
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Tabel Data Nama Responden & Aksi (Edit, Hapus, Undo) */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden print-shadow-none">
        <div className="p-4 border-b border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-blue-950 text-sm">Data Hasil Responden</h3>
            <p className="text-xs text-slate-500">
              Daftar responden yang telah mengisi survei beserta tombol Edit dan Hapus data.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 no-print">
            {lastDeleted && (
              <button
                type="button"
                id="btn-undo-delete"
                onClick={handleUndoDelete}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold hover:bg-amber-200 transition cursor-pointer whitespace-nowrap"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo Hapus
              </button>
            )}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="p-3 border-b border-slate-100 bg-white flex flex-wrap items-center gap-2.5 no-print">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama responden..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-700"
          >
            <option value="Semua">Semua Status</option>
            {RESPONDENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-slate-700"
          >
            <option value="Semua">Semua Kelas</option>
            {STUDENT_CLASSES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {/* Tampilan Mobile Card dengan Tombol Edit & Hapus Selalu Terlihat */}
        <div className="md:hidden divide-y divide-slate-200 no-print">
          {responsesLoading ? (
            <p className="px-4 py-6 text-center text-slate-400 text-xs">
              Memuat data responden dari Firebase...
            </p>
          ) : filteredResponses.length === 0 ? (
            <p className="px-4 py-6 text-center text-slate-400 text-xs">
              {responses.length === 0
                ? 'Belum ada data responden yang masuk.'
                : 'Tidak ada data responden yang cocok dengan filter.'}
            </p>
          ) : (
            filteredResponses.map((r, idx) => (
              <div key={r.id} className="p-4 space-y-2.5 bg-white">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-blue-950 text-sm">
                      {idx + 1}. {r.nama || 'Tanpa Nama'}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {r.status} · {r.kelas} · {r.penilaian_umum}
                    </p>
                    <p className="text-xs font-mono-tabular text-slate-400 mt-0.5">{r.waktu}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingItem(r)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold hover:bg-blue-100 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(r)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Tampilan Tabel Desktop */}
        <div className="hidden md:block overflow-x-auto print:block">
          <table className="w-full text-sm text-left">
            <thead className="bg-blue-900 text-white text-xs uppercase">
              <tr>
                <th className="px-3 py-3 text-center">No</th>
                <th className="px-3 py-3">Nama Responden</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Kelas</th>
                <th className="px-3 py-3">Penilaian Umum</th>
                <th className="px-3 py-3">Waktu</th>
                <th className="px-3 py-3 text-center no-print">Aksi</th>
              </tr>
            </thead>
            <tbody id="tabel-responden" className="divide-y divide-slate-200">
              {responsesLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-400 text-xs">
                    Memuat data responden dari Firebase...
                  </td>
                </tr>
              ) : filteredResponses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-400 text-xs">
                    {responses.length === 0
                      ? 'Belum ada data responden yang masuk.'
                      : 'Tidak ada data responden yang cocok dengan filter.'}
                  </td>
                </tr>
              ) : (
                filteredResponses.map((r, idx) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 text-center text-xs font-mono-tabular text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-blue-950 text-xs sm:text-sm">
                      {r.nama || 'Tanpa Nama'}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-700">{r.status || '-'}</td>
                    <td className="px-3 py-2.5 text-xs text-slate-700">{r.kelas || '-'}</td>
                    <td className="px-3 py-2.5 text-xs text-slate-700">
                      {r.penilaian_umum || '-'}
                    </td>
                    <td className="px-3 py-2.5 text-xs font-mono-tabular text-slate-500">
                      {r.waktu || '-'}
                    </td>
                    <td className="px-3 py-2.5 text-center no-print whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setEditingItem(r)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold hover:bg-blue-100 mr-1.5 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(r)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ringkasan Kritik & Saran (Tampil di Layar & Cetak PDF) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm print-shadow-none">
        <h3 className="font-bold text-blue-950 text-sm mb-3">
          Ringkasan Kritik, Saran & Harapan Masyarakat
        </h3>
        <div id="print-saran-list" className="space-y-2.5 text-xs text-slate-700">
          {saranList.length === 0 ? (
            <p className="text-slate-400">Belum ada kritik dan saran tertulis.</p>
          ) : (
            saranList.slice(0, 20).map((r, i) => (
              <p key={r.id} className="border-b border-slate-100 pb-2 last:border-b-0">
                <strong className="text-blue-950">
                  {i + 1}. {r.nama || 'Responden'} ({r.status || '-'}):
                </strong>{' '}
                {r.saran_puas ? `Puas: ${r.saran_puas}. ` : ''}
                {r.saran_perbaikan ? `Perbaikan: ${r.saran_perbaikan}. ` : ''}
                {r.saran_harapan ? `Harapan: ${r.saran_harapan}` : ''}
              </p>
            ))
          )}
        </div>
      </div>

      {/* Blok Tanda Tangan Khusus Cetak PDF */}
      <div className="hidden print:grid grid-cols-2 gap-8 mt-8 pt-4 text-center text-xs text-slate-800">
        <div>
          <p>Mengetahui,</p>
          <p className="font-bold mt-1">Ketua Komite Sekolah</p>
          <div className="h-16" />
          <p className="font-bold underline">
            {committeeName.trim() || '( ........................................ )'}
          </p>
        </div>
        <div>
          <p id="print-sign-date">{signDateStr}</p>
          <p className="font-bold mt-1">Kepala SDN Bendunganjati</p>
          <div className="h-16" />
          <p className="font-bold underline">
            {principalName.trim() || '( ........................................ )'}
          </p>
          {principalNip.trim() && (
            <p className="text-slate-700 mt-0.5">NIP. {principalNip.trim()}</p>
          )}
        </div>
      </div>

      <p className="text-xs text-slate-500 text-center italic">
        Rumus: IKM = (Total skor diperoleh / Total skor maksimal) × 100. Jawaban &ldquo;Tidak
        Tahu/Tidak Pernah Mengalami&rdquo; dikecualikan dari perhitungan.
      </p>

      {/* Modal Tambah & Edit Soal Kuesioner */}
      <QuestionManagerModal
        isOpen={isQuestionModalOpen}
        questions={questions}
        indicators={indicators}
        initialEditIndicator={modalInitialInd}
        initialTab={modalInitialTab}
        onClose={() => setIsQuestionModalOpen(false)}
        onShowToast={onShowToast}
      />

      {/* Modal Edit Data Responden */}
      <EditResponseModal
        response={editingItem}
        isSaving={isSavingEdit}
        onClose={() => setEditingItem(null)}
        onSave={handleSaveEdit}
      />

      {/* Modal Pratinjau & Unduh File PDF Laporan */}
      {pdfPreview && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdf-modal-title"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full h-[88vh] flex flex-col overflow-hidden">
            <div className="blue-gradient px-6 py-4 text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div>
                <h3 id="pdf-modal-title" className="font-bold text-base">
                  File PDF Laporan SKM Siap Cetak
                </h3>
                <p className="text-xs text-blue-100">{pdfPreview.filename}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={pdfPreview.download}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl gold-gradient text-blue-950 text-xs font-extrabold hover:brightness-105 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 text-white text-xs font-bold hover:bg-white/25 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Cetak Printer
                </button>
                <button
                  type="button"
                  onClick={handleClosePdfPreview}
                  aria-label="Tutup pratinjau PDF"
                  className="text-white/80 hover:text-white p-1.5 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 p-3">
              <iframe
                title="Pratinjau Laporan PDF SKM"
                src={pdfPreview.blobUrl}
                className="w-full h-full rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
