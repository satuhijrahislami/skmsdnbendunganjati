import React, { useEffect, useState } from 'react';
import { Pencil, X } from 'lucide-react';
import {
  GENERAL_RATINGS,
  GeneralRating,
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
      penilaian_umum: GeneralRating;
      saran_perbaikan: string;
    }
  ) => Promise<void>;
}

export const EditResponseModal: React.FC<EditResponseModalProps> = ({
  response,
  isSaving,
  onClose,
  onSave,
}) => {
  const [nama, setNama] = useState('');
  const [status, setStatus] = useState<RespondentStatus>('Orang tua/wali murid');
  const [kelas, setKelas] = useState<StudentClass>('Tidak berlaku');
  const [penilaianUmum, setPenilaianUmum] = useState<GeneralRating>('Baik');
  const [saranPerbaikan, setSaranPerbaikan] = useState('');

  useEffect(() => {
    if (response) {
      setNama(response.nama || '');
      setStatus(response.status || 'Orang tua/wali murid');
      setKelas(response.kelas || 'Tidak berlaku');
      setPenilaianUmum(response.penilaian_umum || 'Baik');
      setSaranPerbaikan(response.saran_perbaikan || '');
    }
  }, [response]);

  if (!response) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) return;
    await onSave(response.id, {
      nama: nama.trim(),
      status,
      kelas,
      penilaian_umum: penilaianUmum,
      saran_perbaikan: saranPerbaikan.trim(),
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
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
        <div className="blue-gradient px-6 py-4 text-white flex items-center justify-between">
          <h3 id="edit-modal-title" className="font-bold text-base flex items-center gap-2">
            <Pencil className="w-4 h-4" />
            Edit Data Responden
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

        <form id="edit-response-form" onSubmit={handleSubmit} className="p-6 space-y-3.5">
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

          <div className="grid grid-cols-2 gap-3">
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

          <div>
            <label htmlFor="edit-saran" className="block text-xs font-bold text-slate-700 mb-1">
              Saran / Perbaikan
            </label>
            <textarea
              id="edit-saran"
              rows={3}
              maxLength={MAX_FEEDBACK_LENGTH}
              value={saranPerbaikan}
              onChange={(e) => setSaranPerbaikan(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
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
