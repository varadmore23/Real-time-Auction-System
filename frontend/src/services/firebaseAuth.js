/**
 * Firebase is only the identity provider. Everything else about a person lives in PostgreSQL.
 */
import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';

// These values identify the project; they are public by design and grant nothing by themselves.
const app = initializeApp({
  apiKey: 'AIzaSyBLGFYetu6jkMVEuFYzEzCnUPEACAk0XWc',
  authDomain: 'auction-zerfect.firebaseapp.com',
  projectId: 'auction-zerfect',
  storageBucket: 'auction-zerfect.firebasestorage.app',
  messagingSenderId: '194679579186',
  appId: '1:194679579186:web:71d9b05afa108ed9b5122b',
});
const auth = getAuth(app);

/** A fresh token (Firebase renews it when it is about to expire), or null when signed out. */
export async function getIdToken() {
  await auth.authStateReady();
  return auth.currentUser ? auth.currentUser.getIdToken() : null;
}

export const onChange = (callback) => onAuthStateChanged(auth, callback);
export const signIn = (email, password) => signInWithEmailAndPassword(auth, email, password);
export const signOut = () => firebaseSignOut(auth);

export const signInWithGoogle = () => {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provider);
};

export async function signUp(email, password) {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  return {
    idToken: await user.getIdToken(),
    sendVerification: () => sendEmailVerification(user),
    /** Undo the sign-up, so the address can be used again. */
    discard: () => user.delete(),
  };
}

export async function resendVerification() {
  if (auth.currentUser) await sendEmailVerification(auth.currentUser);
}

const MESSAGES = {
  'auth/invalid-credential': 'That email, username or password is not right.',
  'auth/user-not-found': 'That email, username or password is not right.',
  'auth/wrong-password': 'That email, username or password is not right.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/email-already-in-use': 'This email already has an account. Sign in instead.',
  'auth/weak-password': 'Choose a stronger password.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes, then try again.',
  'auth/network-request-failed': "Can't reach the sign-in service. Check your connection and try again.",
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/unauthorized-domain': 'Google sign-in is not set up for this web address.',
};

/** Null when the person simply closed the Google window. */
export const describeError = (error) => {
  if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') return null;
  return MESSAGES[error.code] || (error.code ? 'Sign-in failed. Try again.' : error.message);
};
