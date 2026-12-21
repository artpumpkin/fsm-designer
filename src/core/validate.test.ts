import { describe, expect, it } from "vitest";
import { EXAMPLES } from "./examples";
import type { Doc } from "./model";
import { validate } from "./validate";

const base: Doc = {
  version: 1,
  name: "",
  states: [
    { id: "a", x: 0, y: 0, label: "q_0", accepting: false },
    { id: "b", x: 100, y: 0, label: "q_1", accepting: true },
    { id: "c", x: 200, y: 0, label: "q_2", accepting: false },
  ],
  transitions: [
    { id: "t1", from: "a", to: "b", label: "x", bend: 0 },
    { id: "t2", from: "a", to: "c", label: "x", bend: 0 },
  ],
  startId: "a",
};

const codes = (doc: Doc) => validate(doc).map((i) => i.code);

describe("validation", () => {
  it("is silent for an empty document and complete examples", () => {
    expect(validate({ ...base, states: [], transitions: [], startId: null })).toEqual([]);
    expect(validate(EXAMPLES.find((e) => e.id === "div3")!.doc)).toEqual([]);
  });
  it("flags a missing start state", () => {
    expect(codes({ ...base, startId: null })).toContain("no-start");
  });
  it("flags unreachable states with their id", () => {
    const doc = { ...base, transitions: [base.transitions[0]] };
    const issue = validate(doc).find((i) => i.code === "unreachable")!;
    expect(issue.ids).toEqual(["c"]);
    expect(issue.message).toBe("q2 is unreachable");
  });
  it("flags nondeterminism with the competing transitions", () => {
    const issue = validate(base).find((i) => i.code === "nondeterministic")!;
    expect(issue.ids.sort()).toEqual(["t1", "t2"]);
  });
  it("flags missing DFA transitions per state", () => {
    const doc = { ...base, transitions: [base.transitions[0], { id: "t3", from: "b", to: "c", label: "y", bend: 0 }] };
    const msgs = validate(doc).filter((i) => i.code === "incomplete").map((i) => i.message);
    expect(msgs).toContain("q0 has no move on y");
    expect(msgs).toContain("q2 has no move on x, y");
  });
  it("flags duplicate labels and no accepting state", () => {
    const doc = { ...base, states: base.states.map((s) => ({ ...s, label: "q", accepting: false })) };
    expect(codes(doc)).toEqual(expect.arrayContaining(["duplicate-label", "no-accepting"]));
  });
});
