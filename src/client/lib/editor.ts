import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { simulate, type SimResult } from "@core/automaton";
import { EXAMPLES } from "@core/examples";
import { docBounds } from "@core/geometry";
import { History } from "@core/history";
import { emptyDoc, uid, type Doc } from "@core/model";
import * as ops from "@core/ops";
import { decodeShare, readShareHash } from "@core/serialize";
import { deleteDiagram, lastDiagramId, listDiagrams, loadDiagram, loadPrefs, loadTests, saveDiagram, savePrefs, saveTests, setLastDiagram, type DiagramMeta } from "./storage";

export type Tool = "select" | "state" | "transition" | "pan";
export type Viewport = { x: number; y: number; zoom: number };
export type Origin = "saved" | "new" | "shared" | "example";
export type PanelTab = "properties" | "simulate" | "table";
export type DialogName = "palette" | "shortcuts" | "export" | "about" | "share" | "diagrams" | "panel" | null;

export type Prefs = { grid: boolean; snap: boolean; guides: boolean; leftOpen: boolean; rightOpen: boolean; tab: PanelTab };
export type Editing = { id: string; base: Doc; text: string; original: string; caretAtEnd: boolean };
export type Sim = { input: string; result: SimResult | null; index: number; playing: boolean; speed: number };

export type EditorState = {
  doc: Doc;
  docId: string | null;
  origin: Origin;
  selection: string[];
  tool: Tool;
  viewport: Viewport;
  canvasSize: { w: number; h: number };
  editing: Editing | null;
  hover: string | null;
  tableHover: string | null;
  sim: Sim;
  prefs: Prefs;
  canUndo: boolean;
  canRedo: boolean;
  touched: boolean;
  diagrams: DiagramMeta[];
  dialog: DialogName;
  spacePan: boolean;
  /** Batch test lines and expected results for the current document. */
  tests: { text: string; expected: Record<string, boolean> };
};

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 4;

const defaultPrefs: Prefs = { grid: true, snap: false, guides: true, leftOpen: true, rightOpen: true, tab: "properties" };

let state: EditorState = {
  doc: emptyDoc(),
  docId: null,
  origin: "new",
  selection: [],
  tool: "select",
  viewport: { x: 0, y: 0, zoom: 1 },
  canvasSize: { w: 800, h: 600 },
  editing: null,
  hover: null,
  tableHover: null,
  sim: { input: "", result: null, index: 0, playing: false, speed: 1 },
  prefs: loadPrefs(defaultPrefs),
  canUndo: false,
  canRedo: false,
  touched: false,
  diagrams: [],
  dialog: null,
  spacePan: false,
  tests: { text: "", expected: {} },
};

const listeners = new Set<() => void>();
const undoStack = new History();

export function getState(): EditorState {
  return state;
}

export function setState(patch: Partial<EditorState> | ((s: EditorState) => Partial<EditorState>)) {
  const p = typeof patch === "function" ? patch(state) : patch;
  state = { ...state, ...p };
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useEditor<T>(selector: (s: EditorState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(state),
  );
}

// ---------- persistence ----------

let saveTimer: ReturnType<typeof setTimeout> | undefined;

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 400);
}

export function flushSave() {
  clearTimeout(saveTimer);
  const { docId, doc, origin } = state;
  if (!docId || origin !== "saved") return;
  if (!saveDiagram(docId, doc)) toast.error("Could not save: browser storage is full or disabled.");
  setState({ diagrams: listDiagrams() });
}

/** A share link stays in the URL while its unsaved copy is open, so reloading keeps it. */
function clearShareHash() {
  if (readShareHash(location.hash)) window.history.replaceState(null, "", location.pathname + location.search);
}

/** First edit of a new, shared or example document saves it to My diagrams. */
function ensureSaved() {
  if (state.origin === "saved" && state.docId) return;
  const wasCopy = state.origin === "shared" || state.origin === "example";
  const id = uid();
  setState({ docId: id, origin: "saved" });
  saveDiagram(id, state.doc);
  saveTests(id, state.tests);
  setState({ diagrams: listDiagrams() });
  clearShareHash();
  if (wasCopy) toast.success("Saved a copy to My diagrams");
}

/** Cmd+S: everything saves automatically, so this flushes and says so (saving a copy of an unsaved, non-empty doc). */
export function saveNow() {
  if (state.origin !== "saved" && state.doc.states.length === 0) {
    toast("Nothing to save yet", { description: "Diagrams save automatically once you add something." });
    return;
  }
  const wasSaved = state.origin === "saved";
  ensureSaved();
  flushSave();
  if (wasSaved || state.origin === "new") toast.success("Saved in this browser", { description: "Changes are saved automatically as you work." });
}

export function setPrefs(patch: Partial<Prefs>) {
  setState((s) => ({ prefs: { ...s.prefs, ...patch } }));
  savePrefs(state.prefs);
}

// ---------- document changes ----------

function rerunSim(doc: Doc): Partial<EditorState> {
  const sim = state.sim;
  if (!sim.result) return {};
  const result = simulate(doc, sim.input);
  return { sim: { ...sim, result, index: Math.min(sim.index, Math.max(0, result.steps.length - 1)) } };
}

function applyDoc(doc: Doc, extra: Partial<EditorState> = {}) {
  const ids = new Set([...doc.states.map((s) => s.id), ...doc.transitions.map((t) => t.id)]);
  setState((s) => ({
    doc,
    selection: (extra.selection ?? s.selection).filter((id) => ids.has(id)),
    canUndo: undoStack.canUndo,
    canRedo: undoStack.canRedo,
    touched: true,
    ...rerunSim(doc),
    ...extra,
  }));
}

/** Records an undoable edit. Edits sharing a `key` within a second merge into one step. */
export function commit(next: Doc, label: string, opts: { key?: string; selection?: string[] } = {}) {
  if (next === state.doc) {
    if (opts.selection) setState({ selection: opts.selection });
    return;
  }
  undoStack.record(state.doc, next, label, opts.key);
  applyDoc(next, opts.selection ? { selection: opts.selection } : {});
  ensureSaved();
  scheduleSave();
}

/** Live update during a gesture; finish with commitFrom(base). */
export function transient(next: Doc) {
  setState({ doc: next, ...rerunSim(next) });
}

export function commitFrom(base: Doc, label: string) {
  if (undoStack.record(base, state.doc, label)) {
    applyDoc(state.doc);
    ensureSaved();
    scheduleSave();
  } else setState({ doc: state.doc });
}

export function undo() {
  finishEditing(true);
  const r = undoStack.undo(state.doc);
  if (!r) return;
  applyDoc(r.doc);
  scheduleSave();
}

export function redo() {
  finishEditing(true);
  const r = undoStack.redo(state.doc);
  if (!r) return;
  applyDoc(r.doc);
  scheduleSave();
}

// ---------- loading documents ----------

function loadInto(doc: Doc, docId: string | null, origin: Origin, tests = loadTests(docId)) {
  if (origin !== "shared") clearShareHash();
  finishEditing(false);
  undoStack.clear();
  setState({
    doc,
    docId,
    origin,
    selection: [],
    editing: null,
    canUndo: false,
    canRedo: false,
    touched: doc.states.length > 0,
    sim: { ...state.sim, result: null, index: 0, playing: false },
    tests,
    diagrams: listDiagrams(),
  });
  if (origin === "saved") setLastDiagram(docId);
  zoomToFit(false);
}

let initialized = false;

/** Loads the shared link in the URL hash, else the last diagram. Runs once per page load. */
export function initDocument() {
  if (initialized) return;
  initialized = true;
  setState({ diagrams: listDiagrams() });
  window.addEventListener("hashchange", openSharedFromHash);
  if (openSharedFromHash()) return;
  const last = lastDiagramId();
  const doc = last ? loadDiagram(last) : null;
  if (last && doc) loadInto(doc, last, "saved");
  else loadInto(emptyDoc(), null, "new");
}

/** Opens the diagram carried by a `#d=` link, if any (on load, or when a link is pasted into an open tab). */
function openSharedFromHash(): boolean {
  const token = readShareHash(location.hash);
  if (token) {
    const r = decodeShare(token);
    if (!r.ok) clearShareHash();
    if (r.ok) {
      flushSave();
      loadInto(r.doc, null, "shared", { text: "", expected: {} });
      toast("Opened a shared diagram", { description: "Edits are saved as your own copy." });
      return true;
    }
    toast.error(r.error);
  }
  return false;
}

export function openDiagram(id: string) {
  flushSave();
  const doc = loadDiagram(id);
  if (!doc) {
    toast.error("This diagram could not be read.");
    deleteDiagram(id);
    setState({ diagrams: listDiagrams() });
    return;
  }
  loadInto(doc, id, "saved");
}

export function newDiagram() {
  flushSave();
  const n = state.diagrams.filter((d) => /^Untitled( \d+)?$/.test(d.name)).length;
  loadInto(emptyDoc(n ? `Untitled ${n + 1}` : "Untitled"), null, "new");
  setState({ touched: false });
}

export function openExample(id: string) {
  const ex = EXAMPLES.find((e) => e.id === id);
  if (!ex) return;
  flushSave();
  const expected: Record<string, boolean> = {};
  for (const s of ex.samples) expected[s.input || "ε"] = s.accept;
  loadInto(structuredClone(ex.doc), null, "example", { text: ex.samples.map((s) => s.input || "ε").join("\n"), expected });
}

export function importDocument(doc: Doc) {
  flushSave();
  const id = uid();
  saveDiagram(id, doc);
  loadInto(doc, id, "saved");
}

export function duplicateDiagram(id: string) {
  const doc = id === state.docId ? state.doc : loadDiagram(id);
  if (!doc) return;
  const copyId = uid();
  saveDiagram(copyId, { ...doc, name: `${doc.name} copy` });
  saveTests(copyId, loadTests(id));
  loadInto({ ...doc, name: `${doc.name} copy` }, copyId, "saved");
}

export function renameDiagram(id: string, name: string) {
  const clean = name.trim().slice(0, 120) || "Untitled";
  if (id === state.docId) {
    commit({ ...state.doc, name: clean }, "Rename", { key: "rename" });
    flushSave();
    return;
  }
  const doc = loadDiagram(id);
  if (doc) saveDiagram(id, { ...doc, name: clean });
  setState({ diagrams: listDiagrams() });
}

export function removeDiagram(id: string) {
  deleteDiagram(id);
  if (id === state.docId) {
    const next = listDiagrams()[0];
    if (next) openDiagram(next.id);
    else {
      setLastDiagram(null);
      loadInto(emptyDoc(), null, "new");
    }
  }
  setState({ diagrams: listDiagrams() });
}

export function setTests(tests: EditorState["tests"]) {
  setState({ tests });
  if (state.docId && state.origin === "saved") saveTests(state.docId, tests);
}

// ---------- selection & tools ----------

export function select(ids: string[]) {
  if (state.editing && !(ids.length === 1 && ids[0] === state.editing.id)) finishEditing(true);
  setState({ selection: ids });
}

export function setTool(tool: Tool) {
  finishEditing(true);
  setState({ tool });
}

export function selectAll() {
  select([...state.doc.states.map((s) => s.id), ...state.doc.transitions.map((t) => t.id)]);
}

export function deleteSelection() {
  if (!state.selection.length) return;
  const n = state.selection.length;
  commit(ops.deleteItems(state.doc, state.selection), n > 1 ? `Delete ${n} items` : "Delete", { selection: [] });
}

export function toggleAccepting(id: string) {
  commit(ops.toggleAccepting(state.doc, id), "Toggle accepting");
}

export function setStartState(id: string | null) {
  commit(ops.setStart(state.doc, id), id ? "Set start state" : "Clear start state");
}

let clip: ops.Clip | null = null;
let pasteCount = 0;

export function copySelection(cut = false) {
  const c = ops.copyItems(state.doc, state.selection);
  if (!c) return;
  clip = c;
  pasteCount = 0;
  if (cut) deleteSelection();
}

export function paste() {
  if (!clip) return;
  pasteCount++;
  const r = ops.pasteClip(state.doc, clip, 24 * pasteCount, 24 * pasteCount);
  commit(r.doc, "Paste", { selection: r.ids });
}

export function duplicate() {
  const c = ops.copyItems(state.doc, state.selection);
  if (!c) return;
  const r = ops.pasteClip(state.doc, c, 24, 24);
  commit(r.doc, "Duplicate", { selection: r.ids });
}

export function nudge(dx: number, dy: number) {
  const moving = state.doc.states.filter((s) => state.selection.includes(s.id));
  if (!moving.length) return;
  commit(ops.moveStates(state.doc, new Map(moving.map((s) => [s.id, { x: s.x + dx, y: s.y + dy }]))), "Move", { key: "nudge" });
}

// ---------- label editing ----------

export function labelOf(doc: Doc, id: string): string | null {
  return doc.states.find((s) => s.id === id)?.label ?? doc.transitions.find((t) => t.id === id)?.label ?? null;
}

/** Starts in-place label editing; `text` replaces or extends the current label. */
export function startEditing(id: string, text?: string) {
  const original = labelOf(state.doc, id);
  if (original === null) return;
  finishEditing(true);
  const value = text ?? original;
  const base = state.doc;
  setState({ editing: { id, base, text: value, original, caretAtEnd: text !== undefined }, selection: [id] });
  if (value !== original) transient(ops.setLabel(base, id, value));
}

export function updateEditing(text: string) {
  const e = state.editing;
  if (!e) return;
  setState({ editing: { ...e, text } });
  transient(ops.setLabel(e.base, e.id, text));
}

export function finishEditing(confirm: boolean) {
  const e = state.editing;
  if (!e) return;
  setState({ editing: null });
  if (!confirm || e.text === e.original) {
    transient(e.base);
    return;
  }
  transient(ops.setLabel(e.base, e.id, e.text));
  commitFrom(e.base, "Edit label");
}

// ---------- viewport ----------

export function screenToWorld(sx: number, sy: number) {
  const { x, y, zoom } = state.viewport;
  return { x: (sx - x) / zoom, y: (sy - y) / zoom };
}

export function setViewport(v: Viewport) {
  setState({ viewport: { ...v, zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.zoom)) } });
}

export function zoomAt(sx: number, sy: number, factor: number) {
  const { x, y, zoom } = state.viewport;
  const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom * factor));
  const wx = (sx - x) / zoom;
  const wy = (sy - y) / zoom;
  setState({ viewport: { zoom: z, x: sx - wx * z, y: sy - wy * z } });
}

export function zoomBy(factor: number) {
  zoomAt(state.canvasSize.w / 2, state.canvasSize.h / 2, factor);
}

export function zoomTo(z: number) {
  zoomBy(z / state.viewport.zoom);
}

export function zoomToFit(allowZoomIn = true) {
  const b = docBounds(state.doc);
  const { w, h } = state.canvasSize;
  if (!b) {
    setState({ viewport: { x: w / 2 - 300, y: h / 2 - 200, zoom: 1 } });
    return;
  }
  const pad = Math.min(80, Math.min(w, h) * 0.12);
  const bw = Math.max(1, b.maxX - b.minX);
  const bh = Math.max(1, b.maxY - b.minY);
  let z = Math.min((w - pad * 2) / bw, (h - pad * 2) / bh, allowZoomIn ? 2 : 1.25);
  z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
  setState({ viewport: { zoom: z, x: w / 2 - ((b.minX + b.maxX) / 2) * z, y: h / 2 - ((b.minY + b.maxY) / 2) * z } });
}

// ---------- simulation ----------

let playTimer: ReturnType<typeof setTimeout> | undefined;

export function setSimInput(input: string) {
  stopPlaying();
  setState((s) => ({ sim: { ...s.sim, input, result: null, index: 0 } }));
}

export function runSim(): SimResult {
  stopPlaying();
  const result = simulate(state.doc, state.sim.input);
  setState((s) => ({ sim: { ...s.sim, result, index: result.steps.length - 1 } }));
  return result;
}

function ensureResult(): SimResult {
  if (state.sim.result) return state.sim.result;
  const result = simulate(state.doc, state.sim.input);
  setState((s) => ({ sim: { ...s.sim, result, index: 0 } }));
  return result;
}

export function stepSim(delta: number) {
  const fresh = !state.sim.result;
  const r = ensureResult();
  if (fresh && delta > 0) return;
  const index = Math.max(0, Math.min(r.steps.length - 1, state.sim.index + delta));
  setState((s) => ({ sim: { ...s.sim, index } }));
}

export function resetSim() {
  stopPlaying();
  setState((s) => ({ sim: { ...s.sim, result: null, index: 0 } }));
}

export function stopPlaying() {
  clearTimeout(playTimer);
  if (state.sim.playing) setState((s) => ({ sim: { ...s.sim, playing: false } }));
}

export function togglePlay() {
  if (state.sim.playing) return stopPlaying();
  let r = ensureResult();
  if (state.sim.index >= r.steps.length - 1) {
    r = simulate(state.doc, state.sim.input);
    setState((s) => ({ sim: { ...s.sim, result: r, index: 0 } }));
  }
  setState((s) => ({ sim: { ...s.sim, playing: true } }));
  const tick = () => {
    const { sim } = state;
    if (!sim.playing || !sim.result) return;
    if (sim.index >= sim.result.steps.length - 1) return stopPlaying();
    setState({ sim: { ...sim, index: sim.index + 1 } });
    playTimer = setTimeout(tick, 700 / state.sim.speed);
  };
  playTimer = setTimeout(tick, 700 / state.sim.speed);
}

export function setSimSpeed(speed: number) {
  setState((s) => ({ sim: { ...s.sim, speed } }));
}

export function openDialog(dialog: DialogName) {
  finishEditing(true);
  setState({ dialog });
}

if (import.meta.env.DEV) (globalThis as Record<string, unknown>).__fsm = { getState, setState };
