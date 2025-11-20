/**
 * Firebase Configuration
 * IMPORTANT: Firebase is used ONLY for authentication (Identity Provider)
 * NO Firestore or Realtime Database - all data stored in PostgreSQL
 */

import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

// Firebase configuration - USE EXACTLY THIS
const firebaseConfig = {
  apiKey: "AIzaSyBLGFYetu6jkMVEuFYzEzCnUPEACAk0XWc",
  authDomain: "auction-zerfect.firebaseapp.com",
  projectId: "auction-zerfect",
  storageBucket: "auction-zerfect.firebasestorage.app",
  messagingSenderId: "194679579186",
  appId: "1:194679579186:web:71d9b05afa108ed9b5122b",
  measurementId: "G-3K6P6HX3JH"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication
export const auth = getAuth(app);

export default app;
