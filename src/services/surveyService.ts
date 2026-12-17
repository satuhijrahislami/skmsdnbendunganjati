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
} from '../constants/indicators';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  GENERAL_RATINGS,
  IndicatorScores,
  MAX_FEEDBACK_LENGTH,
  MAX_LOGO_DATA_LENGTH,
  MAX_NAME_LENGTH,
  MAX_WAKTU_LENGTH,
  RESPONDENT_STATUSES,
  SchoolSetting,
  STUDENT_CLASSES,
  SurveyResponse,
  SurveyResponsePayload,
} from '../types/survey';

const RESPONSES_COLLECTION = 'responses';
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
    'nama' | 'status' | 'kelas' | 'penilaian_umum' | 'saran_perbaikan'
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
      penilaian_umum: GENERAL_RATINGS.includes(partial.penilaian_umum)
        ? partial.penilaian_umum
        : 'Baik',
      saran_perbaikan: clampString(partial.saran_perbaikan || '', MAX_FEEDBACK_LENGTH),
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
        updatedAt: data.updatedAt ?? null,
        updatedBy: data.updatedBy || '',
      };
    }
    return {
      schoolName: DEFAULT_SCHOOL_NAME,
      surveyTitle: DEFAULT_SURVEY_TITLE,
      logoData: DEFAULT_SCHOOL_LOGO,
      updatedBy: '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSchoolLogo(logoData: string, uid: string): Promise<void> {
  if (logoData.length > MAX_LOGO_DATA_LENGTH) {
    throw new Error('Ukuran file logo melebihi batas penyimpanan (maksimal 200KB setelah kompresi).');
  }
  const path = `${SETTINGS_COLLECTION}/${SCHOOL_SETTING_ID}`;
  try {
    await setDoc(doc(db, SETTINGS_COLLECTION, SCHOOL_SETTING_ID), {
      schoolName: DEFAULT_SCHOOL_NAME,
      surveyTitle: DEFAULT_SURVEY_TITLE,
      logoData,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function checkIsExtraAdmin(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}
