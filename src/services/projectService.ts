// ─── projectService.ts ───────────────────────────────────────────────────────
// Firestore helpers for creating, saving, and loading GrapesJS projects.
// Path pattern: users/{userId}/projects/{projectId}
// Uses modular Firebase v9+ syntax exclusively.

import {
    doc,
    setDoc,
    getDoc,
    serverTimestamp,
} from "firebase/firestore";
import { db } from "@/firebase/config";
import type { Project, FirestoreProjectDoc } from "@/types/project";

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Returns the Firestore DocumentReference for a specific project.
 * Path: users/{userId}/projects/{projectId}
 */
function projectRef(userId: string, projectId: string) {
    return doc(db, "users", userId, "projects", projectId);
}

// ─── Create ───────────────────────────────────────────────────────────────────

/**
 * Creates a new project document in Firestore with an empty canvas.
 * Call this when the user creates a brand-new project from the dashboard.
 *
 * @param userId   - Firebase Auth uid
 * @param projectId - The document ID to use (e.g. generated with nanoid / uuid)
 * @param name     - Human-readable project name
 */
export async function createProject(
    userId: string,
    projectId: string,
    name: string
): Promise<void> {
    console.log("[projectService] createProject →", { userId, projectId, name });

    const ref = projectRef(userId, projectId);

    await setDoc(ref, {
        name,
        projectData: {}, // Empty canvas — GrapesJS will populate this on first save
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    } satisfies Omit<FirestoreProjectDoc, "createdAt" | "updatedAt"> & {
        createdAt: ReturnType<typeof serverTimestamp>;
        updatedAt: ReturnType<typeof serverTimestamp>;
    });

    console.log("[projectService] createProject ✓ id:", projectId);
}

// ─── Save ─────────────────────────────────────────────────────────────────────

/**
 * Saves the current GrapesJS project data to Firestore.
 * Uses `setDoc` with `merge: true` so partial updates don't wipe other fields.
 *
 * @param userId      - Firebase Auth uid
 * @param projectId   - Firestore document ID
 * @param projectData - Raw output of `editor.getProjectData()`
 * @param name        - Current project name (might have been renamed)
 */
export async function saveProject(
    userId: string,
    projectId: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    projectData: Record<string, any>,
    name: string
): Promise<void> {
    console.log("[projectService] saveProject →", { userId, projectId, name });

    const ref = projectRef(userId, projectId);

    await setDoc(
        ref,
        {
            name,
            projectData,
            updatedAt: serverTimestamp(),
        },
        { merge: true } // Preserve `createdAt` and any future fields
    );

    console.log("[projectService] saveProject ✓");
}

// ─── Load ─────────────────────────────────────────────────────────────────────

/**
 * Fetches a project document from Firestore and returns a typed `Project`.
 * Returns `null` when the document does not exist yet (first visit).
 *
 * @param userId    - Firebase Auth uid
 * @param projectId - Firestore document ID
 */
export async function loadProject(
    userId: string,
    projectId: string
): Promise<Project | null> {
    console.log("[projectService] loadProject →", { userId, projectId });

    const ref = projectRef(userId, projectId);
    const snap = await getDoc(ref);

    if (!snap.exists()) {
        console.log("[projectService] loadProject → document not found (new project)");
        return null;
    }

    const data = snap.data() as FirestoreProjectDoc;

    const project: Project = {
        id: snap.id,
        name: data.name,
        projectData: data.projectData ?? {},
        createdAt: data.createdAt ?? null,
        updatedAt: data.updatedAt ?? null,
    };

    console.log("[projectService] loadProject ✓ →", project.name);
    return project;
}
