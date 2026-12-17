import {
  IkmCategory,
  IkmSummary,
  IndicatorAnalysis,
  IndicatorKey,
  SurveyResponse,
  SurveyResponsePayload,
} from '../types/survey';

export interface IndicatorMeta {
  key: IndicatorKey;
  code: string;
  title: string;
  description: string;
}

export const SURVEY_INDICATORS: IndicatorMeta[] = [
  {
    key: 'u1',
    code: 'U1',
    title: 'Kesesuaian Persyaratan Pelayanan',
    description: 'Kejelasan dan kesesuaian syarat administrasi, PPDB, serta layanan kesiswaan.',
  },
  {
    key: 'u2',
    code: 'U2',
    title: 'Kemudahan Prosedur Pelayanan',
    description: 'Kemudahan alur dan tata cara pengurusan layanan pendidikan di sekolah.',
  },
  {
    key: 'u3',
    code: 'U3',
    title: 'Kecepatan & Ketepatan Waktu Pelayanan',
    description: 'Ketepatan waktu penyelesaian pelayanan dan jadwal kegiatan pembelajaran.',
  },
  {
    key: 'u4',
    code: 'U4',
    title: 'Kewajaran & Transparansi Biaya',
    description: 'Kejelasan informasi biaya (bebas pungli / sesuai ketentuan resmi sekolah).',
  },
  {
    key: 'u5',
    code: 'U5',
    title: 'Kesesuaian Produk & Hasil Pelayanan',
    description: 'Kualitas hasil pembelajaran, rapor, dan dokumen layanan administrasi siswa.',
  },
  {
    key: 'u6',
    code: 'U6',
    title: 'Kompetensi Guru & Tenaga Kependidikan',
    description: 'Kemampuan, pengetahuan, dan keahlian pendidik serta staf sekolah.',
  },
  {
    key: 'u7',
    code: 'U7',
    title: 'Perilaku & Keramahan Pelaksana Layanan',
    description: 'Kesopanan, keramahan, dan kepedulian guru serta staf dalam melayani.',
  },
  {
    key: 'u8',
    code: 'U8',
    title: 'Kualitas Sarana & Prasarana Sekolah',
    description: 'Kebersihan, kenyamanan ruang kelas, sanitasi, dan fasilitas belajar.',
  },
  {
    key: 'u9',
    code: 'U9',
    title: 'Penanganan Pengaduan, Saran & Masukan',
    description: 'Kecepatan dan ketanggapan sekolah menindaklanjuti keluhan atau masukan.',
  },
  {
    key: 'u10',
    code: 'U10',
    title: 'Keterbukaan Informasi & Komunikasi',
    description: 'Kejelasan komunikasi informasi sekolah kepada orang tua dan masyarakat.',
  },
];

export const SCORE_OPTIONS = [
  { value: 4, label: 'Sangat Baik', shortLabel: '4 · Sangat Baik' },
  { value: 3, label: 'Baik', shortLabel: '3 · Baik' },
  { value: 2, label: 'Kurang Baik', shortLabel: '2 · Kurang Baik' },
  { value: 1, label: 'Tidak Baik', shortLabel: '1 · Tidak Baik' },
  { value: 0, label: 'Tidak Tahu / Tidak Pernah Mengalami', shortLabel: '0 · Tidak Tahu' },
] as const;

export function classifyIkm(ikm: number, hasData = true): { category: IkmCategory; grade: string } {
  if (!hasData) {
    return { category: 'Belum Ada Data', grade: '-' };
  }
  if (ikm >= 88.31) return { category: 'Sangat Baik', grade: 'A' };
  if (ikm >= 76.61) return { category: 'Baik', grade: 'B' };
  if (ikm >= 65.0) return { category: 'Kurang Baik', grade: 'C' };
  return { category: 'Tidak Baik', grade: 'D' };
}

export function calculateIkmSummary(
  responses: SurveyResponse[],
  indicatorsList: IndicatorMeta[] = SURVEY_INDICATORS
): IkmSummary {
  const totalResponses = responses.length;

  let grandScoreSum = 0;
  let grandValidCount = 0;

  const indicators: IndicatorAnalysis[] = indicatorsList.map((ind) => {
    let scoreSum = 0;
    let validCount = 0;

    for (const r of responses) {
      const val = r.scores?.[ind.key] ?? 0;
      if (val >= 1 && val <= 4) {
        scoreSum += val;
        validCount += 1;
      }
    }

    const averageScore = validCount > 0 ? scoreSum / validCount : 0;
    // Formula: IKM = (Total skor diperoleh / Total skor maksimal) * 100
    // where max score per valid response = 4
    const ikmValue = validCount > 0 ? (scoreSum / (validCount * 4)) * 100 : 0;
    const { category } = classifyIkm(ikmValue, validCount > 0);

    grandScoreSum += scoreSum;
    grandValidCount += validCount;

    return {
      key: ind.key,
      code: ind.code,
      label: ind.title,
      validCount,
      averageScore,
      ikmValue,
      category,
    };
  });

  const overallAverage = grandValidCount > 0 ? grandScoreSum / grandValidCount : 0;
  const overallIkm = grandValidCount > 0 ? (grandScoreSum / (grandValidCount * 4)) * 100 : 0;
  const { category: overallCategory, grade: overallGrade } = classifyIkm(
    overallIkm,
    grandValidCount > 0
  );

  return {
    totalResponses,
    overallAverage,
    overallIkm,
    overallCategory,
    overallGrade,
    indicators,
  };
}

export const DEFAULT_SCHOOL_NAME = 'SDN BENDUNGANJATI';
export const DEFAULT_SURVEY_TITLE =
  'Survei Kepuasan Masyarakat Terhadap Pelayanan Pendidikan SDN Bendunganjati';

// Crisp built-in SVG emblem fallback so logo never breaks
export const DEFAULT_SCHOOL_LOGO =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
      <rect width="120" height="120" rx="24" fill="#172554"/>
      <path d="M60 16L98 32V60C98 83 81.5 99.5 60 106C38.5 99.5 22 83 22 60V32L60 16Z" fill="#1e3a8a" stroke="#fbbf24" stroke-width="4"/>
      <path d="M38 48L60 36L82 48L60 60L38 48Z" fill="#fbbf24"/>
      <path d="M44 54V72C44 76 51 81 60 81C69 81 76 76 76 72V54L60 63L44 54Z" fill="#ffffff"/>
      <text x="60" y="96" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="11" fill="#fcd34d">SDN BJ</text>
    </svg>`
  );

export function buildSampleResponses(): SurveyResponsePayload[] {
  const now = new Date().toLocaleString('id-ID');
  return [
    {
      nama: 'Siti Aminah (Contoh)',
      status: 'Orang tua/wali murid',
      kelas: 'Kelas 4',
      scores: { u1: 4, u2: 4, u3: 4, u4: 4, u5: 4, u6: 4, u7: 4, u8: 3, u9: 4, u10: 4 },
      penilaian_umum: 'Sangat baik',
      saran_puas: 'Guru sangat komunikatif dan ramah membimbing siswa.',
      saran_perbaikan: 'Penambahan tempat berteduh di area penjemputan siswa.',
      saran_harapan: 'Semoga prestasi akademik dan non-akademik SDN Bendunganjati terus meningkat.',
      waktu: now,
      isSample: true,
    },
    {
      nama: 'Budi Santoso (Contoh)',
      status: 'Orang tua/wali murid',
      kelas: 'Kelas 2',
      scores: { u1: 4, u2: 3, u3: 4, u4: 4, u5: 3, u6: 4, u7: 4, u8: 3, u9: 3, u10: 4 },
      penilaian_umum: 'Baik',
      saran_puas: 'Pelayanan administrasi surat-surat sekolah cepat dan jelas.',
      saran_perbaikan: 'Perawatan kebersihan toilet siswa agar lebih rutin.',
      saran_harapan: 'Lingkungan belajar semakin nyaman dan aman untuk anak.',
      waktu: now,
      isSample: true,
    },
    {
      nama: 'H. Ahmad Fauzi (Contoh)',
      status: 'Tokoh masyarakat',
      kelas: 'Tidak berlaku',
      scores: { u1: 4, u2: 4, u3: 3, u4: 4, u5: 4, u6: 4, u7: 4, u8: 4, u9: 0, u10: 4 },
      penilaian_umum: 'Sangat baik',
      saran_puas: 'Transparansi program sekolah dan keterlibatan masyarakat sangat baik.',
      saran_perbaikan: '',
      saran_harapan: 'Sinergi sekolah dengan warga sekitar terus terjaga.',
      waktu: now,
      isSample: true,
    },
  ];
}
