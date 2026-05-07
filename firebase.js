import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, RecaptchaVerifier, signInWithPhoneNumber, createUserWithEmailAndPassword, signInWithEmailAndPassword } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getMessaging, getToken, onMessage } from "firebase/messaging";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyD5FVAdADvFglsL_HiqoYM-t1OOJgbQ78U",
  authDomain: "mindcare-hub21.firebaseapp.com",
  projectId: "mindcare-hub21",
  storageBucket: "mindcare-hub21.firebasestorage.app",
  messagingSenderId: "651352970380",
  appId: "1:651352970380:web:3372193876bbcae13d57a9",
  measurementId: "G-2W1SKYVCGP"
};
// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

// Initialize Cloud Firestore
const db = getFirestore(app);

// Initialize Cloud Storage
const storage = getStorage(app);

// Initialize Firebase Cloud Messaging
let messaging;
if (typeof window !== 'undefined') {
  messaging = getMessaging(app);
}

// Initialize Firebase Authentication and get a reference to the service
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

// Explicitly request the profile scope to ensure Google returns the user's photoURL
provider.addScope('profile');

// Set language code
auth.languageCode = 'en';

// Export auth and provider for use in other files
export { auth, provider, db, messaging, storage, getToken, onMessage, RecaptchaVerifier, signInWithPhoneNumber, createUserWithEmailAndPassword, signInWithEmailAndPassword };

// Export signInWithGoogle function
export const signInWithGoogle = () => {
  return signInWithPopup(auth, provider)
    .then((result) => {
      // This gives you a Google Access Token. You can use it to access the Google API.
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken;
      // The signed-in user info.
      const user = result.user;
      console.log("Google Sign-In successful:", user);
      return { user, token };
    })
    .catch((error) => {
      // Handle Errors here.
      const errorCode = error.code;
      const errorMessage = error.message;
      // The email of the user's account used.
      const email = error.email;
      // The AuthCredential type that was used.
      const credential = GoogleAuthProvider.credentialFromError(error);
      console.error("Google Sign-In error:", errorCode, errorMessage);
      throw error;
    });
};

// Export onAuthStateChanged for session handling
export { onAuthStateChanged };
