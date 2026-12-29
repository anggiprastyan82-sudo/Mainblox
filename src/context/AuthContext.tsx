import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_SUPER_ADMIN_EMAILS,
  db,
  handleFirestoreError,
  OperationType,
  OWNER_ADMIN_EMAIL,
  testConnection,
} from '../lib/firebase';
import type { AdminMember, AdminRole, UserProfile } from '../types';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  adminRecord: AdminMember | null;
  authReady: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isOwner: boolean;
  role: AdminRole | 'customer' | 'guest';
  registerWithEmail: (fullName: string, email: string, password: string) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateUserProfile: (data: { fullName: string; whatsapp: string; robloxUsername: string }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [adminRecord, setAdminRecord] = useState<AdminMember | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const loadUserRecords = useCallback(async (u: User | null) => {
    if (!u) {
      setProfile(null);
      setAdminRecord(null);
      return;
    }

    // Load user profile
    try {
      const userSnap = await getDoc(doc(db, 'users', u.uid));
      if (userSnap.exists()) {
        setProfile(userSnap.data() as UserProfile);
      } else {
        const newProfile = {
          uid: u.uid,
          fullName: (u.displayName || u.email?.split('@')[0] || 'Pelanggan').slice(0, 100),
          email: (u.email || '').slice(0, 160),
          whatsapp: '',
          robloxUsername: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'users', u.uid), newProfile);
        const createdSnap = await getDoc(doc(db, 'users', u.uid));
        if (createdSnap.exists()) {
          setProfile(createdSnap.data() as UserProfile);
        }
      }
    } catch {
      // Non-fatal fallback if profile cannot be initialized immediately
      setProfile(null);
    }

    // Load admin membership if any
    try {
      const adminSnap = await getDoc(doc(db, 'admins', u.uid));
      if (adminSnap.exists()) {
        const data = adminSnap.data() as Omit<AdminMember, 'id'>;
        if (data.isActive) {
          setAdminRecord({ id: adminSnap.id, ...data });
        } else {
          setAdminRecord(null);
        }
      } else {
        setAdminRecord(null);
      }
    } catch {
      setAdminRecord(null);
    }
  }, []);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      await loadUserRecords(u);
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserRecords]);

  const normalizedEmail = user?.email?.toLowerCase() || '';
  const isOwner =
    Boolean(user) &&
    user?.emailVerified === true &&
    normalizedEmail === OWNER_ADMIN_EMAIL.toLowerCase();

  const isBootstrapSuper =
    Boolean(user) &&
    user?.emailVerified === true &&
    BOOTSTRAP_SUPER_ADMIN_EMAILS.some((em) => em.toLowerCase() === normalizedEmail);

  const isSuperAdmin =
    isBootstrapSuper ||
    (Boolean(user) &&
      user?.emailVerified === true &&
      adminRecord?.isActive === true &&
      adminRecord.role === 'superadmin');

  const isAdmin =
    isSuperAdmin ||
    (Boolean(user) &&
      user?.emailVerified === true &&
      adminRecord?.isActive === true &&
      (adminRecord.role === 'admin' || adminRecord.role === 'superadmin'));

  const role: AdminRole | 'customer' | 'guest' = isSuperAdmin
    ? 'superadmin'
    : isAdmin
      ? 'admin'
      : user
        ? 'customer'
        : 'guest';

  const registerWithEmail = useCallback(async (fullName: string, email: string, password: string) => {
    const cleanName = fullName.trim().slice(0, 100);
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: cleanName });
    try {
      await setDoc(doc(db, 'users', cred.user.uid), {
        uid: cred.user.uid,
        fullName: cleanName,
        email: (cred.user.email || email).trim().slice(0, 160),
        whatsapp: '',
        robloxUsername: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${cred.user.uid}`);
    }
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Verification email error surfaced via account page resend action
    }
    await loadUserRecords(cred.user);
  }, [loadUserRecords]);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    await loadUserRecords(cred.user);
  }, [loadUserRecords]);

  const loginWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    await loadUserRecords(cred.user);
  }, [loadUserRecords]);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    setUser(refreshed ? ({ ...refreshed } as User) : null);
    await loadUserRecords(auth.currentUser);
  }, [loadUserRecords]);

  const updateUserProfile = useCallback(
    async (data: { fullName: string; whatsapp: string; robloxUsername: string }) => {
      const uid = auth.currentUser?.uid;
      if (!uid) throw new Error('Silakan login terlebih dahulu.');
      const payload = {
        fullName: data.fullName.trim().slice(0, 100),
        whatsapp: data.whatsapp.trim().slice(0, 24),
        robloxUsername: data.robloxUsername.replace(/^@+/, '').trim().slice(0, 40),
        updatedAt: serverTimestamp(),
      };
      try {
        await updateDoc(doc(db, 'users', uid), payload);
        if (auth.currentUser) {
          await updateProfile(auth.currentUser, { displayName: payload.fullName });
        }
        const snap = await getDoc(doc(db, 'users', uid));
        if (snap.exists()) setProfile(snap.data() as UserProfile);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [],
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setAdminRecord(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        adminRecord,
        authReady,
        isAdmin,
        isSuperAdmin,
        isOwner,
        role,
        registerWithEmail,
        loginWithEmail,
        loginWithGoogle,
        resetPassword,
        resendVerification,
        refreshUser,
        updateUserProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return ctx;
}
