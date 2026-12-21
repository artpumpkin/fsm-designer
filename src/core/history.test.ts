import { describe, expect, it } from "vitest";
import { History, applyPatch, diff, isEmpty } from "./history";
import { emptyDoc } from "./model";
import { addState, addTransition, deleteItems, setLabel } from "./ops";

describe("history", () => {
  it("diffs and applies patches both ways", () => {
    const a = addState(addState(emptyDoc(), 0, 0, "x").doc, 50, 0, "y").doc;
    const b = deleteItems(setLabel(a, "y", "hello"), ["x"]);
    const p = diff(a, b);
    expect(applyPatch(a, p, true)).toEqual(b);
    expect(applyPatch(b, p, false)).toEqual(a);
    expect(isEmpty(diff(a, a))).toBe(true);
  });

  it("restores deleted items at their original position", () => {
    let a = emptyDoc();
    for (const id of ["p", "q", "r"]) a = addState(a, 0, 0, id).doc;
    const b = deleteItems(a, ["q"]);
    expect(applyPatch(b, diff(a, b), false).states.map((s) => s.id)).toEqual(["p", "q", "r"]);
  });

  it("undoes and redoes commands", () => {
    const h = new History();
    const d0 = emptyDoc();
    const d1 = addState(d0, 0, 0, "a").doc;
    const d2 = addTransition(d1, "a", "a", "t").doc;
    h.record(d0, d1, "Add state");
    h.record(d1, d2, "Add transition");
    let r = h.undo(d2)!;
    expect(r.doc).toEqual(d1);
    expect(r.entry.label).toBe("Add transition");
    r = h.undo(r.doc)!;
    expect(r.doc).toEqual(d0);
    expect(h.undo(r.doc)).toBeNull();
    r = h.redo(r.doc)!;
    expect(r.doc).toEqual(d1);
    h.record(r.doc, setLabel(r.doc, "a", "z"), "Rename");
    expect(h.canRedo).toBe(false);
  });

  it("coalesces edits with the same key into one step", () => {
    const h = new History();
    const d0 = addState(emptyDoc(), 0, 0, "a").doc;
    const d1 = setLabel(d0, "a", "h");
    const d2 = setLabel(d1, "a", "hi");
    h.record(d0, d1, "Label", "label:a", 1000);
    h.record(d1, d2, "Label", "label:a", 1500);
    expect(h.past.length).toBe(1);
    expect(h.undo(d2)!.doc).toEqual(d0);
    h.record(d0, d1, "Label", "label:a", 1000);
    h.record(d1, d2, "Label", "label:a", 9000);
    expect(h.past.length).toBe(2);
  });

  it("ignores no-op edits", () => {
    const h = new History();
    const d = emptyDoc();
    expect(h.record(d, { ...d }, "Nothing")).toBe(false);
    expect(h.canUndo).toBe(false);
  });
});
