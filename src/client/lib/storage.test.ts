import { beforeEach, describe, expect, it, vi } from "vitest";
import { emptyDoc } from "@core/model";
import { listDiagrams, saveDiagram } from "./storage";

class MemoryStorage {
  private data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, String(v));
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

describe("saveDiagram", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", new MemoryStorage());
    vi.useFakeTimers();
  });

  it("keeps the order when an unchanged diagram is saved again", () => {
    const a = emptyDoc("A");
    const b = emptyDoc("B");
    vi.setSystemTime(1000);
    saveDiagram("a", a);
    vi.setSystemTime(2000);
    saveDiagram("b", b);
    vi.setSystemTime(3000);
    saveDiagram("a", a); // switching away from A, no edits
    expect(listDiagrams().map((d) => [d.id, d.updatedAt])).toEqual([
      ["b", 2000],
      ["a", 1000],
    ]);
  });

  it("moves an edited or renamed diagram to the top", () => {
    vi.setSystemTime(1000);
    saveDiagram("a", emptyDoc("A"));
    vi.setSystemTime(2000);
    saveDiagram("b", emptyDoc("B"));
    vi.setSystemTime(3000);
    saveDiagram("a", emptyDoc("A renamed"));
    expect(listDiagrams().map((d) => [d.id, d.name, d.updatedAt])).toEqual([
      ["a", "A renamed", 3000],
      ["b", "B", 2000],
    ]);
  });
});
