import type { Doc } from "@core/model";
import { parseDoc } from "@core/serialize";

export type DiagramMeta = { id: string; name: string; updatedAt: number };

const INDEX = "fsm:diagrams";
const LAST = "fsm:last";
const docKey = (id: string) => `fsm:diagram:${id}`;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function listDiagrams(): DiagramMeta[] {
  const list = read<DiagramMeta[]>(INDEX, []);
  return Array.isArray(list) ? list.filter((d) => d && typeof d.id === "string").sort((a, b) => b.updatedAt - a.updatedAt) : [];
}

export function loadDiagram(id: string): Doc | null {
  const r = parseDoc(read<unknown>(docKey(id), null));
  return r.ok ? r.doc : null;
}

/**
 * Stores a diagram and moves it to the top of the list. Saving an unchanged diagram
 * (switching away from it, closing the tab) keeps its timestamp, so the list does not reorder.
 */
export function saveDiagram(id: string, doc: Doc): boolean {
  const raw = JSON.stringify(doc);
  const all = listDiagrams();
  const entry = all.find((d) => d.id === id);
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(docKey(id));
  } catch {
    /* storage unavailable */
  }
  write(LAST, id);
  if (entry && stored === raw && entry.name === doc.name) return true;
  try {
    localStorage.setItem(docKey(id), raw);
  } catch {
    return false;
  }
  const list = all.filter((d) => d.id !== id);
  list.unshift({ id, name: doc.name, updatedAt: Date.now() });
  return write(INDEX, list);
}

export function deleteDiagram(id: string) {
  try {
    localStorage.removeItem(docKey(id));
    localStorage.removeItem(`fsm:tests:${id}`);
  } catch {
    /* storage unavailable */
  }
  write(
    INDEX,
    listDiagrams().filter((d) => d.id !== id),
  );
}

export function lastDiagramId(): string | null {
  return read<string | null>(LAST, null);
}

export function setLastDiagram(id: string | null) {
  if (id) write(LAST, id);
  else
    try {
      localStorage.removeItem(LAST);
    } catch {
      /* storage unavailable */
    }
}

export type BatchTests = { text: string; expected: Record<string, boolean> };

export function loadTests(id: string | null): BatchTests {
  return id ? read<BatchTests>(`fsm:tests:${id}`, { text: "", expected: {} }) : { text: "", expected: {} };
}

export function saveTests(id: string, tests: BatchTests) {
  write(`fsm:tests:${id}`, tests);
}

export function loadPrefs<T extends object>(fallback: T): T {
  return { ...fallback, ...read<Partial<T>>("fsm:prefs", {}) };
}

export function savePrefs(prefs: object) {
  write("fsm:prefs", prefs);
}
