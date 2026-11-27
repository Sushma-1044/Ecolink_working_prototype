import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Secondary Firebase app configured specifically with the Google Calendar OAuth project
// provisioned via set_up_oauth so Google Calendar tokens carry the approved calendar.events scope.
const calendarFirebaseConfig = {
  projectId: 'gen-lang-client-0568465004',
  appId: '1:232214830682:web:3c2edbfbb4badd06024263',
  apiKey: firebaseConfig.apiKey,
  authDomain: 'gen-lang-client-0568465004.firebaseapp.com',
  storageBucket: 'gen-lang-client-0568465004.firebasestorage.app',
  messagingSenderId: '232214830682',
};

const existingCalendarApp = getApps().find((a) => a.name === 'calendarOAuth');
const calendarApp = existingCalendarApp ?? initializeApp(calendarFirebaseConfig, 'calendarOAuth');
const calendarAuth = getAuth(calendarApp);

const primaryProvider = new GoogleAuthProvider();
const calendarProvider = new GoogleAuthProvider();
calendarProvider.addScope('https://www.googleapis.com/auth/calendar.events');

// In-memory cache ONLY for Google Calendar OAuth access token (never localStorage/sessionStorage).
let cachedCalendarToken: string | null = null;
let isSigningInCalendar = false;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export async function signInWithGoogleWorkspace(): Promise<User> {
  const result = await signInWithPopup(auth, primaryProvider);
  return result.user;
}

export async function signOutAll(): Promise<void> {
  cachedCalendarToken = null;
  await Promise.allSettled([signOut(auth), signOut(calendarAuth)]);
}

export function initCalendarAuthListener(
  onTokenStateChange: (hasToken: boolean, calendarUser: User | null) => void
) {
  return onAuthStateChanged(calendarAuth, (user) => {
    if (user && cachedCalendarToken) {
      onTokenStateChange(true, user);
    } else if (!isSigningInCalendar) {
      cachedCalendarToken = null;
      onTokenStateChange(false, user);
    }
  });
}

export async function connectGoogleCalendar(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningInCalendar = true;
    const result = await signInWithPopup(calendarAuth, calendarProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to obtain Google Calendar access token.');
    }
    cachedCalendarToken = credential.accessToken;
    return { user: result.user, accessToken: cachedCalendarToken };
  } finally {
    isSigningInCalendar = false;
  }
}

export async function disconnectGoogleCalendar(): Promise<void> {
  cachedCalendarToken = null;
  await signOut(calendarAuth);
}

export function getCalendarAccessToken(): string | null {
  return cachedCalendarToken;
}

export function clearCalendarAccessToken(): void {
  cachedCalendarToken = null;
}
