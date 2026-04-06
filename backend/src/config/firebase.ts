import admin from 'firebase-admin';
import { config } from './index.js';

let firebaseApp: admin.app.App | null = null;

export function initializeFirebase(): admin.app.App {
  if (firebaseApp) {
    return firebaseApp;
  }

  if (!config.firebase.projectId || !config.firebase.clientEmail || !config.firebase.privateKey) {
    throw new Error(
      'Firebase configuration is incomplete. Please ensure the following environment variables are set:\n' +
      '- FIREBASE_PROJECT_ID\n' +
      '- FIREBASE_CLIENT_EMAIL\n' +
      '- FIREBASE_PRIVATE_KEY'
    );
  }

  const serviceAccount: admin.ServiceAccount = {
    projectId: config.firebase.projectId,
    clientEmail: config.firebase.clientEmail,
    privateKey: config.firebase.privateKey.replace(/\\n/g, '\n'),
  };

  try {
    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      storageBucket: `${config.firebase.projectId}.appspot.com`,
    });

    console.log('Firebase initialized successfully');
    return firebaseApp;
  } catch (error) {
    console.error('Failed to initialize Firebase:', error);
    throw error;
  }
}

export function getFirebaseApp(): admin.app.App {
  if (!firebaseApp) {
    return initializeFirebase();
  }
  return firebaseApp;
}

export function getFirestore(): admin.firestore.Firestore {
  return getFirebaseApp().firestore();
}

export function getStorage(): admin.storage.Storage {
  return getFirebaseApp().storage();
}

export function getAuth(): admin.auth.Auth {
  return getFirebaseApp().auth();
}

export function isFirebaseInitialized(): boolean {
  return firebaseApp !== null;
}
