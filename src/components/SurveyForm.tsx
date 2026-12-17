import React, { useState } from 'react';
import { CheckCircle2, ClipboardCheck, Send } from 'lucide-react';
import { IndicatorMeta, SCORE_OPTIONS } from '../constants/indicators';
import { createSurveyResponse } from '../services/surveyService';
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
  SurveyQuestion,
} from '../types/survey';

interface SurveyFormProps {
  schoolLogo: string;
  indicators: IndicatorMeta[];
  questions: SurveyQuestion[];
  onShowToast: (message: string, variant?: 'success' | 'error') => void;
}

const INITIAL_SCORES: IndicatorScores = {
  u1: 0,
  u2: 0,
  u3: 0,
  u4: 0,
  u5: 0,
  u6: 0,
  u7: 0,
  u8: 0,
  u9: 0,
  u10: 0,
};

export const SurveyForm: React.FC<SurveyFormProps> = ({
  schoolLogo,
  indicators,
  questions,
  onShowToast,
}) => {
  const [nama, setNama] = useState('');
  const [status, setStatus] = useState<RespondentStatus>('Orang tua/wali murid');
  const [kelas, setKelas] = useState<StudentClass>('Kelas 1');
  const [scores, setScores] = useState<IndicatorScores>(INITIAL_SCORES);
  const [selectedTouched, setSelectedTouched] = useState<Record<IndicatorKey, boolean>>({
    u1: false,
    u2: false,
    u3: false,
    u4: false,
    u5: false,
    u6: false,
    u7: false,
    u8: false,
    u9: false,
    u10: false,
  });
  const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({});
  const [penilaianUmum, setPenilaianUmum] = useState<GeneralRating>('Sangat baik');
  const [saranPuas, setSaranPuas] = useState('');
  const [saranPerbaikan, setSaranPerbaikan] = useState('');
  const [saranHarapan, setSaranHarapan] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedName, setSubmittedName] = useState<string | null>(null);

  const answeredCount = Object.values(selectedTouched).filter(Boolean).length;

  const handleScoreSelect = (key: IndicatorKey, value: number) => {
    setScores((prev) => ({ ...prev, [key]: value }));
    setSelectedTouched((prev) => ({ ...prev, [key]: true }));
  };

  const handleCustomSelect = (questionId: string, option: string) => {
    setCustomAnswers((prev) => ({ ...prev, [questionId]: option }));
  };

  const handleReset = () => {
    setNama('');
    setStatus('Orang tua/wali murid');
    setKelas('Kelas 1');
    setScores(INITIAL_SCORES);
    setSelectedTouched({
      u1: false,
      u2: false,
      u3: false,
      u4: false,
      u5: false,
      u6: false,
      u7: false,
      u8: false,
      u9: false,
      u10: false,
    });
    setCustomAnswers({});
    setPenilaianUmum('Sangat baik');
    setSaranPuas('');
    setSaranPerbaikan('');
    setSaranHarapan('');
    setSubmittedName(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nama.trim();
    if (!cleanName) {
      onShowToast('Mohon isi nama responden terlebih dahulu.', 'error');
      return;
    }

    const unanswered = indicators.filter((ind) => !selectedTouched[ind.key]);
    if (unanswered.length > 0) {
      onShowToast(
        `Mohon pilih penilaian untuk seluruh 10 indikator (${unanswered[0].code} belum dipilih).`,
        'error'
      );
      return;
    }

    const unansweredCustomIdx = questions.findIndex((q) => !customAnswers[q.id]);
    if (unansweredCustomIdx !== -1) {
      onShowToast(
        `Mohon pilih jawaban untuk pertanyaan kuisioner tambahan nomor ${unansweredCustomIdx + 1}.`,
        'error'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await createSurveyResponse({
        nama: cleanName,
        status,
        kelas,
        scores,
        customAnswers,
        penilaian_umum: penilaianUmum,
        saran_puas: saranPuas,
        saran_perbaikan: saranPerbaikan,
        saran_harapan: saranHarapan,
        waktu: new Date().toLocaleString('id-ID'),
        isSample: false,
      });
      setSubmittedName(cleanName);
      onShowToast('Terima kasih! Jawaban survei Anda telah tersimpan di Firebase.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim survei.';
      onShowToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submittedName) {
    return (
      <section className="max-w-2xl mx-auto py-8">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm space-y-5">
          <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-extrabold text-blue-950">Survei Berhasil Dikirim</h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
              Terima kasih, <strong className="text-slate-900">{submittedName}</strong>. Partisipasi
              Anda membantu peningkatan mutu pelayanan pendidikan di SDN Bendunganjati.
            </p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={handleReset}
              className="px-6 py-2.5 rounded-xl gold-gradient text-blue-950 text-sm font-extrabold hover:brightness-105 transition cursor-pointer"
            >
              Isi Survei Lagi
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      {/* Banner Intro Sekolah */}
      <div className="blue-gradient rounded-2xl p-6 sm:p-8 text-white shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <img
            src={schoolLogo}
            alt="Logo SDN Bendunganjati"
            referrerPolicy="no-referrer"
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-white/95 p-1.5 object-contain shrink-0"
          />
          <div className="space-y-1.5">
            <p className="text-xs font-semibold tracking-wide text-amber-300">
              Instrumen Evaluasi Mutu Pelayanan Pendidikan
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold leading-tight">
              Survei Kepuasan Masyarakat (SKM) SDN Bendunganjati
            </h1>
            <p className="text-sm text-blue-100 leading-relaxed max-w-3xl">
              Penilaian Anda terhadap 10 indikator layanan sekolah menjadi bahan evaluasi resmi untuk
              meningkatkan kualitas pembelajaran, fasilitas, dan keterbukaan informasi sekolah.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Bagian A: Identitas Responden */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-extrabold text-blue-950">A. Identitas Responden</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Data identitas dijaga kerahasiaannya dan hanya digunakan untuk keperluan analisis
                SKM sekolah.
              </p>
            </div>
            <span className="text-xs font-mono-tabular font-semibold text-slate-500 shrink-0">
              {answeredCount}/10 indikator
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="resp-nama" className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Responden <span className="text-rose-600">*</span>
              </label>
              <input
                id="resp-nama"
                type="text"
                required
                maxLength={MAX_NAME_LENGTH}
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Ibu Siti / Bapak Budi"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div>
              <label htmlFor="resp-status" className="block text-xs font-bold text-slate-700 mb-1.5">
                Status Responden <span className="text-rose-600">*</span>
              </label>
              <select
                id="resp-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as RespondentStatus)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
              >
                {RESPONDENT_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="resp-kelas" className="block text-xs font-bold text-slate-700 mb-1.5">
                Kelas Putra/Putri <span className="text-rose-600">*</span>
              </label>
              <select
                id="resp-kelas"
                value={kelas}
                onChange={(e) => setKelas(e.target.value as StudentClass)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
              >
                {STUDENT_CLASSES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Bagian B: 10 Indikator Pelayanan */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
          <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-blue-950">
                B. Penilaian 10 Indikator Pelayanan Sekolah
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih satu jawaban yang paling sesuai dengan pengalaman Anda. Pilihan &ldquo;Tidak
                Tahu&rdquo; tidak memengaruhi perhitungan IKM.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-900">
              <ClipboardCheck className="w-4 h-4" />
              <span className="font-mono-tabular">{answeredCount} dari 10 terisi</span>
            </div>
          </div>

          <div className="divide-y divide-slate-200">
            {indicators.map((ind) => {
              const currentVal = scores[ind.key];
              const isTouched = selectedTouched[ind.key];
              return (
                <div key={ind.key} className="py-5 first:pt-2 last:pb-2 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-sm font-bold text-blue-950">
                        <span className="font-mono-tabular text-xs font-bold text-blue-800">
                          {ind.code}.
                        </span>
                        <span>{ind.title}</span>
                      </div>
                      <p className="text-xs text-slate-600">{ind.description}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                    {SCORE_OPTIONS.map((opt) => {
                      const active = isTouched && currentVal === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => handleScoreSelect(ind.key, opt.value)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-blue-900 border-blue-900 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300'
                          }`}
                        >
                          {opt.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bagian C: Pertanyaan Kuisioner Tambahan (jika ada dari Admin) */}
        {questions.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-extrabold text-blue-950">
                C. Pertanyaan Kuisioner Tambahan
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pertanyaan tambahan khusus dari sekolah untuk evaluasi layanan lebih lanjut.
              </p>
            </div>

            <div className="divide-y divide-slate-200">
              {questions.map((q, idx) => {
                const selectedOpt = customAnswers[q.id];
                return (
                  <div key={q.id} className="py-4 first:pt-1 last:pb-1 space-y-3">
                    <p className="text-sm font-bold text-blue-950">
                      <span className="font-mono-tabular text-xs text-blue-800 mr-1.5">
                        P{idx + 1}.
                      </span>
                      {q.question}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {q.options.map((opt) => {
                        const active = selectedOpt === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleCustomSelect(q.id, opt)}
                            className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-left text-xs font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bg-blue-900 border-blue-900 text-white'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Bagian Penilaian Umum & Saran */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-extrabold text-blue-950">
              {questions.length > 0 ? 'D' : 'C'}. Penilaian Umum & Masukan Masyarakat
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Berikan kesan umum serta kritik dan saran membangun untuk SDN Bendunganjati.
            </p>
          </div>

          <div>
            <span className="block text-xs font-bold text-slate-700 mb-2">
              Penilaian Umum Terhadap Pelayanan Sekolah <span className="text-rose-600">*</span>
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {GENERAL_RATINGS.map((rating) => {
                const active = penilaianUmum === rating;
                return (
                  <button
                    key={rating}
                    type="button"
                    onClick={() => setPenilaianUmum(rating)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-400 border-amber-500 text-blue-950'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {rating}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="saran-puas" className="block text-xs font-bold text-slate-700 mb-1.5">
                Hal yang Paling Memuaskan
              </label>
              <textarea
                id="saran-puas"
                rows={3}
                maxLength={MAX_FEEDBACK_LENGTH}
                value={saranPuas}
                onChange={(e) => setSaranPuas(e.target.value)}
                placeholder="Tuliskan layanan yang sudah baik..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div>
              <label
                htmlFor="saran-perbaikan"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Saran Perbaikan Pelayanan
              </label>
              <textarea
                id="saran-perbaikan"
                rows={3}
                maxLength={MAX_FEEDBACK_LENGTH}
                value={saranPerbaikan}
                onChange={(e) => setSaranPerbaikan(e.target.value)}
                placeholder="Hal yang perlu ditingkatkan sekolah..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div>
              <label
                htmlFor="saran-harapan"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                Harapan Untuk Sekolah
              </label>
              <textarea
                id="saran-harapan"
                rows={3}
                maxLength={MAX_FEEDBACK_LENGTH}
                value={saranHarapan}
                onChange={(e) => setSaranHarapan(e.target.value)}
                placeholder="Harapan Anda untuk SDN Bendunganjati..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
            <p className="text-xs text-slate-500">
              Pastikan seluruh indikator (U1–U10) telah dipilih sebelum mengirim.
            </p>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl gold-gradient text-blue-950 text-sm font-extrabold shadow-sm hover:brightness-105 disabled:opacity-60 transition cursor-pointer whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              {isSubmitting ? 'Menyimpan Jawaban...' : 'Kirim Jawaban Survei'}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
};
