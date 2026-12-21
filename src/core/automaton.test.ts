import { describe, expect, it } from "vitest";
import { alphabet, buildIndex, classify, epsilonClosure, reachable, simulate, transitionTable } from "./automaton";
import { EXAMPLES } from "./examples";
import { EPSILON } from "./labels";
import type { Doc } from "./model";

const ex = (id: string) => EXAMPLES.find((e) => e.id === id)!.doc;

const nfa: Doc = {
  version: 1,
  name: "ends in 01 (NFA)",
  states: [
    { id: "a", x: 0, y: 0, label: "a", accepting: false },
    { id: "b", x: 100, y: 0, label: "b", accepting: false },
    { id: "c", x: 200, y: 0, label: "c", accepting: true },
  ],
  transitions: [
    { id: "aa", from: "a", to: "a", label: "0,1", bend: 0 },
    { id: "ab", from: "a", to: "b", label: "0", bend: 0 },
    { id: "bc", from: "b", to: "c", label: "1", bend: 0 },
  ],
  startId: "a",
};

describe("automaton semantics", () => {
  it("classifies DFA, NFA and ε-NFA", () => {
    expect(classify(ex("div3"))).toBe("DFA");
    expect(classify(nfa)).toBe("NFA");
    expect(classify(ex("enfa"))).toBe("ε-NFA");
  });

  it("computes the alphabet without ε, in natural order", () => {
    expect(alphabet(ex("div3"))).toEqual(["0", "1"]);
    expect(alphabet(ex("enfa"))).toEqual(["a", "b"]);
  });

  it("computes ε-closure transitively", () => {
    const doc: Doc = {
      ...nfa,
      transitions: [
        { id: "e1", from: "a", to: "b", label: "", bend: 0 },
        { id: "e2", from: "b", to: "c", label: "\\epsilon", bend: 0 },
        { id: "e3", from: "c", to: "a", label: "ε", bend: 0 },
      ],
    };
    const { states, taken } = epsilonClosure(buildIndex(doc), ["a"]);
    expect([...states].sort()).toEqual(["a", "b", "c"]);
    expect([...taken].sort()).toEqual(["e1", "e2", "e3"]);
    expect(epsilonClosure(buildIndex(nfa), ["b"]).states).toEqual(new Set(["b"]));
  });

  it("simulates a DFA step by step", () => {
    const r = simulate(ex("div3"), "110");
    expect(r.accepted).toBe(true);
    expect(r.steps.map((s) => s.active)).toEqual([["r0"], ["r1"], ["r0"], ["r0"]]);
    expect(r.steps[1].taken).toEqual(["t1"]);
    expect(r.steps.map((s) => s.consumed)).toEqual([0, 1, 2, 3]);
    expect(simulate(ex("div3"), "10").accepted).toBe(false);
  });

  it("simulates an NFA with state sets", () => {
    const r = simulate(nfa, "1001");
    expect(r.accepted).toBe(true);
    expect(new Set(r.steps[2].active)).toEqual(new Set(["a", "b"]));
    expect(simulate(nfa, "10").accepted).toBe(false);
  });

  it("applies ε-closure at the start and after each symbol", () => {
    const doc = ex("enfa");
    const r = simulate(doc, "ab");
    expect(new Set(r.steps[0].active)).toEqual(new Set(["n0", "n1", "n2"]));
    expect(r.steps[0].taken.sort()).toEqual(["t0", "t1"]);
    expect(r.accepted).toBe(true);
    expect(simulate(doc, "").accepted).toBe(true);
    expect(simulate(doc, "ba").accepted).toBe(false);
  });

  it("stops when no state is active and reports where", () => {
    const r = simulate(nfa, "0x1");
    expect(r.stuckAt).toBe(1);
    expect(r.accepted).toBe(false);
    expect(r.steps.at(-1)!.active).toEqual([]);
  });

  it("reports a missing start state", () => {
    const r = simulate({ ...nfa, startId: null }, "01");
    expect(r.error).toBe("no-start");
    expect(r.accepted).toBe(false);
  });

  it("passes every example's sample strings", () => {
    for (const e of EXAMPLES) {
      for (const s of e.samples) expect(simulate(e.doc, s.input).accepted, `${e.id}: "${s.input}"`).toBe(s.accept);
    }
  });

  it("finds reachable states and builds the table", () => {
    const doc: Doc = { ...nfa, states: [...nfa.states, { id: "z", x: 0, y: 0, label: "z", accepting: false }] };
    expect(reachable(doc).has("z")).toBe(false);
    const table = transitionTable(ex("enfa"));
    expect(table.symbols).toEqual(["a", "b", EPSILON]);
    const row = table.rows.find((r) => r.state.id === "n0")!;
    expect(row.cells[2].targets.sort()).toEqual(["n1", "n2"]);
  });
});
