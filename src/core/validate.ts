import { alphabet, buildIndex, classify, reachable } from "./automaton";
import { EPSILON, plainText } from "./labels";
import type { Doc } from "./model";

export type Issue = {
  code: "no-start" | "no-accepting" | "unreachable" | "incomplete" | "nondeterministic" | "duplicate-label";
  severity: "warning" | "info";
  message: string;
  /** Items to select when the issue is clicked. */
  ids: string[];
};

const name = (label: string) => plainText(label) || "unnamed state";

export function validate(doc: Doc): Issue[] {
  if (!doc.states.length) return [];
  const issues: Issue[] = [];
  const index = buildIndex(doc);
  const byId = new Map(doc.states.map((s) => [s.id, s]));

  if (!doc.startId || !byId.has(doc.startId)) {
    issues.push({ code: "no-start", severity: "warning", message: "No start state", ids: [] });
  } else {
    const seen = reachable(doc, index);
    for (const s of doc.states) {
      if (!seen.has(s.id)) issues.push({ code: "unreachable", severity: "warning", message: `${name(s.label)} is unreachable`, ids: [s.id] });
    }
  }

  if (!doc.states.some((s) => s.accepting)) issues.push({ code: "no-accepting", severity: "info", message: "No accepting state", ids: [] });

  const labels = new Map<string, string[]>();
  for (const s of doc.states) {
    const key = plainText(s.label).trim();
    if (key) labels.set(key, [...(labels.get(key) ?? []), s.id]);
  }
  for (const [label, ids] of labels) {
    if (ids.length > 1) issues.push({ code: "duplicate-label", severity: "warning", message: `${ids.length} states are named ${label}`, ids });
  }

  const kind = classify(doc, index);
  for (const s of doc.states) {
    for (const [sym, moves] of index.get(s.id) ?? []) {
      if (sym === EPSILON) continue;
      const targets = new Set(moves.map((m) => m.to));
      if (targets.size > 1) {
        issues.push({
          code: "nondeterministic",
          severity: "info",
          message: `${name(s.label)} has ${targets.size} moves on ${sym}`,
          ids: moves.map((m) => m.via),
        });
      }
    }
  }

  if (kind === "DFA") {
    const symbols = alphabet(doc);
    for (const s of doc.states) {
      const missing = symbols.filter((sym) => !index.get(s.id)?.has(sym));
      if (missing.length) {
        issues.push({ code: "incomplete", severity: "info", message: `${name(s.label)} has no move on ${missing.join(", ")}`, ids: [s.id] });
      }
    }
  }
  return issues;
}
