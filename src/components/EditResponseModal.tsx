import React, { useEffect, useState } from 'react';
import { Pencil, X } from 'lucide-react';
import { SURVEY_INDICATORS } from '../constants/indicators';
import {
  GENERAL_RATINGS,
  GeneralRating,
  IndicatorKey,
  IndicatorScores,
  MAX_FEEDBACK_LENGTH,
  MAX_NAME_LENGTH,
  RESPONDENT_STATUSES,
  RespondentStatus,
  STUDENT_CLASSES,
  StudentClass,
  SurveyResponse,
} from '../types/survey';

interface EditResponseModalProps {
  response: SurveyResponse | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (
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
  ) => Promise<void>;
}

const DEFAULT_SCORES: IndicatorScores = {
  u1: 4,
  u2: 4,
  u3: 4,
  u4: 4,
  u5: 4,
  u6: 4,
  u7: 4,
  u8: 4,
  u9: 4,
  u10: 4,
};

export const EditResponseModal: React.FC<EditResponseModalProps> = ({
  response,
  isSaving,
  onClose,
  onSave,
}) => {
  const [nama, setNama] = useState('');
  const [status, setStatus] = useState<RespondentStatus>('Orang tua/wali murid');
  const [kelas, setKelas] = useState<StudentClass>('Tidak berlaku');
  const [scores, setScores] = useState<IndicatorScores>(DEFAULT_SCORES);
  const [penilaianUmum, setPenilaianUmum] = useState<GeneralRating>('Baik');
  const [saranPuas, setSaranPuas] = useState('');
  const [saranPerbaikan, setSaranPerbaikan] = useState('');
  const [saranHarapan, setSaranHarapan] = useState('');

  useEffect(() => {
    if (response) {
      setNama(response.nama || '');
      setStatus(response.status || 'Orang tua/wali murid');
      setKelas(response.kelas || 'Tidak berlaku');
      setScores(response.scores ? { ...DEFAULT_SCORES, ...response.scores } : DEFAULT_SCORES);
      setPenilaianUmum(response.penilaian_umum || 'Baik');
      setSaranPuas(response.saran_puas || '');
      setSaranPerbaikan(response.saran_perbaikan || '');
      setSaranHarapan(response.saran_harapan || '');
    }
  }, [response]);

  if (!response) return null;

  const handleScoreChange = (key: IndicatorKey, value: number) => {
    setScores((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) return;
    await onSave(response.id, {
      nama: nama.trim(),
      status,
      kelas,
      scores,
      penilaian_umum: penilaianUmum,
      saran_puas: saranPuas.trim(),
      saran_perbaikan: saranPerbaikan.trim(),
      saran_harapan: saranHarapan.trim(),
    });
  };

  return (
    <div
      id="edit-modal"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="blue-gradient px-6 py-4 text-white flex items-center justify-between shrink-0">
          <h3 id="edit-modal-title" className="font-bold text-base flex items-center gap-2">
            <Pencil className="w-4 h-4" />
            Edit Data & Jawaban Responden
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal edit"
            className="text-white/80 hover:text-white p-1 rounded-lg transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form id="edit-response-form" onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          <div>
            <label htmlFor="edit-nama" className="block text-xs font-bold text-slate-700 mb-1">
              Nama Responden
            </label>
            <input
              type="text"
              id="edit-nama"
              required
              maxLength={MAX_NAME_LENGTH}
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="edit-status" className="block text-xs font-bold text-slate-700 mb-1">
                Status
              </label>
              <select
                id="edit-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as RespondentStatus)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                {RESPONDENT_STATUSES.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="edit-kelas" className="block text-xs font-bold text-slate-700 mb-1">
                Kelas
              </label>
              <select
                id="edit-kelas"
                value={kelas}
                onChange={(e) => setKelas(e.target.value as StudentClass)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                {STUDENT_CLASSES.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="edit-nilai" className="block text-xs font-bold text-slate-700 mb-1">
                Penilaian Umum
              </label>
              <select
                id="edit-nilai"
                value={penilaianUmum}
                onChange={(e) => setPenilaianUmum(e.target.value as GeneralRating)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                {GENERAL_RATINGS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold text-slate-700 mb-2">
              Skor 10 Indikator Pelayanan (0 = Tidak Tahu, 1–4 = Nilai SKM)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {SURVEY_INDICATORS.map((ind) => (
                <div key={ind.key} className="bg-slate-50 border border-slate-200 rounded-xl p-2">
                  <label
                    htmlFor={`edit-score-${ind.key}`}
                    className="block text-xs font-mono-tabular font-bold text-blue-950 mb-1"
                    title={ind.title}
                  >
                    {ind.code}
                  </label>
                  <select
                    id={`edit-score-${ind.key}`}
                    value={scores[ind.key] ?? 0}
                    onChange={(e) => handleScoreChange(ind.key, Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs bg-white font-mono-tabular"
                  >
                    <option value={4}>4 (Sangat Baik)</option>
                    <option value={3}>3 (Baik)</option>
                    <option value={2}>2 (Kurang)</option>
                    <option value={1}>1 (Tidak Baik)</option>
                    <option value={0}>0 (Tidak Tahu)</option>
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="edit-puas" className="block text-xs font-bold text-slate-700 mb-1">
                Hal Memuaskan
              </label>
              <textarea
                id="edit-puas"
                rows={2}
                maxLength={MAX_FEEDBACK_LENGTH}
                value={saranPuas}
                onChange={(e) => setSaranPuas(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label htmlFor="edit-saran" className="block text-xs font-bold text-slate-700 mb-1">
                Saran Perbaikan
              </label>
              <textarea
                id="edit-saran"
                rows={2}
                maxLength={MAX_FEEDBACK_LENGTH}
                value={saranPerbaikan}
                onChange={(e) => setSaranPerbaikan(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label htmlFor="edit-harapan" className="block text-xs font-bold text-slate-700 mb-1">
                Harapan Sekolah
              </label>
              <textarea
                id="edit-harapan"
                rows={2}
                maxLength={MAX_FEEDBACK_LENGTH}
                value={saranHarapan}
                onChange={(e) => setSaranHarapan(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl gold-gradient text-blue-950 text-xs font-extrabold shadow hover:brightness-105 disabled:opacity-60 cursor-pointer"
            >
              {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
