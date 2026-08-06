import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { 
  signInWithPopup, 
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendEmailVerification,
  updateProfile,
  onAuthStateChanged,
  GoogleAuthProvider,
  linkWithPopup,
  User as FirebaseUser
} from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, provider } from '../../../firebase.js';

interface User {
  id: string;
  email: string | null;
  name: string | null;
  photoURL: string | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isPendingAdmin: boolean;
  isRejected: boolean;
  govIdUrl?: string | null;
}

interface AuthContextType {
  user: User | null;
  accessToken: string | null;
  googleAccessToken: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ isAdmin: boolean; isSuperAdmin: boolean; isPendingAdmin: boolean; isRejected: boolean }>;
  signInWithGoogle: (isAdminMode?: boolean) => Promise<{ isAdmin: boolean; isSuperAdmin: boolean; isPendingAdmin: boolean; isRejected: boolean }>;
  connectGoogleFit: () => Promise<void>;
  signUp: (email: string, password: string, name: string, role?: string) => Promise<{ uid: string }>;
  signOut: () => Promise<void>;
  updateUserProfile: (updates: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Helper to determine the user's exact privilege level
  const getUserRoles = async (firebaseUser: FirebaseUser) => {
    const isSuperAdmin = firebaseUser.email?.toLowerCase() === '202411435@gordoncollege.edu.ph'; // System Owner
    let isAdmin = isSuperAdmin;
    let isPendingAdmin = false;
    let isRejected = false;
    let dbPhotoURL: string | null | undefined = undefined;
    let dbName: string | null | undefined = undefined;
    let dbGovIdUrl: string | null | undefined = undefined;
    
    try {
      const db = getFirestore();
      const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        const role = data.role;
        if (role === 'admin') isAdmin = true;
        if (role === 'pending_admin' && !isSuperAdmin) isPendingAdmin = true;
        if (role === 'rejected' && !isSuperAdmin) isRejected = true;
        if ('photoURL' in data) {
          dbPhotoURL = data.photoURL;
        }
        if ('name' in data) {
          dbName = data.name;
        }
        if ('govIdUrl' in data) {
          dbGovIdUrl = data.govIdUrl;
        }
      }
    } catch (error) {
      console.error('Error fetching user data:', error);
    }
    return { isAdmin, isSuperAdmin, isPendingAdmin, isRejected, dbPhotoURL, dbName, dbGovIdUrl };
  };

  const updateUserProfile = (updates: Partial<User>) => {
    setUser(prev => prev ? { ...prev, ...updates } : null);
  };

  // Check for existing session on mount using Firebase auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser: FirebaseUser | null) => {
      // Enforce Email Verification: Only log in if verified OR if they used Google Sign-In
      const is2FAEnabled = localStorage.getItem('mindcare_2fa_enabled') !== 'false';
      const isGoogleAuth = firebaseUser?.providerData.some(p => p.providerId === 'google.com');
      if (firebaseUser && (!is2FAEnabled || firebaseUser.emailVerified || isGoogleAuth)) {
        const savedGoogleToken = localStorage.getItem('googleAccessToken');
        if (savedGoogleToken) setGoogleAccessToken(savedGoogleToken);
        // Get ID token
        firebaseUser.getIdToken().then((token) => {
          setAccessToken(token);
        });
        
        // Fetch roles from Firestore and set user
        getUserRoles(firebaseUser).then((roles) => {
          setUser({
            id: firebaseUser.uid,
            email: firebaseUser.email,
            name: roles.dbName !== undefined ? roles.dbName : firebaseUser.displayName,
            photoURL: roles.dbPhotoURL !== undefined ? roles.dbPhotoURL : firebaseUser.photoURL,
            isAdmin: roles.isAdmin,
            isSuperAdmin: roles.isSuperAdmin,
            isPendingAdmin: roles.isPendingAdmin,
            isRejected: roles.isRejected,
            govIdUrl: roles.dbGovIdUrl !== undefined ? roles.dbGovIdUrl : null
          });
          setLoading(false);
        });
        return; // Skip setting loading false immediately, wait for roles to load
      } else {
        // User is signed out
        setUser(null);
        setAccessToken(null);
      }
      setLoading(false);
    });

    // Cleanup subscription on unmount
    return () => unsubscribe();
  }, []);

  const ALLOWED_DOMAIN = '@gordoncollege.edu.ph';
  const SUPER_ADMIN = '202411435@gordoncollege.edu.ph';

  const signIn = async (email: string, password: string) => {
    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      
      // Block login if 2-Step Verification is required but the email is not verified
      const is2FAEnabled = localStorage.getItem('mindcare_2fa_enabled') !== 'false';
      if (is2FAEnabled && !result.user.emailVerified) {
        await firebaseSignOut(auth);
        throw new Error('Please verify your email address before signing in. Check your inbox for the verification link.');
      }

      const token = await result.user.getIdToken();
      setAccessToken(token);
      const roles = await getUserRoles(result.user);
      setUser({
        id: result.user.uid,
        email: result.user.email,
        name: roles.dbName !== undefined ? roles.dbName : result.user.displayName,
        photoURL: roles.dbPhotoURL !== undefined ? roles.dbPhotoURL : result.user.photoURL,
        isAdmin: roles.isAdmin,
        isSuperAdmin: roles.isSuperAdmin,
        isPendingAdmin: roles.isPendingAdmin,
        isRejected: roles.isRejected,
        govIdUrl: roles.dbGovIdUrl !== undefined ? roles.dbGovIdUrl : null
      });
      return roles;
    } catch (error) {
      console.error('Sign in error:', error);
      throw error;
    }
  };

  const signInWithGoogle = async (isAdminMode: boolean = false) => {
    try {
      // Create a completely fresh provider instance to bypass Firebase token caching
      const freshProvider = new GoogleAuthProvider();
      
      // Optional: Give a hint to the Google consent screen to prefer this domain
      freshProvider.setCustomParameters({ 
        prompt: 'consent select_account',
        hd: 'gordoncollege.edu.ph' 
      });
      freshProvider.addScope('profile');
      freshProvider.addScope('https://www.googleapis.com/auth/fitness.heart_rate.read');
      
      const result = await signInWithPopup(auth, freshProvider);
      
      // Enforce domain policy
      if (!result.user.email?.toLowerCase().endsWith(ALLOWED_DOMAIN.toLowerCase())) {
        await firebaseSignOut(auth);
        throw new Error(`Access Denied: Only ${ALLOWED_DOMAIN} email addresses are allowed.`);
      }

      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setGoogleAccessToken(credential.accessToken);
        localStorage.setItem('googleAccessToken', credential.accessToken);
      }

      const token = await result.user.getIdToken();
      setAccessToken(token);
      
      // Ensure Google Sign-In users are added to the database so they can be fetched
      const db = getFirestore();
      const userRef = doc(db, 'users', result.user.uid);
      const userSnap = await getDoc(userRef);
      
      if (!userSnap.exists()) {
        await setDoc(userRef, {
          name: result.user.displayName || 'Unknown',
          email: result.user.email || '',
          role: isAdminMode ? 'pending_admin' : 'user',
          requestDate: new Date().toLocaleDateString()
        });
      }

      const roles = await getUserRoles(result.user);
      setUser({
        id: result.user.uid,
        email: result.user.email,
        name: roles.dbName !== undefined ? roles.dbName : result.user.displayName,
        photoURL: roles.dbPhotoURL !== undefined ? roles.dbPhotoURL : result.user.photoURL,
        isAdmin: roles.isAdmin,
        isSuperAdmin: roles.isSuperAdmin,
        isPendingAdmin: roles.isPendingAdmin,
        isRejected: roles.isRejected,
        govIdUrl: roles.dbGovIdUrl !== undefined ? roles.dbGovIdUrl : null
      });
      console.log("Google sign-in successful:", result.user);
      return roles;
    } catch (error) {
      console.error('Google sign-in error:', error);
      throw error;
    }
  };

  const connectGoogleFit = async () => {
    try {
      const freshProvider = new GoogleAuthProvider();
      freshProvider.setCustomParameters({ prompt: 'consent select_account' });
      // CRITICAL: No domain restriction here! This allows users to link a personal 
      // @gmail.com account where their smartwatch data actually lives.
      freshProvider.addScope('profile');
      freshProvider.addScope('https://www.googleapis.com/auth/fitness.heart_rate.read');
      
      if (auth.currentUser) {
        const hasGoogleProvider = auth.currentUser.providerData.some(p => p.providerId === 'google.com');
        
        if (!hasGoogleProvider) {
          // If logged in via Email/Password, safely link the personal Google account to this profile
          const result = await linkWithPopup(auth.currentUser, freshProvider);
          const credential = GoogleAuthProvider.credentialFromResult(result);
          if (credential?.accessToken) {
            setGoogleAccessToken(credential.accessToken);
            localStorage.setItem('googleAccessToken', credential.accessToken);
          }
        } else {
          // Prevent Firebase from swapping the user's school account with their personal account
          throw new Error('To link a personal Google Fit account, please Sign Out and log back in using your Email and Password instead of the Google button.');
        }
      }
    } catch (error: any) {
      console.error('Google Fit connection error:', error);
      throw error;
    }
  };

  const signUp = async (email: string, password: string, name: string, role: string = 'user') => {
    try {
      if (!email.toLowerCase().endsWith(ALLOWED_DOMAIN.toLowerCase())) {
        throw new Error(`Registration restricted: Please use your ${ALLOWED_DOMAIN} email.`);
      }
      
      // Enforce strong password requirements: Min 8 characters, 1 uppercase, 1 lowercase, 1 number
      const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
      if (!passwordRegex.test(password)) {
        throw new Error('Password must be at least 8 characters long, with at least one uppercase letter, one lowercase letter, and one number.');
      }

      const db = getFirestore();
      const usernameKey = name.trim().toLowerCase();
      
      // 1. Check if name is taken BEFORE creating the auth account
      const usernameRef = doc(db, 'usernames', usernameKey);
      const usernameSnap = await getDoc(usernameRef);
      
      if (usernameSnap.exists()) {
        throw new Error('This name is already taken. Please choose another one.');
      }

      // Create user with email and password
      const result = await createUserWithEmailAndPassword(auth, email, password);
      
      // Update Firebase Profile with the provided name
      await updateProfile(result.user, { displayName: name.trim() });
      
      // Save the user to Firestore BEFORE potential sign-out
      await setDoc(doc(db, 'users', result.user.uid), {
        name: name.trim(),
        email,
        role,
        requestDate: new Date().toLocaleDateString()
      }, { merge: true });

      // Claim the unique username
      await setDoc(usernameRef, {
        uid: result.user.uid
      });

      const is2FAEnabled = localStorage.getItem('mindcare_2fa_enabled') !== 'false';
      if (is2FAEnabled) {
        // Send the real verification email!
        await sendEmailVerification(result.user);
        // Sign them out immediately so they can't access the dashboard until verified
        await signOut();
      } else {
        const token = await result.user.getIdToken();
        setAccessToken(token);
        const roles = await getUserRoles(result.user);
        setUser({
          id: result.user.uid,
          email: result.user.email,
          name: name,
          photoURL: roles.dbPhotoURL !== undefined ? roles.dbPhotoURL : result.user.photoURL,
          isAdmin: roles.isAdmin,
          isSuperAdmin: roles.isSuperAdmin,
          isPendingAdmin: roles.isPendingAdmin,
          isRejected: roles.isRejected,
          govIdUrl: roles.dbGovIdUrl !== undefined ? roles.dbGovIdUrl : null
        });
      }
      return { uid: result.user.uid };
    } catch (error) {
      console.error('Sign up error:', error);
      throw error;
    }
  };

  const signOut = async () => {
    try {
      await firebaseSignOut(auth);
      setUser(null);
      setAccessToken(null);
      setGoogleAccessToken(null);
      localStorage.removeItem('googleAccessToken');
      
      // Preserve mindcare local state to ensure status persists across sign-ins
      const preservedData: Record<string, string> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        // Security & Sync Fix: DO NOT preserve 'mindcare_' data to prevent cross-account health data leaks
        if (key && (key === 'theme' || key === 'connected_device')) {
          preservedData[key] = localStorage.getItem(key) as string;
        }
      }
      
      localStorage.clear();
      
      // Restore preserved data
      Object.entries(preservedData).forEach(([key, value]) => {
        localStorage.setItem(key, value);
      });
    } catch (error) {
      console.error('Sign out error:', error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, accessToken, googleAccessToken, loading, signIn, signInWithGoogle, connectGoogleFit, signUp, signOut, updateUserProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
