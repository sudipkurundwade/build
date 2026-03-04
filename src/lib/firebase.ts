import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

// Your web app's Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyARXKIBcaSyybTLJSjF5nm6f8KuH5Cqy6A",
    authDomain: "sitecraft-af464.firebaseapp.com",
    projectId: "sitecraft-af464",
    storageBucket: "sitecraft-af464.firebasestorage.app",
    messagingSenderId: "1043102558292",
    appId: "1:1043102558292:web:aca464d6c13fcc0c55a5c1",
    measurementId: "G-CZHX35PY03"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
