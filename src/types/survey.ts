import { Timestamp } from 'firebase/firestore';

export const RESPONDENT_STATUSES = [
  'Orang tua/wali murid',
  'Masyarakat sekitar',
  'Tokoh masyarakat',
  'Pengguna layanan lainnya',
] as const;

export type RespondentStatus = (typeof RESPONDENT_STATUSES)[number];

export const STUDENT_CLASSES = [
  'Kelas 1',
  'Kelas 2',
  'Kelas 3',
  'Kelas 4',
  'Kelas 5',
  'Kelas 6',
  'Tidak berlaku',
] as const;

export type StudentClass = (typeof STUDENT_CLASSES)[number];

export const GENERAL_RATINGS = [
  'Sangat baik',
  'Baik',
  'Cukup',
  'Kurang baik',
  'Sangat kurang',
] as const;

export type GeneralRating = (typeof GENERAL_RATINGS)[number];

export type IndicatorKey =
  | 'u1'
  | 'u2'
  | 'u3'
  | 'u4'
  | 'u5'
  | 'u6'
  | 'u7'
  | 'u8'
  | 'u9'
  | 'u10';

export type IndicatorScores = Record<IndicatorKey, number>;

export interface SurveyQuestionPayload {
  question: string;
  options: string[];
}

export interface SurveyQuestion extends SurveyQuestionPayload {
  id: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SurveyResponsePayload {
  nama: string;
  status: RespondentStatus;
  kelas: StudentClass;
  scores: IndicatorScores;
  customAnswers?: Record<string, string>;
  penilaian_umum: GeneralRating;
  saran_puas: string;
  saran_perbaikan: string;
  saran_harapan: string;
  waktu: string;
  isSample: boolean;
}

export interface SurveyResponse extends SurveyResponsePayload {
  id: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SchoolSignatories {
  principalName: string;
  principalNip: string;
  committeeName: string;
}

export interface SchoolSetting {
  schoolName: string;
  surveyTitle: string;
  logoData: string;
  kopSuratData?: string;
  kopSuratName?: string;
  kopSuratRatio?: number;
  principalName?: string;
  principalNip?: string;
  committeeName?: string;
  updatedAt?: Timestamp | null;
  updatedBy: string;
}

export type IkmCategory = 'Sangat Baik' | 'Baik' | 'Kurang Baik' | 'Tidak Baik' | 'Belum Ada Data';

export interface IndicatorAnalysis {
  key: IndicatorKey;
  code: string;
  label: string;
  validCount: number;
  averageScore: number;
  ikmValue: number;
  category: IkmCategory;
}

export interface IkmSummary {
  totalResponses: number;
  overallAverage: number;
  overallIkm: number;
  overallCategory: IkmCategory;
  overallGrade: string;
  indicators: IndicatorAnalysis[];
}

// Blueprint volumetric constraints (must stay synchronized with firebase-blueprint.json & firestore.rules)
export const MAX_NAME_LENGTH = 100;
export const MAX_FEEDBACK_LENGTH = 1000;
export const MAX_WAKTU_LENGTH = 64;
export const MAX_LOGO_DATA_LENGTH = 200000;
export const MAX_KOP_DATA_LENGTH = 450000;
export const MAX_QUESTION_LENGTH = 300;
export const MAX_OPTION_LENGTH = 120;
export const MAX_SIGNATORY_NAME_LENGTH = 120;
export const MAX_NIP_LENGTH = 60;
export const MIN_OPTIONS_COUNT = 2;
export const MAX_OPTIONS_COUNT = 6;
