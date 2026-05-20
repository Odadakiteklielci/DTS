import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup, 
  signInWithCredential,
  GoogleAuthProvider, 
  signOut, 
  User as FirebaseUser 
} from 'firebase/auth';
import { Capacitor } from '@capacitor/core';

import {
  getFirestore, 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  collection, 
  getDocs, 
  query, 
  where, 
  writeBatch,
  deleteDoc,
  serverTimestamp,
  onSnapshot,
  arrayUnion,
  arrayRemove,
  addDoc,
  orderBy,
  limit,
  getDocFromServer
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { UserProfile, UserRole, StopFeedback } from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

let isQuotaExhausted = false;

export const setQuotaExhausted = (exhausted: boolean) => {
  isQuotaExhausted = exhausted;
};

export const getQuotaExhausted = () => isQuotaExhausted;

const handleFirestoreError = (error: any, operationType: OperationType, path: string | null) => {
  if (error.code === 'resource-exhausted' || (error.message && error.message.includes('resource-exhausted'))) {
    console.warn(`Firestore quota exceeded during ${operationType} on ${path}. Disabling writes.`);
    isQuotaExhausted = true;
  }

  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  };

  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
};

// Test connection to Firestore
async function testConnection(retries = 3) {
  console.log("Testing Firestore connection with config:", {
    projectId: firebaseConfig.projectId,
    databaseId: firebaseConfig.firestoreDatabaseId
  });
  
  for (let i = 0; i < retries; i++) {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      console.log("Firestore connection successful.");
      return;
    } catch (error) {
      const isOffline = error instanceof Error && error.message.includes('the client is offline');
      if (isOffline && i < retries - 1) {
        console.warn(`Firestore connection attempt ${i + 1} failed (offline). Retrying in 2s...`);
        await new Promise(resolve => setTimeout(resolve, 2000));
        continue;
      }
      
      if (isOffline) {
        console.error("Please check your Firebase configuration. The client is offline.");
      } else {
        console.error("Firestore connection test error:", error);
      }
      break;
    }
  }
}
testConnection();

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const signInWithGoogle = async () => {
  const platform = Capacitor.getPlatform();
  console.log('Sign in platform:', platform);

  if (platform === 'android' || platform === 'ios') {
    // Android/iOS'da native Google Sign-In kullan
    try {
      const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');

      const result = await FirebaseAuthentication.signInWithGoogle({
          mode: 'popup',
        });

      if (!result.credential) {
        throw new Error("Google kimlik bilgisi alınamadı. Native oturum açma başarısız oldu.");
      }

      // Native credential ile Firebase auth'a bağlan
      const credential = GoogleAuthProvider.credential(
        result.credential.idToken,
        result.credential.accessToken
      );

      const userCredential = await signInWithCredential(auth, credential);
      return userCredential.user;
    } catch (error: any) {
      console.error("Native Google Sign In Error:", error);
      // Native hata alırsa web fallback'e DÜŞMEMELİ çünkü Android'de localhost hatası verir.
      throw error;
    }
  } else {
    // Sadece Web tarayıcıda popup kullan
    return signInWithPopup(auth, googleProvider)
      .then(result => result.user)
      .catch(error => {
        if (error.code !== 'auth/popup-closed-by-user' && error.code !== 'auth/cancelled-popup-request') {
          console.error("Web Google Sign In Error:", error);
        }
        throw error;
      });
  }
};

// Eski redirect result (artık kullanılmıyor, geriye dönük uyumluluk için)
export const getGoogleRedirectResult = async () => null;

export const logout = async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Logout Error:", error);
    throw error;
  }
};

export const checkUsernameAvailable = async (username: string) => {
  try {
    const usernameDoc = await getDoc(doc(db, 'usernames', username.toLowerCase()));
    return !usernameDoc.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `usernames/${username}`);
  }
};

export const registerUser = async (user: FirebaseUser, username: string, displayName: string, role: UserRole = 'passenger', photoURL?: string) => {
  try {
    const batch = writeBatch(db);
    const userRef = doc(db, 'users', user.uid);
    const usernameRef = doc(db, 'usernames', username.toLowerCase());

    const userData: UserProfile = {
      uid: user.uid,
      email: user.email || '',
      displayName: displayName || user.displayName || '',
      username: username.toLowerCase(),
      role: (username.toLowerCase() === 'adminimben78' || user.email?.toLowerCase() === 'harunreis01@gmail.com') ? 'super_admin' : role,
      createdAt: Date.now(),
      photoURL: photoURL || user.photoURL || ''
    };

    batch.set(userRef, userData);
    batch.set(usernameRef, { uid: user.uid });

    await batch.commit();
    return userData;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
};

export const ensureUserProfile = async (user: FirebaseUser): Promise<UserProfile | null> => {
  try {
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    if (userDoc.exists()) {
      const userData = userDoc.data() as UserProfile;
      // Auto-upgrade super admin email
      if (user.email?.toLowerCase() === 'harunreis01@gmail.com' && userData.role !== 'super_admin') {
        await updateDoc(doc(db, 'users', user.uid), { role: 'super_admin' });
        userData.role = 'super_admin';
      }
      return userData;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
  }
};

export const getAllUsers = (callback: (users: UserProfile[]) => void, onError?: (error: any) => void) => {
  return onSnapshot(collection(db, 'users'), (snap) => {
    const users = snap.docs.map(doc => doc.data() as UserProfile);
    callback(users);
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, 'users');
    if (onError) onError(error);
  });
};

export const updateUserRole = async (uid: string, role: UserRole) => {
  try {
    await updateDoc(doc(db, 'users', uid), { role });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
};

export const updateUserProfile = async (uid: string, data: Partial<UserProfile>) => {
  try {
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, data);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
};

export const deleteUserAccount = async (userToDelete: UserProfile) => {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', userToDelete.uid));
    if (userToDelete.username) {
      batch.delete(doc(db, 'usernames', userToDelete.username.toLowerCase()));
    }
    if (userToDelete.email) {
      batch.delete(doc(db, 'pre_authorized_roles', userToDelete.email.toLowerCase()));
    }
    batch.delete(doc(db, 'vehicles', userToDelete.uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${userToDelete.uid}`);
  }
};

export const addPreAuthorizedRole = async (email: string, role: UserRole) => {
  try {
    await setDoc(doc(db, 'pre_authorized_roles', email.toLowerCase()), { role });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `pre_authorized_roles/${email}`);
  }
};

export const deletePreAuthRole = async (email: string) => {
  try {
    await deleteDoc(doc(db, 'pre_authorized_roles', email.toLowerCase()));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `pre_authorized_roles/${email}`);
  }
};

export const getAllPreAuthorizedRoles = (callback: (roles: { email: string; role: UserRole }[]) => void, onError?: (error: any) => void) => {
  return onSnapshot(collection(db, 'pre_authorized_roles'), (snap) => {
    const roles = snap.docs.map(d => ({ email: d.id, role: d.data().role as UserRole }));
    callback(roles);
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, 'pre_authorized_roles');
    if (onError) onError(error);
  });
};

export const updateVehicleLocation = async (vehicleData: any) => {
  if (isQuotaExhausted) return;
  try {
    const vehicleRef = doc(db, 'vehicles', vehicleData.vehicleId);
    await setDoc(vehicleRef, {
      ...vehicleData,
      lastUpdated: Date.now()
    }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `vehicles/${vehicleData.vehicleId}`);
  }
};

export const getVehicles = (callback: (vehicles: any[]) => void, onError?: (error: any) => void) => {
  return onSnapshot(collection(db, 'vehicles'), (snap) => {
    const vehicles = snap.docs.map(doc => doc.data());
    callback(vehicles);
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, 'vehicles');
    if (onError) onError(error);
  });
};

export const addLog = async (logData: any) => {
  if (isQuotaExhausted) return;
  try {
    const logRef = doc(collection(db, 'logs'));
    await setDoc(logRef, {
      ...logData,
      timestamp: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'logs');
  }
};

export const toggleFavoriteStop = async (userId: string, stopId: string, isFavorite: boolean) => {
  if (isQuotaExhausted) return;
  const userRef = doc(db, 'users', userId);
  try {
    await updateDoc(userRef, {
      favoriteStops: isFavorite ? arrayRemove(stopId) : arrayUnion(stopId)
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
  }
};

export const addStopFeedback = async (feedback: Omit<StopFeedback, 'id' | 'timestamp'>) => {
  if (isQuotaExhausted) return;
  const feedbackRef = collection(db, 'stop_feedback');
  try {
    await addDoc(feedbackRef, {
      ...feedback,
      timestamp: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'stop_feedback');
  }
};

export const getStopFeedback = (stopId: string, callback: (feedback: StopFeedback[]) => void) => {
  const feedbackQuery = query(
    collection(db, 'stop_feedback'),
    where('stopId', '==', stopId),
    orderBy('timestamp', 'desc'),
    limit(20)
  );

  return onSnapshot(feedbackQuery, (snapshot) => {
    const feedback = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as StopFeedback));
    callback(feedback);
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, 'stop_feedback');
  });
};

export const cleanupDuplicateAdmins = async () => {
  try {
    const superAdminEmail = "harunreis01@gmail.com";
    const usersSnap = await getDocs(query(collection(db, 'users'), where('email', '==', superAdminEmail)));
    
    if (usersSnap.size > 1) {
      console.log("Duplicate super admins found, cleanup needed");
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
};

export const clearRouteData = async () => {
  try {
    const vehiclesSnap = await getDocs(collection(db, 'vehicles'));
    const vehiclePromises = vehiclesSnap.docs.map(d => deleteDoc(d.ref));
    const logsSnap = await getDocs(collection(db, 'logs'));
    const logPromises = logsSnap.docs.map(d => deleteDoc(d.ref));
    await Promise.all([...vehiclePromises, ...logPromises]);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'vehicles/logs');
  }
};

export const getSimulatedVehicles = (callback: (vehicles: any[]) => void, onError?: (error: any) => void) => {
  return onSnapshot(collection(db, 'simulated_vehicles'), (snap) => {
    const vehicles = snap.docs.map(doc => doc.data());
    callback(vehicles);
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, 'simulated_vehicles');
    if (onError) onError(error);
  });
};

export const updateSimulatedVehicle = async (vehicle: any) => {
  try {
    const vehicleRef = doc(db, 'simulated_vehicles', vehicle.plate);
    await setDoc(vehicleRef, vehicle, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `simulated_vehicles/${vehicle.plate}`);
  }
};

export const batchUpdateSimulatedVehicles = async (vehicles: any[]) => {
  try {
    const batch = writeBatch(db);
    vehicles.forEach(v => {
      const ref = doc(db, 'simulated_vehicles', v.plate);
      batch.set(ref, v, { merge: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'simulated_vehicles');
  }
};

export const seedSimulatedVehicles = async (routes: any[]) => {
  try {
    const vehiclesSnap = await getDocs(collection(db, 'simulated_vehicles'));
    if (!vehiclesSnap.empty) return;

    const batch = writeBatch(db);
    const totalExtra = 200;
    const extraPerRoute = Math.floor(totalExtra / routes.length);
    
    routes.forEach(route => {
      const numVehicles = 10 + extraPerRoute;
      for (let i = 0; i < numVehicles; i++) {
        const plate = `78 ${/^\d+$/.test(route.id) ? route.id : 'PL'} ${Math.floor(Math.random() * 9000 + 1000)}`;
        const vehicleRef = doc(db, 'simulated_vehicles', plate);
        const isInitiallyMoving = i < 2; 
        const direction = i === 0 ? 'gidis' : 'donus';
        const travelTimeSeconds = (route.targetTravelTime || 45) * 60;
        const speed = 1 / travelTimeSeconds;

        const vehicle = {
          id: `v-${route.id}-${i}`,
          plate,
          routeId: route.id,
          status: isInitiallyMoving ? 'moving' : 'idle',
          direction,
          lastLocation: direction === 'gidis' ? 'merkez' : 'varis',
          dailyTotal: Math.floor(Math.random() * 50),
          passengers: isInitiallyMoving ? Math.floor(Math.random() * 8) : 0,
          progress: isInitiallyMoving ? (i === 0 ? 0.25 : 0.75) : 0,
          index: 0,
          speed,
          waitingUntil: 0
        };
        batch.set(vehicleRef, vehicle);
      }
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'simulated_vehicles');
  }
};

export const clearSimulatedVehicles = async () => {
  try {
    const snap = await getDocs(collection(db, 'simulated_vehicles'));
    const batch = writeBatch(db);
    snap.docs.forEach(d => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'simulated_vehicles');
  }
};

export const addDriverRating = async (driverId: string, rating: number, passengerId: string, comment?: string) => {
  try {
    // We use a deterministic ID that includes the date string to enforce "once per driver per day"
    const todayStr = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    const ratingId = `rating_${passengerId}_${driverId}_${todayStr}`;
    const ratingRef = doc(db, 'driverRatings', ratingId);
    
    await setDoc(ratingRef, {
      driverId,
      rating,
      passengerId,
      comment: comment?.trim() || null,
      timestamp: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'driverRatings');
    throw error;
  }
};

export default app;
