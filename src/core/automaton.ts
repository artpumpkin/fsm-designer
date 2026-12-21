import { EPSILON, parseSymbols, tokenizeInput } from "./labels";
import type { Doc } from "./model";

export type Move = { to: string; via: string };
/** stateId → symbol → moves */
export type MoveIndex = Map<string, Map<string, Move[]>>;
export type AutomatonKind = "DFA" | "NFA" | "ε-NFA";

export function buildIndex(doc: Doc): MoveIndex {
  const index: MoveIndex = new Map(doc.states.map((s) => [s.id, new Map()]));
  for (const t of doc.transitions) {
    const bySym = index.get(t.from);
    if (!bySym || !index.has(t.to)) continue;
    for (const sym of parseSymbols(t.label)) {
      const list = bySym.get(sym) ?? [];
      list.push({ to: t.to, via: t.id });
      bySym.set(sym, list);
    }
  }
  return index;
}

/** Input alphabet in display order (ε excluded): numbers numerically, then everything else. */
export function alphabet(doc: Doc): string[] {
  const set = new Set<string>();
  for (const t of doc.transitions) for (const s of parseSymbols(t.label)) if (s !== EPSILON) set.add(s);
  return [...set].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

export function hasEpsilon(doc: Doc): boolean {
  return doc.transitions.some((t) => parseSymbols(t.label).includes(EPSILON));
}

export function classify(doc: Doc, index = buildIndex(doc)): AutomatonKind {
  if (hasEpsilon(doc)) return "ε-NFA";
  for (const bySym of index.values()) for (const moves of bySym.values()) if (new Set(moves.map((m) => m.to)).size > 1) return "NFA";
  return "DFA";
}

/** ε-closure of a set of states, with the ε-transitions followed to reach it. */
export function epsilonClosure(index: MoveIndex, from: Iterable<string>): { states: Set<string>; taken: Set<string> } {
  const states = new Set(from);
  const taken = new Set<string>();
  const stack = [...states];
  while (stack.length) {
    const s = stack.pop()!;
    for (const m of index.get(s)?.get(EPSILON) ?? []) {
      taken.add(m.via);
      if (!states.has(m.to)) {
        states.add(m.to);
        stack.push(m.to);
      }
    }
  }
  return { states, taken };
}

export type SimStep = {
  /** Active state set after this step (ε-closure applied). */
  active: string[];
  /** Number of input symbols consumed. */
  consumed: number;
  /** Transitions taken in this step, including ε-moves of the closure. */
  taken: string[];
  symbol: string | null;
};

export type SimResult = {
  tokens: string[];
  steps: SimStep[];
  accepted: boolean;
  error: "no-start" | null;
  /** Index of the symbol after which no state was active, if the run died early. */
  stuckAt: number | null;
};

export function simulate(doc: Doc, input: string, index = buildIndex(doc)): SimResult {
  const tokens = tokenizeInput(input, alphabet(doc));
  if (!doc.startId || !index.has(doc.startId)) return { tokens, steps: [], accepted: false, error: "no-start", stuckAt: null };
  const first = epsilonClosure(index, [doc.startId]);
  const steps: SimStep[] = [{ active: [...first.states], consumed: 0, taken: [...first.taken], symbol: null }];
  let current = first.states;
  let stuckAt: number | null = null;
  for (let i = 0; i < tokens.length; i++) {
    const sym = tokens[i];
    const next = new Set<string>();
    const taken = new Set<string>();
    for (const s of current) {
      for (const m of index.get(s)?.get(sym) ?? []) {
        next.add(m.to);
        taken.add(m.via);
      }
    }
    const closed = epsilonClosure(index, next);
    closed.taken.forEach((t) => taken.add(t));
    current = closed.states;
    steps.push({ active: [...current], consumed: i + 1, taken: [...taken], symbol: sym });
    if (current.size === 0) {
      stuckAt = i;
      break;
    }
  }
  const accepting = new Set(doc.states.filter((s) => s.accepting).map((s) => s.id));
  const accepted = stuckAt === null && [...current].some((s) => accepting.has(s));
  return { tokens, steps, accepted, error: null, stuckAt };
}

export function accepts(doc: Doc, input: string): boolean {
  return simulate(doc, input).accepted;
}

export function reachable(doc: Doc, index = buildIndex(doc)): Set<string> {
  const seen = new Set<string>();
  if (!doc.startId || !index.has(doc.startId)) return seen;
  const stack = [doc.startId];
  while (stack.length) {
    const s = stack.pop()!;
    if (seen.has(s)) continue;
    seen.add(s);
    for (const moves of index.get(s)?.values() ?? []) for (const m of moves) stack.push(m.to);
  }
  return seen;
}

/** Transition table: for each state and symbol, the target state ids (ε column included when used). */
export function transitionTable(doc: Doc, index = buildIndex(doc)) {
  const symbols = alphabet(doc);
  if (hasEpsilon(doc)) symbols.push(EPSILON);
  const rows = doc.states.map((s) => ({
    state: s,
    cells: symbols.map((sym) => {
      const moves = index.get(s.id)?.get(sym) ?? [];
      return { symbol: sym, targets: [...new Set(moves.map((m) => m.to))], via: moves.map((m) => m.via) };
    }),
  }));
  return { symbols, rows };
}
