import { describe, expect, it } from "vitest";
import { emptyDoc } from "./model";
import { addState, addTransition, copyItems, deleteItems, nextStateLabel, pasteClip, setLabel, toggleAccepting } from "./ops";

describe("document operations", () => {
  it("adds states with q_n labels and makes the first one the start", () => {
    let { doc, id } = addState(emptyDoc(), 10, 20, "a");
    expect(doc.startId).toBe(id);
    expect(doc.states[0].label).toBe("q_0");
    doc = addState(doc, 100, 20, "b").doc;
    expect(doc.startId).toBe("a");
    expect(nextStateLabel(doc)).toBe("q_2");
  });
  it("never duplicates a transition between the same pair", () => {
    let doc = addState(addState(emptyDoc(), 0, 0, "a").doc, 100, 0, "b").doc;
    const first = addTransition(doc, "a", "b", "t1");
    doc = first.doc;
    const again = addTransition(doc, "a", "b", "t2");
    expect(again.existed).toBe(true);
    expect(again.id).toBe("t1");
    const loop = addTransition(doc, "a", "a", "l");
    expect(loop.doc.transitions.at(-1)!.bend).not.toBe(0);
  });
  it("deletes a state with its transitions and clears the start", () => {
    let doc = addState(addState(emptyDoc(), 0, 0, "a").doc, 100, 0, "b").doc;
    doc = addTransition(doc, "a", "b", "t").doc;
    doc = deleteItems(doc, ["a"]);
    expect(doc.states.map((s) => s.id)).toEqual(["b"]);
    expect(doc.transitions).toEqual([]);
    expect(doc.startId).toBeNull();
  });
  it("edits labels and accepting", () => {
    let doc = addState(emptyDoc(), 0, 0, "a").doc;
    doc = addTransition(doc, "a", "a", "t").doc;
    doc = setLabel(setLabel(doc, "a", "s"), "t", "x,y");
    doc = toggleAccepting(doc, "a");
    expect(doc.states[0]).toMatchObject({ label: "s", accepting: true });
    expect(doc.transitions[0].label).toBe("x,y");
  });
  it("copies and pastes with fresh ids and internal transitions only", () => {
    let doc = addState(addState(emptyDoc(), 0, 0, "a").doc, 100, 0, "b").doc;
    doc = addTransition(addTransition(doc, "a", "b", "t").doc, "a", "a", "l").doc;
    const clip = copyItems(doc, ["a"])!;
    expect(clip.transitions.map((t) => t.id)).toEqual(["l"]);
    let n = 0;
    const pasted = pasteClip(doc, clip, 20, 20, () => `n${n++}`);
    expect(pasted.ids).toEqual(["n0", "n1"]);
    const s = pasted.doc.states.at(-1)!;
    expect(s).toMatchObject({ x: 20, y: 20, label: "q_2" });
    expect(pasted.doc.transitions.at(-1)).toMatchObject({ from: "n0", to: "n0" });
    expect(copyItems(doc, ["t"])!.states.length).toBe(2);
  });
});
