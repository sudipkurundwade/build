// ─── useEditor.ts ─────────────────────────────────────────────────────────────
// Custom React hook owning the full GrapesJS lifecycle:
//   • Initialises the editor once (useRef guard)
//   • Registers custom blocks: Section, Text, Image, Button, Two-Column, Hero
//   • Mounts block / layer / style panels into user-specified selectors
//   • Exposes handleSave() wired to Firestore via projectService
//   • Cleans up (destroys) the editor on unmount

import { useRef, useEffect, useCallback, useState } from "react";
import grapesjs, { type Editor } from "grapesjs";
import "grapesjs/dist/css/grapes.min.css";
import { saveProject } from "@/services/projectService";

interface UseEditorOptions {
    /** CSS selector for the main editor canvas */
    container?: string;
    /** CSS selector for the block-manager panel */
    blocksContainer?: string;
    /** CSS selector for the layer-manager panel */
    layersContainer?: string;
    /** CSS selector for the style-manager panel */
    stylesContainer?: string;
}

interface UseEditorReturn {
    editorRef: React.MutableRefObject<Editor | null>;
    isSaving: boolean;
    handleSave: (userId: string, projectId: string, name: string) => Promise<void>;
    handlePublish: () => void;
    handleUndo: () => void;
    handleRedo: () => void;
    handlePreview: () => void;
    handleClear: () => void;
}

export function useEditor(options: UseEditorOptions = {}): UseEditorReturn {
    const {
        container = "#gjs",
        blocksContainer = "#editor-blocks",
        layersContainer = "#editor-layers",
        stylesContainer = "#editor-styles",
    } = options;

    const editorRef = useRef<Editor | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    // ─── Initialise GrapesJS ──────────────────────────────────────────────────
    useEffect(() => {
        if (editorRef.current) return; // Guard: initialise only once

        console.log("[useEditor] Initialising GrapesJS...");

        const editor = grapesjs.init({
            container,
            height: "100%",
            width: "100%",
            fromElement: false,

            // ── Disable built-in storage — Firestore handles persistence ─────────
            storageManager: false,

            // ── Panel containers ─────────────────────────────────────────────────
            blockManager: { appendTo: blocksContainer },
            layerManager: { appendTo: layersContainer },
            styleManager: {
                appendTo: stylesContainer,
                sectors: [
                    {
                        name: "Layout",
                        open: true,
                        properties: [
                            "display", "flex-direction", "justify-content", "align-items",
                            "gap", "position", "float",
                        ],
                    },
                    {
                        name: "Size",
                        open: false,
                        properties: [
                            "width", "min-width", "max-width",
                            "height", "min-height", "max-height",
                            "margin", "padding",
                        ],
                    },
                    {
                        name: "Typography",
                        open: false,
                        properties: [
                            "font-family", "font-size", "font-weight",
                            "line-height", "letter-spacing", "color",
                            "text-align", "text-decoration", "text-shadow",
                        ],
                    },
                    {
                        name: "Background",
                        open: false,
                        properties: ["background", "background-color", "background-image"],
                    },
                    {
                        name: "Border & Shadow",
                        open: false,
                        properties: [
                            "border-radius", "border", "border-width",
                            "border-color", "border-style", "box-shadow",
                        ],
                    },
                    {
                        name: "Effects",
                        open: false,
                        properties: ["opacity", "overflow", "cursor", "transition"],
                    },
                ],
            },

            // ── Panels: hide defaults, we render our own toolbar ─────────────────
            panels: { defaults: [] },

            // ── Canvas CSS injected into the iframe ──────────────────────────────
            canvasCss: `
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; }
        body {
          margin: 0;
          padding: 24px;
          font-family: 'Inter', system-ui, sans-serif;
          background: #ffffff;
          color: #1e293b;
          min-height: 100vh;
        }
        [data-gjs-type="wrapper"] { min-height: 100vh; }
        /* Subtle drop-zone highlight */
        .gjs-dashed [data-gjs-highlightable] {
          outline: 1px dashed rgba(99,102,241,0.4) !important;
          outline-offset: 2px;
        }
      `,
        });

        // ─── Custom Blocks ───────────────────────────────────────────────────────
        const bm = editor.BlockManager;

        bm.add("sc-section", {
            label: "Section",
            category: "Layout",
            media: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/></svg>`,
            content: `<section style="padding:64px 24px;background:#f8fafc;">
  <div style="max-width:1100px;margin:0 auto;">
    <h2 style="font-size:2rem;font-weight:700;margin:0 0 12px;color:#1e293b;">Your Heading</h2>
    <p style="color:#64748b;font-size:1.05rem;margin:0;">Describe your content here. Click any element to edit it.</p>
  </div>
</section>`,
        });

        bm.add("sc-hero", {
            label: "Hero",
            category: "Layout",
            media: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="12" x2="21" y2="12"/><circle cx="12" cy="7.5" r="2"/></svg>`,
            content: `<section style="padding:100px 24px;background:linear-gradient(135deg,#6366f1 0%,#8b5cf6 100%);text-align:center;">
  <h1 style="font-size:3rem;font-weight:800;color:#fff;margin:0 0 16px;">Build Something Amazing</h1>
  <p style="font-size:1.2rem;color:rgba(255,255,255,0.85);margin:0 0 32px;">Your subtitle goes here. Make it compelling.</p>
  <a href="#" style="display:inline-block;padding:14px 32px;background:#fff;color:#6366f1;border-radius:8px;font-weight:700;text-decoration:none;font-size:1rem;">Get Started</a>
</section>`,
        });

        bm.add("sc-two-col", {
            label: "Two Columns",
            category: "Layout",
            media: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="8" height="18" rx="1"/><rect x="13" y="3" width="8" height="18" rx="1"/></svg>`,
            content: `<div style="display:flex;gap:24px;padding:40px 24px;max-width:1100px;margin:0 auto;">
  <div style="flex:1;background:#f1f5f9;border-radius:10px;padding:32px;">
    <h3 style="margin:0 0 8px;font-weight:700;">Left Panel</h3>
    <p style="color:#64748b;margin:0;">Add your content here.</p>
  </div>
  <div style="flex:1;background:#f1f5f9;border-radius:10px;padding:32px;">
    <h3 style="margin:0 0 8px;font-weight:700;">Right Panel</h3>
    <p style="color:#64748b;margin:0;">Add your content here.</p>
  </div>
</div>`,
        });

        bm.add("sc-text", {
            label: "Text",
            category: "Basic",
            media: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 7h16M4 12h10M4 17h13"/></svg>`,
            content: {
                type: "text",
                content: "Click to edit this text block. You can write paragraphs, headings, or any copy here.",
                style: { padding: "8px", fontSize: "16px", color: "#1e293b", lineHeight: "1.6" },
            },
        });

        bm.add("sc-image", {
            label: "Image",
            category: "Basic",
            media: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>`,
            content: {
                type: "image",
                style: { display: "block", maxWidth: "100%", height: "auto", borderRadius: "10px" },
                activeOnRender: true,
            },
        });

        bm.add("sc-button", {
            label: "Button",
            category: "Basic",
            media: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="8" width="18" height="8" rx="4"/><path d="M9 12h6"/></svg>`,
            content: `<a href="#" style="display:inline-block;padding:12px 28px;background:#6366f1;color:#fff;border-radius:8px;font-weight:600;font-size:15px;text-decoration:none;transition:opacity .2s;">Click Me</a>`,
        });

        bm.add("sc-card", {
            label: "Card",
            category: "Components",
            media: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="3"/><line x1="3" y1="9" x2="21" y2="9"/></svg>`,
            content: `<div style="background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;max-width:360px;box-shadow:0 2px 12px rgba(0,0,0,.06);">
  <div style="width:48px;height:48px;background:#6366f1;border-radius:10px;margin-bottom:16px;"></div>
  <h3 style="font-size:1.1rem;font-weight:700;margin:0 0 8px;color:#1e293b;">Card Title</h3>
  <p style="color:#64748b;font-size:.93rem;margin:0;">A short card description goes here. Keep it concise and relevant.</p>
</div>`,
        });

        bm.add("sc-divider", {
            label: "Divider",
            category: "Basic",
            media: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><line x1="3" y1="12" x2="21" y2="12"/></svg>`,
            content: `<hr style="border:none;border-top:1px solid #e2e8f0;margin:32px 0;"/>`,
        });

        editorRef.current = editor;
        console.log("[useEditor] GrapesJS initialised ✓");

        return () => {
            console.log("[useEditor] Destroying GrapesJS...");
            editorRef.current?.destroy();
            editorRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // ─── Save ─────────────────────────────────────────────────────────────────
    const handleSave = useCallback(async (userId: string, projectId: string, name: string) => {
        if (!editorRef.current) return;
        try {
            setIsSaving(true);
            const projectData = editorRef.current.getProjectData();
            await saveProject(userId, projectId, projectData, name);
            console.log("[useEditor] Saved ✓");
        } catch (err) {
            console.error("[useEditor] Save failed:", err);
            throw err;
        } finally {
            setIsSaving(false);
        }
    }, []);

    // ─── Undo / Redo ─────────────────────────────────────────────────────────
    const handleUndo = useCallback(() => {
        editorRef.current?.UndoManager.undo();
    }, []);

    const handleRedo = useCallback(() => {
        editorRef.current?.UndoManager.redo();
    }, []);

    // ─── Preview ─────────────────────────────────────────────────────────────
    const handlePreview = useCallback(() => {
        const editor = editorRef.current;
        if (!editor) return;
        const isPreview = editor.Canvas.getConfig().forceFullHeight;
        if (isPreview) {
            editor.stopCommand("preview");
        } else {
            editor.runCommand("preview");
        }
    }, []);

    // ─── Clear canvas ─────────────────────────────────────────────────────────
    const handleClear = useCallback(() => {
        editorRef.current?.runCommand("core:canvas-clear");
    }, []);

    // ─── Publish stub ─────────────────────────────────────────────────────────
    const handlePublish = useCallback(() => {
        console.log("[useEditor] handlePublish — Phase 2 stub");
    }, []);

    return { editorRef, isSaving, handleSave, handlePublish, handleUndo, handleRedo, handlePreview, handleClear };
}
