import React, { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  createSurveyQuestion,
  deleteSurveyQuestion,
  updateSurveyQuestion,
} from '../services/surveyService';
import {
  MAX_OPTION_LENGTH,
  MAX_OPTIONS_COUNT,
  MAX_QUESTION_LENGTH,
  MIN_OPTIONS_COUNT,
  SurveyQuestion,
} from '../types/survey';

interface QuestionManagerModalProps {
  isOpen: boolean;
  questions: SurveyQuestion[];
  onClose: () => void;
  onShowToast: (message: string, variant?: 'success' | 'error') => void;
}

const DEFAULT_OPTIONS = ['Sangat Baik', 'Baik', 'Kurang Baik', 'Tidak Baik'];

export const QuestionManagerModal: React.FC<QuestionManagerModalProps> = ({
  isOpen,
  questions,
  onClose,
  onShowToast,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState('');
  const [options, setOptions] = useState<string[]>(DEFAULT_OPTIONS);
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const resetForm = () => {
    setEditingId(null);
    setQuestionText('');
    setOptions(DEFAULT_OPTIONS);
  };

  const handleStartEdit = (q: SurveyQuestion) => {
    setEditingId(q.id);
    setQuestionText(q.question);
    setOptions(q.options.length >= MIN_OPTIONS_COUNT ? [...q.options] : DEFAULT_OPTIONS);
  };

  const handleOptionChange = (index: number, value: string) => {
    setOptions((prev) => prev.map((item, idx) => (idx === index ? value : item)));
  };

  const handleAddOption = () => {
    if (options.length >= MAX_OPTIONS_COUNT) return;
    setOptions((prev) => [...prev, '']);
  };

  const handleRemoveOption = (index: number) => {
    if (options.length <= MIN_OPTIONS_COUNT) return;
    setOptions((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanQ = questionText.trim();
    const cleanOpts = options.map((o) => o.trim()).filter(Boolean);

    if (cleanQ.length < 3) {
      onShowToast('Isian soal pertanyaan minimal 3 karakter.', 'error');
      return;
    }
    if (cleanOpts.length < MIN_OPTIONS_COUNT) {
      onShowToast('Minimal harus ada 2 opsi jawaban yang terisi.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      if (editingId) {
        await updateSurveyQuestion(editingId, { question: cleanQ, options: cleanOpts });
        onShowToast('Pertanyaan kuisioner berhasil diperbarui.');
      } else {
        await createSurveyQuestion({ question: cleanQ, options: cleanOpts });
        onShowToast('Pertanyaan kuisioner baru berhasil disimpan ke Firebase.');
      }
      resetForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan pertanyaan kuisioner.';
      onShowToast(msg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteSurveyQuestion(id);
      if (editingId === id) {
        resetForm();
      }
      onShowToast('Pertanyaan kuisioner berhasil dihapus.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus pertanyaan.';
      onShowToast(msg, 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="question-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="blue-gradient px-6 py-4 text-white flex items-center justify-between shrink-0">
          <h3 id="question-modal-title" className="font-bold text-base">
            Tambah & Kelola Pertanyaan Kuisioner
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal pertanyaan"
            className="text-white/80 hover:text-white p-1 rounded-lg transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {/* Form Tambah / Edit Pertanyaan */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="question-input"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Isian Soal / Pertanyaan Kuisioner <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="question-input"
                rows={2}
                required
                maxLength={MAX_QUESTION_LENGTH}
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder="Contoh: Bagaimana penilaian Bapak/Ibu terhadap kegiatan ekstrakurikuler di SDN Bendunganjati?"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">
                  Opsi Jawaban (2–{MAX_OPTIONS_COUNT} pilihan)
                </span>
                {options.length < MAX_OPTIONS_COUNT && (
                  <button
                    type="button"
                    onClick={handleAddOption}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 text-xs font-bold hover:bg-blue-100 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Opsi
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {options.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <span className="text-xs font-mono-tabular text-slate-400 w-5 shrink-0">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={MAX_OPTION_LENGTH}
                      value={opt}
                      onChange={(e) => handleOptionChange(idx, e.target.value)}
                      placeholder={`Opsi jawaban ${idx + 1}`}
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    {options.length > MIN_OPTIONS_COUNT && (
                      <button
                        type="button"
                        onClick={() => handleRemoveOption(idx)}
                        aria-label={`Hapus opsi ${idx + 1}`}
                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                >
                  Batal Edit
                </button>
              )}
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl gold-gradient text-blue-950 text-xs font-extrabold shadow-sm hover:brightness-105 disabled:opacity-60 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {isSaving
                  ? 'Menyimpan...'
                  : editingId
                    ? 'Simpan Perubahan Soal'
                    : 'Simpan Pertanyaan Kuisioner'}
              </button>
            </div>
          </form>

          {/* Daftar Pertanyaan Tambahan Tersimpan */}
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <h4 className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
              Daftar Pertanyaan Tambahan ({questions.length})
            </h4>
            {questions.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">
                Belum ada pertanyaan kuisioner tambahan. Pertanyaan yang ditambahkan di atas akan
                otomatis muncul di form survei responden.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                {questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-bold text-blue-950">
                        {idx + 1}. {q.question}
                      </p>
                      <p className="text-xs text-slate-500">
                        Opsi: {q.options.join(' · ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(q)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold hover:bg-blue-100 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(q.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Hapus
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
