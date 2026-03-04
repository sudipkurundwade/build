// ─── Firebase / config.ts ────────────────────────────────────────────────────
// Re-exports the shared Firebase app instances so other modules can import
// from '@/firebase/config' following the required project structure.
// The actual initialization lives in src/lib/firebase.ts to avoid duplicate
// initializeApp() calls.

import { getFirestore } from "firebase/firestore";
import { auth } from "@/lib/firebase";

// Firestore database instance (modular v9+ API)
export const db = getFirestore();

// Re-export auth for convenience within the firebase layer
export { auth };
