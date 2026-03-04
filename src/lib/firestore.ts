// src/lib/firestore.ts
import { getFirestore, collection, addDoc, serverTimestamp, onSnapshot, query } from "firebase/firestore";
import { auth } from "@/lib/firebase";

const db = getFirestore();

// ---------- Folders ----------
export async function addFolder(name: string) {
    if (!auth.currentUser) throw new Error("Not authenticated");
    const folderRef = await addDoc(collection(db, "users", auth.currentUser.uid, "folders"), {
        name,
        createdAt: serverTimestamp(),
    });
    return folderRef.id;
}

export function useUserFolders(callback: (folders: any[]) => void) {
    if (!auth.currentUser) return () => { };
    const q = query(collection(db, "users", auth.currentUser.uid, "folders"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        callback(data);
    });
    return unsubscribe;
}

// ---------- Files ----------
export async function addFile(name: string, size: number, folderId?: string) {
    if (!auth.currentUser) throw new Error("Not authenticated");
    await addDoc(collection(db, "users", auth.currentUser.uid, "files"), {
        name,
        size,
        folderId: folderId || null,
        createdAt: serverTimestamp(),
    });
}

export function useUserFiles(callback: (files: any[]) => void) {
    if (!auth.currentUser) return () => { };
    const q = query(collection(db, "users", auth.currentUser.uid, "files"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        callback(data);
    });
    return unsubscribe;
}

// ---------- Notes ----------
export async function addNote(title: string, content?: string) {
    if (!auth.currentUser) throw new Error("Not authenticated");
    await addDoc(collection(db, "users", auth.currentUser.uid, "notes"), {
        title,
        content: content || "",
        createdAt: serverTimestamp(),
    });
}

export function useUserNotes(callback: (notes: any[]) => void) {
    if (!auth.currentUser) return () => { };
    const q = query(collection(db, "users", auth.currentUser.uid, "notes"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        callback(data);
    });
    return unsubscribe;
}

// ---------- Team Members ----------
export async function addTeamMember(name: string, role?: string) {
    if (!auth.currentUser) throw new Error("Not authenticated");
    await addDoc(collection(db, "users", auth.currentUser.uid, "teamMembers"), {
        name,
        role: role || "",
        createdAt: serverTimestamp(),
    });
}

export function useUserTeamMembers(callback: (members: any[]) => void) {
    if (!auth.currentUser) return () => { };
    const q = query(collection(db, "users", auth.currentUser.uid, "teamMembers"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        callback(data);
    });
    return unsubscribe;
}
