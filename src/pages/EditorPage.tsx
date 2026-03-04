// ─── EditorPage.tsx ──────────────────────────────────────────────────────────
// 100 % shadcn/ui components — the only non-shadcn elements are the three
// <div> mount-points GrapesJS requires (#editor-blocks, #editor-layers,
// #editor-styles, #gjs). Everything else is shadcn.
//
// Component map:
//   Toolbar   → Button, Input, Separator, Badge, Tooltip
//   Left panel → Tabs / TabsList / TabsTrigger / TabsContent + ScrollArea
//   Right panel→ ScrollArea + section header (Separator + text)
//   Loading   → Skeleton + Alert
//   Errors    → Alert / AlertDescription

import React, { useEffect, useRef, useState, useCallback } from "react";
import { useParams, Navigate } from "react-router-dom";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
    Save, Rocket, Loader2, AlertCircle, CheckCircle2,
    Undo2, Redo2, Trash2, Monitor, Tablet, Smartphone,
    Paintbrush, Zap, LayoutGrid, Layers,
} from "lucide-react";

// ── shadcn/ui ──────────────────────────────────────────────────────────────
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
    Tooltip, TooltipContent, TooltipTrigger, TooltipProvider,
} from "@/components/ui/tooltip";

// ── Project hooks / services ──────────────────────────────────────────────
import { useEditor } from "@/hooks/useEditor";
import { loadProject } from "@/services/projectService";
import { auth } from "@/firebase/config";

// ─── Types ─────────────────────────────────────────────────────────────────
type SaveStatus = "idle" | "saving" | "saved" | "error";
type DeviceMode = "desktop" | "tablet" | "mobile";

const DEVICE_OPTIONS: { mode: DeviceMode; icon: React.ReactNode; label: string }[] = [
    { mode: "desktop", icon: <Monitor size={13} />, label: "Desktop" },
    { mode: "tablet", icon: <Tablet size={13} />, label: "Tablet" },
    { mode: "mobile", icon: <Smartphone size={13} />, label: "Mobile" },
];

// ─── Component ─────────────────────────────────────────────────────────────
const EditorPage: React.FC = () => {
    const { projectId } = useParams<{ projectId: string }>();

    // ── Auth ──────────────────────────────────────────────────────────────────
    const [user, setUser] = useState<User | null | "loading">("loading");
    useEffect(() => {
        const unsub = onAuthStateChanged(auth, (u) => setUser(u));
        return unsub;
    }, []);

    // ── State ─────────────────────────────────────────────────────────────────
    const [projectName, setProjectName] = useState("Untitled Project");
    const [isLoadingProject, setIsLoadingProject] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
    const [device, setDevice] = useState<DeviceMode>("desktop");
    const projectLoadedRef = useRef(false);

    // ── GrapesJS ──────────────────────────────────────────────────────────────
    const {
        editorRef, isSaving,
        handleSave, handlePublish,
        handleUndo, handleRedo, handleClear,
    } = useEditor({
        container: "#gjs",
        blocksContainer: "#editor-blocks",
        layersContainer: "#editor-layers",
        stylesContainer: "#editor-styles",
    });

    // ── Device switching ──────────────────────────────────────────────────────
    useEffect(() => {
        const editor = editorRef.current;
        if (!editor) return;
        const map: Record<DeviceMode, string> = {
            desktop: "Desktop",
            tablet: "Tablet",
            mobile: "Mobile portrait",
        };
        editor.setDevice(map[device]);
    }, [device, editorRef]);

    // ── Load project ──────────────────────────────────────────────────────────
    useEffect(() => {
        if (!projectId) return;
        if (user === "loading") return;
        if (!(user instanceof Object)) return;
        if (projectLoadedRef.current) return;

        let cancelled = false;

        const tryLoad = async () => {
            let attempts = 0;
            while (!editorRef.current && attempts < 30) {
                await new Promise((r) => setTimeout(r, 100));
                attempts++;
            }
            if (cancelled) return;

            if (!editorRef.current) {
                setLoadError("Editor failed to initialise. Please refresh the page.");
                setIsLoadingProject(false);
                return;
            }

            try {
                const project = await loadProject(user.uid, projectId);
                if (cancelled) return;
                if (project) {
                    editorRef.current.loadProjectData(project.projectData);
                    setProjectName(project.name);
                }
                projectLoadedRef.current = true;
            } catch (err) {
                console.error("[EditorPage] Load failed:", err);
                if (!cancelled) setLoadError("Failed to load project. Please try again.");
            } finally {
                if (!cancelled) setIsLoadingProject(false);
            }
        };

        tryLoad();
        return () => { cancelled = true; };
    }, [projectId, user, editorRef]);

    // ── Save ──────────────────────────────────────────────────────────────────
    const onSave = useCallback(async () => {
        if (!projectId || !(user instanceof Object)) return;
        try {
            setSaveStatus("saving");
            await handleSave(user.uid, projectId, projectName);
            setSaveStatus("saved");
            setTimeout(() => setSaveStatus("idle"), 2500);
        } catch {
            setSaveStatus("error");
            setTimeout(() => setSaveStatus("idle"), 3000);
        }
    }, [projectId, user, projectName, handleSave]);

    // ── Guards ────────────────────────────────────────────────────────────────
    if (user === null) return <Navigate to="/login" replace />;
    if (!projectId) return <Navigate to="/" replace />;

    const deviceLabel =
        device === "desktop" ? "Desktop — 100%"
            : device === "tablet" ? "Tablet — 768px"
                : "Mobile — 390px";

    // ─── Render ────────────────────────────────────────────────────────────────
    return (
        <TooltipProvider delayDuration={250}>
            <div className="flex flex-col h-full overflow-hidden">

                {/* ════════ TOOLBAR ════════════════════════════════════════════════ */}
                <div className="flex items-center justify-between h-12 px-3 border-b bg-background shrink-0 gap-2">

                    {/* ── Left: icon + project name + save badge ── */}
                    <div className="flex items-center gap-2 min-w-0">
                        {/* Branded icon */}
                        <div className="size-6 shrink-0 rounded-md bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center">
                            <Zap size={12} className="text-white" />
                        </div>

                        {/* Editable project name (shadcn Input, ghost style) */}
                        <Input
                            value={projectName}
                            onChange={(e) => setProjectName(e.target.value)}
                            placeholder="Project name…"
                            aria-label="Project name"
                            className="h-7 w-44 border-transparent bg-transparent px-1 text-sm font-medium shadow-none focus-visible:border-input focus-visible:bg-transparent focus-visible:ring-0"
                        />

                        {/* Save status badges */}
                        {saveStatus === "saved" && (
                            <Badge variant="secondary" className="gap-1 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950 border-emerald-200 dark:border-emerald-800 text-[10px] py-0 hidden sm:flex shrink-0">
                                <CheckCircle2 size={10} /> Saved
                            </Badge>
                        )}
                        {saveStatus === "error" && (
                            <Badge variant="destructive" className="gap-1 text-[10px] py-0 hidden sm:flex shrink-0">
                                <AlertCircle size={10} /> Failed
                            </Badge>
                        )}
                    </div>

                    {/* ── Center: device switcher + undo/redo/clear ── */}
                    <div className="flex items-center gap-1 absolute left-1/2 -translate-x-1/2">
                        {/* Device switcher — segmented control using Button + Separator */}
                        <div className="flex items-center rounded-md border bg-muted/60 p-0.5 gap-0.5">
                            {DEVICE_OPTIONS.map(({ mode, icon, label }) => (
                                <Tooltip key={mode}>
                                    <TooltipTrigger asChild>
                                        <Button
                                            variant={device === mode ? "secondary" : "ghost"}
                                            size="icon-xs"
                                            onClick={() => setDevice(mode)}
                                            aria-label={label}
                                            aria-pressed={device === mode}
                                            className={device === mode ? "shadow-sm" : "text-muted-foreground"}
                                        >
                                            {icon}
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent side="bottom">{label}</TooltipContent>
                                </Tooltip>
                            ))}
                        </div>

                        <Separator orientation="vertical" className="h-5 mx-1" />

                        {/* Undo */}
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button variant="ghost" size="icon-xs" onClick={handleUndo} className="text-muted-foreground hover:text-foreground" aria-label="Undo">
                                    <Undo2 size={13} />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="bottom">Undo</TooltipContent>
                        </Tooltip>

                        {/* Redo */}
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button variant="ghost" size="icon-xs" onClick={handleRedo} className="text-muted-foreground hover:text-foreground" aria-label="Redo">
                                    <Redo2 size={13} />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="bottom">Redo</TooltipContent>
                        </Tooltip>

                        {/* Clear */}
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button variant="ghost" size="icon-xs" onClick={handleClear} className="text-muted-foreground hover:text-destructive hover:bg-destructive/10" aria-label="Clear canvas">
                                    <Trash2 size={13} />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="bottom">Clear Canvas</TooltipContent>
                        </Tooltip>
                    </div>

                    {/* ── Right: Save + Publish buttons ── */}
                    <div className="flex items-center gap-2 shrink-0">
                        <Button
                            onClick={onSave}
                            disabled={isSaving || isLoadingProject}
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs gap-1.5"
                            aria-label="Save project"
                        >
                            {isSaving
                                ? <Loader2 size={13} className="animate-spin" />
                                : <Save size={13} />}
                            Save
                        </Button>

                        <Button
                            onClick={handlePublish}
                            disabled={isLoadingProject}
                            size="sm"
                            className="h-8 text-xs gap-1.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white border-0"
                            aria-label="Publish project"
                        >
                            <Rocket size={13} />
                            Publish
                        </Button>
                    </div>
                </div>

                {/* ════════ ERROR BANNER ══════════════════════════════════════════ */}
                {loadError && (
                    <Alert variant="destructive" className="rounded-none border-x-0 border-t-0 py-2">
                        <AlertCircle className="size-4" />
                        <AlertDescription>{loadError}</AlertDescription>
                    </Alert>
                )}

                {/* ════════ EDITOR SHELL ══════════════════════════════════════════ */}
                <div className="flex flex-1 overflow-hidden relative">

                    {/* ── Loading overlay ────────────────────────────────────────── */}
                    {isLoadingProject && (
                        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-background/80 backdrop-blur-sm gap-4">
                            <div className="flex flex-col items-center gap-3 p-6">
                                <div className="size-12 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center">
                                    <Zap size={22} className="text-white animate-pulse" />
                                </div>
                                <div className="space-y-2 text-center">
                                    <p className="text-sm font-semibold">Loading project…</p>
                                    <p className="text-xs text-muted-foreground">Fetching your canvas from Firestore</p>
                                </div>
                                {/* Shadcn Skeleton bars as a progress indicator */}
                                <div className="flex flex-col gap-2 w-48">
                                    <Skeleton className="h-2 w-full rounded-full" />
                                    <Skeleton className="h-2 w-3/4 rounded-full" />
                                    <Skeleton className="h-2 w-1/2 rounded-full" />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── LEFT PANEL: Blocks / Layers ───────────────────────────── */}
                    {/*
            Tabs wraps both tab-switcher bar and the two panel content areas.
            ScrollArea from shadcn makes the panel content scrollable without
            native scrollbars.
          */}
                    <aside className="w-56 shrink-0 border-r bg-sidebar flex flex-col overflow-hidden">
                        <Tabs defaultValue="blocks" className="flex flex-col flex-1 gap-0 overflow-hidden">

                            {/* Tab switcher bar */}
                            <div className="p-1.5 border-b bg-sidebar shrink-0">
                                <TabsList variant="default" className="w-full h-8">
                                    <TabsTrigger value="blocks" className="flex-1 gap-1.5 text-xs">
                                        <LayoutGrid size={13} />
                                        Blocks
                                    </TabsTrigger>
                                    <TabsTrigger value="layers" className="flex-1 gap-1.5 text-xs">
                                        <Layers size={13} />
                                        Layers
                                    </TabsTrigger>
                                </TabsList>
                            </div>

                            {/* Blocks tab content */}
                            <TabsContent value="blocks" className="flex-1 overflow-hidden mt-0">
                                <ScrollArea className="h-full">
                                    {/* GrapesJS mounts block buttons here */}
                                    <div id="editor-blocks" />
                                </ScrollArea>
                            </TabsContent>

                            {/* Layers tab content */}
                            <TabsContent value="layers" className="flex-1 overflow-hidden mt-0">
                                <ScrollArea className="h-full">
                                    {/* GrapesJS mounts layer tree here */}
                                    <div id="editor-layers" />
                                </ScrollArea>
                            </TabsContent>
                        </Tabs>
                    </aside>

                    {/* ── CANVAS ────────────────────────────────────────────────── */}
                    <main className="flex-1 overflow-hidden flex flex-col bg-muted/30">
                        {/* Device label strip */}
                        <div className="h-7 flex items-center justify-center border-b bg-sidebar shrink-0">
                            <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest">
                                {deviceLabel}
                            </span>
                        </div>
                        {/* GrapesJS canvas mount point */}
                        <div id="gjs" className="flex-1" />
                    </main>

                    {/* ── RIGHT PANEL: Style Manager ────────────────────────────── */}
                    <aside className="w-60 shrink-0 border-l bg-sidebar flex flex-col overflow-hidden">

                        {/* Panel header */}
                        <div className="flex items-center gap-2 h-10 px-3 border-b shrink-0">
                            <Paintbrush size={13} className="text-primary shrink-0" />
                            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
                                Styles
                            </span>
                        </div>
                        <Separator />

                        {/* Style manager scroll area */}
                        <ScrollArea className="flex-1">
                            {/* GrapesJS mounts style sectors here */}
                            <div id="editor-styles" />
                        </ScrollArea>
                    </aside>
                </div>
            </div>

            {/* ── GrapesJS panel CSS overrides (reads shadcn CSS vars) ─────────── */}
            <style>{`
        /* Block grid */
        #editor-blocks .gjs-block-category .gjs-title {
          background: transparent !important;
          color: var(--muted-foreground) !important;
          font-size: 9px !important; font-weight: 700 !important;
          letter-spacing: 0.1em !important; text-transform: uppercase !important;
          padding: 10px 10px 4px !important;
          border-bottom: 1px solid var(--border) !important;
        }
        #editor-blocks .gjs-blocks-c {
          display: grid !important;
          grid-template-columns: 1fr 1fr !important;
          gap: 5px !important; padding: 8px !important;
        }
        #editor-blocks .gjs-block {
          background: var(--accent) !important;
          border: 1px solid var(--border) !important;
          border-radius: 8px !important;
          padding: 10px 6px !important;
          flex-direction: column !important;
          align-items: center !important; gap: 6px !important;
          cursor: grab !important; min-height: 58px !important;
          transition: background 0.15s, border-color 0.15s, transform 0.1s !important;
        }
        #editor-blocks .gjs-block:hover {
          border-color: #6366f1 !important;
          background: color-mix(in srgb, #6366f1 10%, var(--accent)) !important;
          transform: translateY(-1px) !important;
        }
        #editor-blocks .gjs-block:active { cursor: grabbing !important; transform: scale(0.96) !important; }
        #editor-blocks .gjs-block-label {
          color: var(--foreground) !important;
          font-size: 10px !important; font-weight: 600 !important;
        }
        #editor-blocks .gjs-block svg {
          color: var(--muted-foreground) !important;
          width: 20px !important; height: 20px !important;
        }
        #editor-blocks .gjs-block:hover svg { color: #6366f1 !important; }
        #editor-blocks .gjs-block .gjs-block-media { display: flex !important; justify-content: center !important; margin: 0 !important; }

        /* Layers */
        #editor-layers { color: var(--foreground) !important; font-size: 12px !important; }
        #editor-layers .gjs-layer-item { border-bottom: 1px solid var(--border) !important; }
        #editor-layers .gjs-layer-title { padding: 6px 12px !important; cursor: pointer; transition: background .1s; }
        #editor-layers .gjs-layer-title:hover { background: var(--accent) !important; }
        #editor-layers .gjs-layer-title-c { color: var(--foreground) !important; }
        #editor-layers .gjs-layer--selected > .gjs-layer-item > .gjs-layer-title {
          background: color-mix(in srgb, #6366f1 15%, var(--accent)) !important;
          border-left: 2px solid #6366f1 !important;
        }

        /* Style manager */
        #editor-styles { color: var(--foreground) !important; font-size: 12px !important; }
        #editor-styles .gjs-sm-sector-title {
          background: transparent !important;
          color: var(--muted-foreground) !important;
          font-size: 9px !important; font-weight: 700 !important;
          letter-spacing: 0.1em !important; text-transform: uppercase !important;
          padding: 10px 12px 6px !important;
          border-bottom: 1px solid var(--border) !important;
        }
        #editor-styles .gjs-sm-property { padding: 6px 12px !important; }
        #editor-styles .gjs-sm-label {
          color: var(--muted-foreground) !important;
          font-size: 10px !important; font-weight: 600 !important;
          text-transform: uppercase !important; letter-spacing: .05em !important;
          margin-bottom: 4px !important;
        }
        #editor-styles input, #editor-styles select {
          background: var(--input) !important;
          border: 1px solid var(--border) !important;
          border-radius: 6px !important;
          color: var(--foreground) !important;
          font-size: 12px !important; padding: 4px 8px !important;
          outline: none !important; width: 100% !important;
          transition: border-color .15s !important;
        }
        #editor-styles input:focus, #editor-styles select:focus { border-color: #6366f1 !important; }

        /* Canvas */
        #gjs .gjs-cv-canvas { background: var(--muted) !important; }
        .gjs-selected { outline: 2px solid #6366f1 !important; outline-offset: 1px !important; }
        .gjs-hovered  { outline: 1px solid rgba(99,102,241,0.45) !important; }
      `}</style>
        </TooltipProvider>
    );
};

export default EditorPage;
