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
  User as FirebaseUser
} from 'firebase/auth';
import { auth, provider } from '../../../firebase.js';

interface User {
  id: string;
  email: string | null;
  name: string | null;
  photoURL: string | null;
  isAdmin: boolean;
}

interface AuthContextType {
  user: User | null;
  accessToken: string | null;
  googleAccessToken: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Check for existing session on mount using Firebase auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser: FirebaseUser | null) => {
      // Enforce Email Verification: Only log in if verified OR if they used Google Sign-In
      const is2FAEnabled = localStorage.getItem('mindcare_2fa_enabled') !== 'false';
      const isGoogleAuth = firebaseUser?.providerData.some(p => p.providerId === 'google.com');
      if (firebaseUser && (!is2FAEnabled || firebaseUser.emailVerified || isGoogleAuth)) {
        const savedGoogleToken = localStorage.getItem('googleAccessToken');
        if (savedGoogleToken) setGoogleAccessToken(savedGoogleToken);
        // User is signed in
        setUser({
          id: firebaseUser.uid,
          email: firebaseUser.email,
          name: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
          isAdmin: firebaseUser.email === 'rylandjocef21@gmail.com' // Set your admin email here
        });
        // Get ID token
        firebaseUser.getIdToken().then((token) => {
          setAccessToken(token);
        });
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

  const signIn = async (email: string, password: string) => {
    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      const token = await result.user.getIdToken();
      setAccessToken(token);
      setUser({
        id: result.user.uid,
        email: result.user.email,
        name: result.user.displayName,
        photoURL: result.user.photoURL,
        isAdmin: result.user.email === 'rylandjocef21@gmail.com'
      });
    } catch (error) {
      console.error('Sign in error:', error);
      throw error;
    }
  };

  const signInWithGoogle = async () => {
    try {
      const result = await signInWithPopup(auth, provider);
      
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setGoogleAccessToken(credential.accessToken);
        localStorage.setItem('googleAccessToken', credential.accessToken);
      }

      const token = await result.user.getIdToken();
      setAccessToken(token);
      setUser({
        id: result.user.uid,
        email: result.user.email,
        name: result.user.displayName,
        photoURL: result.user.photoURL,
        isAdmin: result.user.email === 'rylandjocef21@gmail.com'
      });
      console.log("Google sign-in successful:", result.user);
    } catch (error) {
      console.error('Google sign-in error:', error);
      throw error;
    }
  };

  const signUp = async (email: string, password: string, name: string) => {
    try {
      // Create user with email and password
      const result = await createUserWithEmailAndPassword(auth, email, password);
      
      // Update Firebase Profile with the provided name
      await updateProfile(result.user, { displayName: name });
      
      const is2FAEnabled = localStorage.getItem('mindcare_2fa_enabled') !== 'false';
      if (is2FAEnabled) {
        // Send the real verification email!
        await sendEmailVerification(result.user);
        // Sign them out immediately so they can't access the dashboard until verified
        await firebaseSignOut(auth);
      } else {
        const token = await result.user.getIdToken();
        setAccessToken(token);
        setUser({
          id: result.user.uid,
          email: result.user.email,
          name: name,
          photoURL: result.user.photoURL,
          isAdmin: result.user.email === 'rylandjocef21@gmail.com'
        });
      }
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
    } catch (error) {
      console.error('Sign out error:', error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, accessToken, googleAccessToken, loading, signIn, signInWithGoogle, signUp, signOut }}>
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
