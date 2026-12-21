import type { Doc, State, Transition } from "./model";

type Change<T> = { id: string; before: T | null; after: T | null; beforeIndex: number; afterIndex: number };
type MetaKey = "name" | "startId" | "startAngle";

/** A reversible edit: entity-level before/after records, so undo and redo never replay logic. */
export type Patch = {
  states: Change<State>[];
  transitions: Change<Transition>[];
  meta: { key: MetaKey; before: unknown; after: unknown }[];
};

function diffList<T extends { id: string }>(a: T[], b: T[]): Change<T>[] {
  const out: Change<T>[] = [];
  const ai = new Map(a.map((x, i) => [x.id, i]));
  const bi = new Map(b.map((x, i) => [x.id, i]));
  for (const [id, i] of ai) {
    const j = bi.get(id);
    if (j === undefined) out.push({ id, before: a[i], after: null, beforeIndex: i, afterIndex: -1 });
    else if (a[i] !== b[j] && JSON.stringify(a[i]) !== JSON.stringify(b[j])) out.push({ id, before: a[i], after: b[j], beforeIndex: i, afterIndex: j });
  }
  for (const [id, j] of bi) if (!ai.has(id)) out.push({ id, before: null, after: b[j], beforeIndex: -1, afterIndex: j });
  return out;
}

export function diff(a: Doc, b: Doc): Patch {
  const meta: Patch["meta"] = [];
  for (const key of ["name", "startId", "startAngle"] as const) if (a[key] !== b[key]) meta.push({ key, before: a[key], after: b[key] });
  return { states: diffList(a.states, b.states), transitions: diffList(a.transitions, b.transitions), meta };
}

export function isEmpty(p: Patch): boolean {
  return !p.states.length && !p.transitions.length && !p.meta.length;
}

function applyList<T extends { id: string }>(list: T[], changes: Change<T>[], forward: boolean): T[] {
  let out = [...list];
  const removed = new Set<string>();
  const inserts: { index: number; item: T }[] = [];
  for (const c of changes) {
    const from = forward ? c.before : c.after;
    const to = forward ? c.after : c.before;
    const toIndex = forward ? c.afterIndex : c.beforeIndex;
    if (to === null) removed.add(c.id);
    else if (from === null) inserts.push({ index: toIndex, item: to });
    else out = out.map((x) => (x.id === c.id ? to : x));
  }
  out = out.filter((x) => !removed.has(x.id));
  inserts.sort((p, q) => p.index - q.index);
  for (const { index, item } of inserts) out.splice(Math.min(index, out.length), 0, item);
  return out;
}

export function applyPatch(doc: Doc, p: Patch, forward: boolean): Doc {
  const next: Doc = {
    ...doc,
    states: applyList(doc.states, p.states, forward),
    transitions: applyList(doc.transitions, p.transitions, forward),
  };
  for (const m of p.meta) {
    const v = forward ? m.after : m.before;
    if (v === undefined) delete (next as Partial<Doc>)[m.key];
    else (next as Record<MetaKey, unknown>)[m.key] = v;
  }
  return next;
}

export type Entry = { label: string; patch: Patch; key?: string; at: number };

export class History {
  past: Entry[] = [];
  future: Entry[] = [];
  constructor(private limit = 300) {}

  /**
   * Records the edit before → after. With a coalesce key equal to the last entry's (within `window` ms),
   * the edit is merged into it, so typing or nudging makes one undo step.
   */
  record(before: Doc, after: Doc, label: string, key?: string, now = Date.now(), window = 1200): boolean {
    const last = this.past[this.past.length - 1];
    if (key && last?.key === key && now - last.at < window) {
      const base = applyPatch(before, last.patch, false);
      const patch = diff(base, after);
      if (isEmpty(patch)) this.past.pop();
      else this.past[this.past.length - 1] = { ...last, patch, at: now };
      this.future = [];
      return true;
    }
    const patch = diff(before, after);
    if (isEmpty(patch)) return false;
    this.past.push({ label, patch, key, at: now });
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
    return true;
  }

  undo(doc: Doc): { doc: Doc; entry: Entry } | null {
    const e = this.past.pop();
    if (!e) return null;
    this.future.push(e);
    return { doc: applyPatch(doc, e.patch, false), entry: e };
  }

  redo(doc: Doc): { doc: Doc; entry: Entry } | null {
    const e = this.future.pop();
    if (!e) return null;
    this.past.push({ ...e, key: undefined });
    return { doc: applyPatch(doc, e.patch, true), entry: e };
  }

  clear() {
    this.past = [];
    this.future = [];
  }

  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
}
