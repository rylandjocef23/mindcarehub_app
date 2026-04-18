import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyDWZnwXNc16xO85W_FumRwGTaTCLMLLVlM",
  authDomain: "login-mindcare.firebaseapp.com",
  projectId: "login-mindcare",
  storageBucket: "login-mindcare.firebasestorage.app",
  messagingSenderId: "918990693388",
  appId: "1:918990693388:web:bc34c4ea74a0041389fa29",
  measurementId: "G-XBPF9SQVZR"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

// Initialize Firebase Authentication and get a reference to the service
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

// Set language code
auth.languageCode = 'en';

// Export auth and provider for use in other files
export { auth, provider };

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

