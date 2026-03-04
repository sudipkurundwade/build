// ─── Project TypeScript Interfaces ──────────────────────────────────────────
// These types are shared across the editor and project service layers.

import { Timestamp } from "firebase/firestore";

/**
 * The in-memory representation of a project after loading from Firestore.
 * `projectData` is the raw GrapesJS project data object (pages, styles, etc.)
 */
export interface Project {
    id: string;
    name: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    projectData: Record<string, any>;
    createdAt: Timestamp | null;
    updatedAt: Timestamp | null;
}

/**
 * Shape of the Firestore document stored at:
 * users/{userId}/projects/{projectId}
 */
export interface FirestoreProjectDoc {
    name: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    projectData: Record<string, any>;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}
