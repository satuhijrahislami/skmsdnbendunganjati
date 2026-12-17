import React, { useEffect, useState } from 'react';
import { Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { IndicatorMeta, SURVEY_INDICATORS } from '../constants/indicators';
import {
  createSurveyQuestion,
  deleteSurveyQuestion,
  resetIndicatorOverride,
  saveIndicatorOverride,
  updateSurveyQuestion,
} from '../services/surveyService';
import {
  IndicatorKey,
  MAX_OPTION_LENGTH,
  MAX_OPTIONS_COUNT,
  MAX_QUESTION_LENGTH,
  MIN_OPTIONS_COUNT,
  SurveyQuestion,
} from '../types/survey';

interface QuestionManagerModalProps {
  isOpen: boolean;
  questions: SurveyQuestion[];
  indicators: IndicatorMeta[];
  initialEditIndicator?: IndicatorKey | null;
  initialTab?: 'custom' | 'indicators';
  onClose: () => void;
  onShowToast: (message: string, variant?: 'success' | 'error') => void;
}

const DEFAULT_OPTIONS = ['Sangat Baik', 'Baik', 'Kurang Baik', 'Tidak Baik'];

export const QuestionManagerModal: React.FC<QuestionManagerModalProps> = ({
  isOpen,
  questions,
  indicators,
  initialEditIndicator = null,
  initialTab = 'custom',
  onClose,
  onShowToast,
}) => {
  const [modalTab, setModalTab] = useState<'custom' | 'indicators'>(initialTab);

  // Custom question state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState('');
  const [options, setOptions] = useState<string[]>(DEFAULT_OPTIONS);
  const [isSavingCustom, setIsSavingCustom] = useState(false);

  // Core indicator (U1-U10) editing state
  const [editingIndKey, setEditingIndKey] = useState<IndicatorKey | null>(null);
  const [indTitle, setIndTitle] = useState('');
  const [indDesc, setIndDesc] = useState('');
  const [isSavingInd, setIsSavingInd] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialEditIndicator) {
      setModalTab('indicators');
      const found = indicators.find((i) => i.key === initialEditIndicator);
      if (found) {
        setEditingIndKey(found.key);
        setIndTitle(found.title);
        setIndDesc(found.description);
      }
    } else {
      setModalTab(initialTab);
      setEditingIndKey(null);
    }
  }, [isOpen, initialEditIndicator, initialTab, indicators]);

  if (!isOpen) return null;

  const resetCustomForm = () => {
    setEditingId(null);
    setQuestionText('');
    setOptions(DEFAULT_OPTIONS);
  };

  const handleStartEditCustom = (q: SurveyQuestion) => {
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

  const handleSubmitCustom = async (e: React.FormEvent) => {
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

    setIsSavingCustom(true);
    try {
      if (editingId) {
        await updateSurveyQuestion(editingId, { question: cleanQ, options: cleanOpts });
        onShowToast('Soal kuesioner berhasil diperbarui.');
      } else {
        await createSurveyQuestion({ question: cleanQ, options: cleanOpts });
        onShowToast('Soal kuesioner baru berhasil ditambahkan ke Firebase.');
      }
      resetCustomForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan soal kuesioner.';
      onShowToast(msg, 'error');
    } finally {
      setIsSavingCustom(false);
    }
  };

  const handleDeleteCustom = async (id: string) => {
    try {
      await deleteSurveyQuestion(id);
      if (editingId === id) {
        resetCustomForm();
      }
      onShowToast('Soal kuesioner berhasil dihapus.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus soal.';
      onShowToast(msg, 'error');
    }
  };

  const handleStartEditIndicator = (ind: IndicatorMeta) => {
    setEditingIndKey(ind.key);
    setIndTitle(ind.title);
    setIndDesc(ind.description);
  };

  const handleSubmitIndicator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingIndKey) return;
    const ind = indicators.find((i) => i.key === editingIndKey);
    if (!ind) return;

    if (indTitle.trim().length < 3) {
      onShowToast('Judul soal indikator minimal 3 karakter.', 'error');
      return;
    }

    setIsSavingInd(true);
    try {
      await saveIndicatorOverride(editingIndKey, ind.code, indTitle, indDesc);
      setEditingIndKey(null);
      onShowToast(`Soal indikator ${ind.code} berhasil diperbarui.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui indikator.';
      onShowToast(msg, 'error');
    } finally {
      setIsSavingInd(false);
    }
  };

  const handleResetIndicator = async (key: IndicatorKey, code: string) => {
    try {
      await resetIndicatorOverride(key);
      if (editingIndKey === key) {
        const def = SURVEY_INDICATORS.find((d) => d.key === key);
        if (def) {
          setIndTitle(def.title);
          setIndDesc(def.description);
        }
      }
      onShowToast(`Soal indikator ${code} dikembalikan ke teks bawaan.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mereset indikator.';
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
            Tambah & Edit Soal Kuesioner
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

        {/* Sub-tab switcher */}
        <div className="px-6 pt-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setModalTab('custom')}
            className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              modalTab === 'custom'
                ? 'border-blue-900 text-blue-950'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Tambah & Edit Soal Tambahan ({questions.length})
          </button>
          <button
            type="button"
            onClick={() => setModalTab('indicators')}
            className={`px-3.5 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              modalTab === 'indicators'
                ? 'border-blue-900 text-blue-950'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Edit Soal Indikator Utama (U1–U10)
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {modalTab === 'custom' ? (
            <>
              {/* Form Tambah / Edit Pertanyaan Tambahan */}
              <form onSubmit={handleSubmitCustom} className="space-y-4">
                <div>
                  <label
                    htmlFor="question-input"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    {editingId ? 'Edit Soal Kuesioner' : 'Isian Soal Kuesioner Baru'}{' '}
                    <span className="text-rose-600">*</span>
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
                      onClick={resetCustomForm}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                    >
                      Batal Edit
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={isSavingCustom}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl gold-gradient text-blue-950 text-xs font-extrabold shadow-sm hover:brightness-105 disabled:opacity-60 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {isSavingCustom
                      ? 'Menyimpan...'
                      : editingId
                        ? 'Simpan Perubahan Soal'
                        : 'Tambah Soal Kuesioner'}
                  </button>
                </div>
              </form>

              {/* Daftar Pertanyaan Tambahan Tersimpan */}
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
                  Soal Kuesioner Tambahan Tersimpan ({questions.length})
                </h4>
                {questions.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">
                    Belum ada soal tambahan. Gunakan form di atas untuk menambah soal baru, atau
                    buka tab &ldquo;Edit Soal Indikator Utama (U1–U10)&rdquo; untuk mengedit 10
                    soal kuesioner utama.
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
                            P{idx + 1}. {q.question}
                          </p>
                          <p className="text-xs text-slate-500">Opsi: {q.options.join(' · ')}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartEditCustom(q)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold hover:bg-blue-100 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCustom(q.id)}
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
            </>
          ) : (
            <div className="space-y-4">
              {editingIndKey && (
                <form
                  onSubmit={handleSubmitIndicator}
                  className="bg-blue-50/60 border border-blue-200 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-blue-950">
                      Edit Soal Indikator {editingIndKey.toUpperCase()}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingIndKey(null)}
                      className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                  <div>
                    <label
                      htmlFor="ind-title-input"
                      className="block text-xs font-bold text-slate-700 mb-1"
                    >
                      Judul / Pertanyaan Utama <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="ind-title-input"
                      type="text"
                      required
                      maxLength={200}
                      value={indTitle}
                      onChange={(e) => setIndTitle(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ind-desc-input"
                      className="block text-xs font-bold text-slate-700 mb-1"
                    >
                      Penjelasan Soal
                    </label>
                    <textarea
                      id="ind-desc-input"
                      rows={2}
                      maxLength={400}
                      value={indDesc}
                      onChange={(e) => setIndDesc(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingIndKey(null)}
                      className="px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingInd}
                      className="px-4 py-1.5 rounded-xl gold-gradient text-blue-950 text-xs font-extrabold shadow-sm hover:brightness-105 disabled:opacity-60 cursor-pointer"
                    >
                      {isSavingInd ? 'Menyimpan...' : 'Simpan Perubahan'}
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                {indicators.map((ind) => (
                  <div
                    key={ind.key}
                    className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <p className="text-xs sm:text-sm font-bold text-blue-950">
                        <span className="font-mono-tabular mr-1.5">{ind.code}.</span>
                        {ind.title}
                      </p>
                      <p className="text-xs text-slate-500">{ind.description}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEditIndicator(ind)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold hover:bg-blue-100 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResetIndicator(ind.key, ind.code)}
                        title="Kembalikan ke teks bawaan"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold hover:bg-slate-200 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
