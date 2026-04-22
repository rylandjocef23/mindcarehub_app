import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCvFNFUxViz407JcEQgLQ6TO4AkTmINLbA",
  authDomain: "mindcare-c34c2.firebaseapp.com",
  projectId: "mindcare-c34c2",
  storageBucket: "mindcare-c34c2.firebasestorage.app",
  messagingSenderId: "1089155578802",
  appId: "1:1089155578802:web:efe8214a59eb0c81cbc2ab",
  measurementId: "G-545SH643P8"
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

