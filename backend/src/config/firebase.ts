import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import type { AppEnv } from '../config/env.js';
import type { AuthProvider } from '../storage/repository.js';

export function initFirebaseAdmin(env: AppEnv) {
  if (!getApps().length) {
    if (env.firebaseProjectId && env.firebaseClientEmail && env.firebasePrivateKey) {
      initializeApp({
        credential: cert({
          projectId: env.firebaseProjectId,
          clientEmail: env.firebaseClientEmail,
          privateKey: env.firebasePrivateKey,
        }),
      });
    } else {
      // Falls back to GOOGLE_APPLICATION_CREDENTIALS or Firebase Emulators
      initializeApp({ projectId: env.firebaseProjectId || 'wish-app-local' });
    }
  }

  const auth = getAuth();
  const db = getFirestore();
  try {
    db.settings({ preferRest: true });
  } catch {
    // Ignore if Firestore settings were already initialized in a warm serverless container
  }

  const authProvider: AuthProvider = {
    async createUser({ email, password, displayName }) {
      const userRecord = await auth.createUser({ email, password, displayName });
      return { uid: userRecord.uid };
    },
    async verifyIdToken(idToken: string) {
      const decoded = await auth.verifyIdToken(idToken);
      return { uid: decoded.uid, email: decoded.email };
    },
  };

  return { auth, db, authProvider };
}
