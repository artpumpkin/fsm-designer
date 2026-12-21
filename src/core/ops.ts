import { freeLoopAngle } from "./geometry";
import { uid, type Doc, type State, type Transition } from "./model";

/** Next free `q_n` label. */
export function nextStateLabel(doc: Doc): string {
  const used = new Set(doc.states.map((s) => s.label));
  for (let n = 0; ; n++) if (!used.has(`q_${n}`)) return `q_${n}`;
}

export function addState(doc: Doc, x: number, y: number, id = uid()): { doc: Doc; id: string } {
  const state: State = { id, x, y, label: nextStateLabel(doc), accepting: false };
  const first = doc.states.length === 0 && !doc.startId;
  return { doc: { ...doc, states: [...doc.states, state], startId: first ? id : doc.startId }, id };
}

/** Adds a transition; an existing one with the same endpoints is returned instead of a duplicate. */
export function addTransition(doc: Doc, from: string, to: string, id = uid()): { doc: Doc; id: string; existed: boolean } {
  const existing = doc.transitions.find((t) => t.from === from && t.to === to);
  if (existing) return { doc, id: existing.id, existed: true };
  const t: Transition = { id, from, to, label: "", bend: from === to ? freeLoopAngle(doc, from) : 0 };
  return { doc: { ...doc, transitions: [...doc.transitions, t] }, id, existed: false };
}

export function updateState(doc: Doc, id: string, patch: Partial<Omit<State, "id">>): Doc {
  return { ...doc, states: doc.states.map((s) => (s.id === id ? { ...s, ...patch } : s)) };
}

export function updateTransition(doc: Doc, id: string, patch: Partial<Omit<Transition, "id" | "from" | "to">>): Doc {
  return { ...doc, transitions: doc.transitions.map((t) => (t.id === id ? { ...t, ...patch } : t)) };
}

export function setLabel(doc: Doc, id: string, label: string): Doc {
  if (doc.states.some((s) => s.id === id)) return updateState(doc, id, { label });
  return updateTransition(doc, id, { label });
}

export function toggleAccepting(doc: Doc, id: string): Doc {
  return { ...doc, states: doc.states.map((s) => (s.id === id ? { ...s, accepting: !s.accepting } : s)) };
}

export function setStart(doc: Doc, id: string | null): Doc {
  return { ...doc, startId: id };
}

/** Sets absolute positions (from a drag that started at `origin`) for the given states. */
export function moveStates(doc: Doc, positions: Map<string, { x: number; y: number }>): Doc {
  return { ...doc, states: doc.states.map((s) => (positions.has(s.id) ? { ...s, ...positions.get(s.id)! } : s)) };
}

/** Removes items; a state takes its transitions with it. */
export function deleteItems(doc: Doc, ids: Iterable<string>): Doc {
  const kill = new Set(ids);
  const states = doc.states.filter((s) => !kill.has(s.id));
  const alive = new Set(states.map((s) => s.id));
  const transitions = doc.transitions.filter((t) => !kill.has(t.id) && alive.has(t.from) && alive.has(t.to));
  return { ...doc, states, transitions, startId: doc.startId && alive.has(doc.startId) ? doc.startId : null };
}

export type Clip = { states: State[]; transitions: Transition[] };

/** Copies the selected states and the transitions between them. */
export function copyItems(doc: Doc, ids: Iterable<string>): Clip | null {
  const set = new Set(ids);
  for (const t of doc.transitions) {
    if (set.has(t.id)) {
      set.add(t.from);
      set.add(t.to);
    }
  }
  const states = doc.states.filter((s) => set.has(s.id));
  if (!states.length) return null;
  const transitions = doc.transitions.filter((t) => set.has(t.from) && set.has(t.to));
  return { states, transitions };
}

/** Pastes a clip with fresh ids, offset by (dx, dy); returns the new ids. */
export function pasteClip(doc: Doc, clip: Clip, dx: number, dy: number, makeId = uid): { doc: Doc; ids: string[] } {
  const map = new Map(clip.states.map((s) => [s.id, makeId()]));
  const used = new Set(doc.states.map((s) => s.label));
  const states = clip.states.map((s) => {
    let label = s.label;
    if (used.has(label) && /^q_\d+$/.test(label)) {
      for (let n = 0; ; n++) if (!used.has(`q_${n}`)) {
        label = `q_${n}`;
        break;
      }
    }
    used.add(label);
    return { ...s, id: map.get(s.id)!, x: s.x + dx, y: s.y + dy, label };
  });
  const transitions = clip.transitions.map((t) => ({ ...t, id: makeId(), from: map.get(t.from)!, to: map.get(t.to)! }));
  return {
    doc: { ...doc, states: [...doc.states, ...states], transitions: [...doc.transitions, ...transitions] },
    ids: [...states.map((s) => s.id), ...transitions.map((t) => t.id)],
  };
}

/** Removes transitions whose endpoints no longer exist and a dangling start id. */
export function repair(doc: Doc): Doc {
  const ids = new Set(doc.states.map((s) => s.id));
  return {
    ...doc,
    transitions: doc.transitions.filter((t) => ids.has(t.from) && ids.has(t.to)),
    startId: doc.startId && ids.has(doc.startId) ? doc.startId : null,
  };
}
