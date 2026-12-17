import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
} from 'firebase/firestore';
import {
  DEFAULT_SCHOOL_LOGO,
  DEFAULT_SCHOOL_NAME,
  DEFAULT_SURVEY_TITLE,
  IndicatorMeta,
  SURVEY_INDICATORS,
} from '../constants/indicators';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  GENERAL_RATINGS,
  IndicatorKey,
  IndicatorScores,
  MAX_FEEDBACK_LENGTH,
  MAX_LOGO_DATA_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NIP_LENGTH,
  MAX_OPTION_LENGTH,
  MAX_OPTIONS_COUNT,
  MAX_QUESTION_LENGTH,
  MAX_SIGNATORY_NAME_LENGTH,
  MAX_WAKTU_LENGTH,
  MIN_OPTIONS_COUNT,
  RESPONDENT_STATUSES,
  SchoolSetting,
  SchoolSignatories,
  STUDENT_CLASSES,
  SurveyQuestion,
  SurveyQuestionPayload,
  SurveyResponse,
  SurveyResponsePayload,
} from '../types/survey';

const RESPONSES_COLLECTION = 'responses';
const QUESTIONS_COLLECTION = 'questions';
const INDICATORS_COLLECTION = 'indicators';
const SETTINGS_COLLECTION = 'settings';
const SCHOOL_SETTING_ID = 'school';

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function sanitizeScore(value: number): number {
  const num = Math.round(Number(value));
  if (Number.isNaN(num) || num < 0 || num > 4) return 0;
  return num;
}

function sanitizeScores(scores: IndicatorScores): IndicatorScores {
  return {
    u1: sanitizeScore(scores.u1),
    u2: sanitizeScore(scores.u2),
    u3: sanitizeScore(scores.u3),
    u4: sanitizeScore(scores.u4),
    u5: sanitizeScore(scores.u5),
    u6: sanitizeScore(scores.u6),
    u7: sanitizeScore(scores.u7),
    u8: sanitizeScore(scores.u8),
    u9: sanitizeScore(scores.u9),
    u10: sanitizeScore(scores.u10),
  };
}

function sanitizeCustomAnswers(raw?: Record<string, string>): Record<string, string> {
  if (!raw || typeof raw !== 'object') return {};
  const entries = Object.entries(raw)
    .slice(0, 30)
    .map(([k, v]) => [clampString(k, 128), clampString(String(v ?? ''), MAX_OPTION_LENGTH)])
    .filter(([k, v]) => k.length > 0 && v.length > 0);
  return Object.fromEntries(entries);
}

export function sanitizeResponsePayload(payload: SurveyResponsePayload): SurveyResponsePayload {
  const nama = clampString(payload.nama, MAX_NAME_LENGTH);
  if (!nama) {
    throw new Error('Nama responden wajib diisi.');
  }
  const status = RESPONDENT_STATUSES.includes(payload.status)
    ? payload.status
    : 'Orang tua/wali murid';
  const kelas = STUDENT_CLASSES.includes(payload.kelas) ? payload.kelas : 'Tidak berlaku';
  const penilaian_umum = GENERAL_RATINGS.includes(payload.penilaian_umum)
    ? payload.penilaian_umum
    : 'Baik';
  const waktu = clampString(payload.waktu || new Date().toLocaleString('id-ID'), MAX_WAKTU_LENGTH);

  return {
    nama,
    status,
    kelas,
    scores: sanitizeScores(payload.scores),
    customAnswers: sanitizeCustomAnswers(payload.customAnswers),
    penilaian_umum,
    saran_puas: clampString(payload.saran_puas || '', MAX_FEEDBACK_LENGTH),
    saran_perbaikan: clampString(payload.saran_perbaikan || '', MAX_FEEDBACK_LENGTH),
    saran_harapan: clampString(payload.saran_harapan || '', MAX_FEEDBACK_LENGTH),
    waktu: waktu || new Date().toLocaleString('id-ID'),
    isSample: Boolean(payload.isSample),
  };
}

export async function createSurveyResponse(payload: SurveyResponsePayload): Promise<string> {
  const clean = sanitizeResponsePayload(payload);
  try {
    const colRef = collection(db, RESPONSES_COLLECTION);
    const docRef = await addDoc(colRef, {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, RESPONSES_COLLECTION);
  }
}

export async function updateSurveyResponse(
  id: string,
  partial: Pick<
    SurveyResponsePayload,
    | 'nama'
    | 'status'
    | 'kelas'
    | 'scores'
    | 'penilaian_umum'
    | 'saran_puas'
    | 'saran_perbaikan'
    | 'saran_harapan'
  >
): Promise<void> {
  const nama = clampString(partial.nama, MAX_NAME_LENGTH);
  if (!nama) {
    throw new Error('Nama responden tidak boleh kosong.');
  }
  const path = `${RESPONSES_COLLECTION}/${id}`;
  try {
    const docRef = doc(db, RESPONSES_COLLECTION, id);
    await updateDoc(docRef, {
      nama,
      status: RESPONDENT_STATUSES.includes(partial.status)
        ? partial.status
        : 'Orang tua/wali murid',
      kelas: STUDENT_CLASSES.includes(partial.kelas) ? partial.kelas : 'Tidak berlaku',
      scores: sanitizeScores(partial.scores),
      penilaian_umum: GENERAL_RATINGS.includes(partial.penilaian_umum)
        ? partial.penilaian_umum
        : 'Baik',
      saran_puas: clampString(partial.saran_puas || '', MAX_FEEDBACK_LENGTH),
      saran_perbaikan: clampString(partial.saran_perbaikan || '', MAX_FEEDBACK_LENGTH),
      saran_harapan: clampString(partial.saran_harapan || '', MAX_FEEDBACK_LENGTH),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSurveyResponse(id: string): Promise<void> {
  const path = `${RESPONSES_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, RESPONSES_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeResponses(
  onData: (items: SurveyResponse[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, RESPONSES_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(500)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: SurveyResponse[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          nama: data.nama ?? 'Tanpa Nama',
          status: data.status ?? 'Orang tua/wali murid',
          kelas: data.kelas ?? 'Tidak berlaku',
          scores: data.scores ?? {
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
          },
          customAnswers: data.customAnswers ?? {},
          penilaian_umum: data.penilaian_umum ?? 'Baik',
          saran_puas: data.saran_puas ?? '',
          saran_perbaikan: data.saran_perbaikan ?? '',
          saran_harapan: data.saran_harapan ?? '',
          waktu: data.waktu ?? '-',
          isSample: Boolean(data.isSample),
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, RESPONSES_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

// Dynamic Questionnaire Questions CRUD
function sanitizeQuestionPayload(payload: SurveyQuestionPayload): SurveyQuestionPayload {
  const question = clampString(payload.question, MAX_QUESTION_LENGTH);
  if (question.length < 3) {
    throw new Error('Isian soal pertanyaan minimal 3 karakter.');
  }
  const options = (payload.options || [])
    .map((opt) => clampString(opt, MAX_OPTION_LENGTH))
    .filter((opt) => opt.length > 0)
    .slice(0, MAX_OPTIONS_COUNT);
  if (options.length < MIN_OPTIONS_COUNT) {
    throw new Error('Minimal sediakan 2 opsi jawaban yang terisi.');
  }
  return { question, options };
}

export async function createSurveyQuestion(payload: SurveyQuestionPayload): Promise<string> {
  const clean = sanitizeQuestionPayload(payload);
  try {
    const docRef = await addDoc(collection(db, QUESTIONS_COLLECTION), {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, QUESTIONS_COLLECTION);
  }
}

export async function updateSurveyQuestion(
  id: string,
  payload: SurveyQuestionPayload
): Promise<void> {
  const clean = sanitizeQuestionPayload(payload);
  const path = `${QUESTIONS_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, QUESTIONS_COLLECTION, id), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSurveyQuestion(id: string): Promise<void> {
  const path = `${QUESTIONS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, QUESTIONS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeQuestions(
  onData: (items: SurveyQuestion[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, QUESTIONS_COLLECTION),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: SurveyQuestion[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          question: data.question ?? '',
          options: Array.isArray(data.options) ? data.options : [],
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, QUESTIONS_COLLECTION);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function fetchSchoolSetting(): Promise<SchoolSetting> {
  const path = `${SETTINGS_COLLECTION}/${SCHOOL_SETTING_ID}`;
  try {
    const snap = await getDoc(doc(db, SETTINGS_COLLECTION, SCHOOL_SETTING_ID));
    if (snap.exists()) {
      const data = snap.data();
      return {
        schoolName: data.schoolName || DEFAULT_SCHOOL_NAME,
        surveyTitle: data.surveyTitle || DEFAULT_SURVEY_TITLE,
        logoData: data.logoData || DEFAULT_SCHOOL_LOGO,
        kopSuratData: typeof data.kopSuratData === 'string' ? data.kopSuratData : '',
        kopSuratName: typeof data.kopSuratName === 'string' ? data.kopSuratName : '',
        kopSuratRatio: typeof data.kopSuratRatio === 'number' ? data.kopSuratRatio : undefined,
        principalName: typeof data.principalName === 'string' ? data.principalName : '',
        principalNip: typeof data.principalNip === 'string' ? data.principalNip : '',
        committeeName: typeof data.committeeName === 'string' ? data.committeeName : '',
        updatedAt: data.updatedAt ?? null,
        updatedBy: data.updatedBy || '',
      };
    }
    return {
      schoolName: DEFAULT_SCHOOL_NAME,
      surveyTitle: DEFAULT_SURVEY_TITLE,
      logoData: DEFAULT_SCHOOL_LOGO,
      kopSuratData: '',
      kopSuratName: '',
      principalName: '',
      principalNip: '',
      committeeName: '',
      updatedBy: '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSchoolLogo(logoData: string, updatedBy = 'admin'): Promise<void> {
  if (logoData.length > MAX_LOGO_DATA_LENGTH) {
    throw new Error('Ukuran file logo melebihi batas penyimpanan (maksimal 200KB setelah kompresi).');
  }
  const path = `${SETTINGS_COLLECTION}/${SCHOOL_SETTING_ID}`;
  try {
    await setDoc(
      doc(db, SETTINGS_COLLECTION, SCHOOL_SETTING_ID),
      {
        schoolName: DEFAULT_SCHOOL_NAME,
        surveyTitle: DEFAULT_SURVEY_TITLE,
        logoData,
        updatedAt: serverTimestamp(),
        updatedBy: updatedBy.slice(0, 128) || 'admin',
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveKopSurat(
  kopSuratData: string,
  kopSuratName: string,
  kopSuratRatio: number,
  currentLogoData: string,
  updatedBy = 'admin'
): Promise<void> {
  const path = `${SETTINGS_COLLECTION}/${SCHOOL_SETTING_ID}`;
  try {
    await setDoc(
      doc(db, SETTINGS_COLLECTION, SCHOOL_SETTING_ID),
      {
        schoolName: DEFAULT_SCHOOL_NAME,
        surveyTitle: DEFAULT_SURVEY_TITLE,
        logoData: currentLogoData || DEFAULT_SCHOOL_LOGO,
        kopSuratData,
        kopSuratName: kopSuratName.slice(0, 160),
        kopSuratRatio: Math.min(30, Math.max(0.1, Number(kopSuratRatio) || 4)),
        updatedAt: serverTimestamp(),
        updatedBy: updatedBy.slice(0, 128) || 'admin',
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearKopSurat(currentLogoData: string, updatedBy = 'admin'): Promise<void> {
  const path = `${SETTINGS_COLLECTION}/${SCHOOL_SETTING_ID}`;
  try {
    await setDoc(
      doc(db, SETTINGS_COLLECTION, SCHOOL_SETTING_ID),
      {
        schoolName: DEFAULT_SCHOOL_NAME,
        surveyTitle: DEFAULT_SURVEY_TITLE,
        logoData: currentLogoData || DEFAULT_SCHOOL_LOGO,
        kopSuratData: '',
        kopSuratName: '',
        kopSuratRatio: 4,
        updatedAt: serverTimestamp(),
        updatedBy: updatedBy.slice(0, 128) || 'admin',
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveSchoolSignatories(
  signatories: SchoolSignatories,
  currentLogoData: string,
  updatedBy = 'admin'
): Promise<SchoolSignatories> {
  const clean: SchoolSignatories = {
    principalName: clampString(signatories.principalName || '', MAX_SIGNATORY_NAME_LENGTH),
    principalNip: clampString(signatories.principalNip || '', MAX_NIP_LENGTH),
    committeeName: clampString(signatories.committeeName || '', MAX_SIGNATORY_NAME_LENGTH),
  };
  const path = `${SETTINGS_COLLECTION}/${SCHOOL_SETTING_ID}`;
  try {
    await setDoc(
      doc(db, SETTINGS_COLLECTION, SCHOOL_SETTING_ID),
      {
        schoolName: DEFAULT_SCHOOL_NAME,
        surveyTitle: DEFAULT_SURVEY_TITLE,
        logoData: currentLogoData || DEFAULT_SCHOOL_LOGO,
        principalName: clean.principalName,
        principalNip: clean.principalNip,
        committeeName: clean.committeeName,
        updatedAt: serverTimestamp(),
        updatedBy: updatedBy.slice(0, 128) || 'admin',
      },
      { merge: true }
    );
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveIndicatorOverride(
  key: IndicatorKey,
  code: string,
  title: string,
  description: string
): Promise<void> {
  const cleanTitle = clampString(title, 200);
  if (cleanTitle.length < 3) {
    throw new Error('Judul soal indikator minimal 3 karakter.');
  }
  const cleanDesc = clampString(description || '', 400);
  const path = `${INDICATORS_COLLECTION}/${key}`;
  try {
    await setDoc(doc(db, INDICATORS_COLLECTION, key), {
      code: clampString(code, 10),
      title: cleanTitle,
      description: cleanDesc,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function resetIndicatorOverride(key: IndicatorKey): Promise<void> {
  const path = `${INDICATORS_COLLECTION}/${key}`;
  try {
    await deleteDoc(doc(db, INDICATORS_COLLECTION, key));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeIndicators(
  onData: (items: IndicatorMeta[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, INDICATORS_COLLECTION), limit(20));
  return onSnapshot(
    q,
    (snapshot) => {
      const overrides = new Map<string, { title: string; description: string }>();
      snapshot.docs.forEach((d) => {
        const data = d.data();
        if (typeof data.title === 'string' && data.title.trim()) {
          overrides.set(d.id, {
            title: data.title,
            description: typeof data.description === 'string' ? data.description : '',
          });
        }
      });

      const merged = SURVEY_INDICATORS.map((base) => {
        const ov = overrides.get(base.key);
        return ov
          ? {
              ...base,
              title: ov.title,
              description: ov.description,
            }
          : base;
      });
      onData(merged);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, INDICATORS_COLLECTION);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

