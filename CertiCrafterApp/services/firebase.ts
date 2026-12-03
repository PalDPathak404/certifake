import AsyncStorage from '@react-native-async-storage/async-storage';
import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { Auth, getAuth, initializeAuth } from 'firebase/auth';

const firebaseConfig = {
  projectId: 'certicrafter',
  appId: '1:972981243518:web:7b6e3bdc5dfa30e54f922f',
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'AIzaSyA6HVjxGmLqWi-cwYBJVgiWwiVs8StpIJM',
  authDomain: 'certicrafter.firebaseapp.com',
  storageBucket: 'certicrafter.firebasestorage.app',
  messagingSenderId: '972981243518',
};

export const firebaseApp: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

type ReactNativePersistenceFn = (
  storage: typeof AsyncStorage
) => FirebaseAuth.Persistence;

function createFirebaseAuth(app: FirebaseApp): Auth {
  const getReactNativePersistence = (
    FirebaseAuth as typeof FirebaseAuth & {
      getReactNativePersistence?: ReactNativePersistenceFn;
    }
  ).getReactNativePersistence;

  try {
    if (getReactNativePersistence) {
      return initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage),
      });
    }
  } catch {
    // Auth may already be initialized during Fast Refresh; fall back to getAuth.
  }

  return getAuth(app);
}

export const firebaseAuth: Auth = createFirebaseAuth(firebaseApp);

