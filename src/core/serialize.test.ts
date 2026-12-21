import { describe, expect, it } from "vitest";
import { EXAMPLES } from "./examples";
import { decodeShare, encodeShare, parseDoc, parseDocJSON, readShareHash, shareHash, toJSON } from "./serialize";

const doc = EXAMPLES[0].doc;

describe("serialization", () => {
  it("round-trips through share links", () => {
    for (const e of EXAMPLES) {
      const token = encodeShare(e.doc);
      expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
      const back = decodeShare(token);
      expect(back.ok && back.doc).toEqual(JSON.parse(toJSON(e.doc)));
    }
    expect(readShareHash(shareHash(doc))).toBe(encodeShare(doc));
    expect(readShareHash("#other")).toBeNull();
  });

  it("keeps share links short", () => {
    expect(encodeShare(doc).length).toBeLessThan(700);
  });

  it("rejects damaged links", () => {
    expect(decodeShare("not*valid").ok).toBe(false);
    expect(decodeShare("AAAA").ok).toBe(false);
    const t = encodeShare(doc);
    expect(decodeShare(t.slice(0, t.length / 2)).ok).toBe(false);
  });

  it("round-trips JSON files and fills defaults", () => {
    const r = parseDocJSON(toJSON(doc));
    expect(r.ok && r.doc).toEqual(JSON.parse(toJSON(doc)));
    const minimal = parseDoc({ version: 1, states: [{ id: "a", x: 1, y: 2 }], transitions: [{ id: "t", from: "a", to: "a" }] });
    expect(minimal.ok && minimal.doc).toEqual({
      version: 1,
      name: "Untitled",
      states: [{ id: "a", x: 1, y: 2, label: "", accepting: false }],
      transitions: [{ id: "t", from: "a", to: "a", label: "", bend: 0 }],
      startId: null,
    });
  });

  it("explains bad files", () => {
    expect(parseDocJSON("{oops")).toEqual({ ok: false, error: "This file is not valid JSON." });
    expect(parseDocJSON('{"hello":1}').ok).toBe(false);
    const missing = parseDoc({ version: 1, states: [], transitions: [{ id: "t", from: "a", to: "b" }], startId: null });
    expect(missing).toEqual({ ok: false, error: "transitions.0: Transition points to a missing state" });
    const dup = parseDoc({ version: 1, states: [{ id: "a", x: 0, y: 0 }, { id: "a", x: 0, y: 0 }], transitions: [] });
    expect(dup).toEqual({ ok: false, error: 'Duplicate id "a"' });
    const nan = parseDoc({ version: 1, states: [{ id: "a", x: "1", y: 0 }], transitions: [] });
    expect(nan).toEqual({ ok: false, error: "states.0.x: expected number" });
    const long = parseDoc({ version: 1, name: "x".repeat(121), states: [], transitions: [] });
    expect(long).toEqual({ ok: false, error: "name: is too long (max 120)" });
  });
});
