import { describe, expect, it } from "vitest";
import {
  AUTO_BEND,
  arcGeometry,
  bendFromPoint,
  circumcircle,
  docBounds,
  effectiveBend,
  freeLoopAngle,
  labelCenter,
  lineGeometry,
  loopAngleFromPoint,
  loopGeometry,
  startAngleFromPoint,
  startGeometry,
  transitionGeometry,
  transitionLabelBox,
} from "./geometry";
import { STATE_RADIUS as R, type Doc } from "./model";

const A = { x: 0, y: 0 };
const B = { x: 200, y: 0 };
const dist = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot(p.x - q.x, p.y - q.y);

describe("arcs between states", () => {
  it("is a straight line at bend 0 with ends on the circles", () => {
    const g = arcGeometry(A, B, 0);
    expect(g.kind).toBe("line");
    expect(dist(g.start, A)).toBeCloseTo(R);
    expect(dist(g.tip, B)).toBeCloseTo(R);
    expect(g.tipDir).toEqual({ x: 1, y: 0 });
    expect(g.label.dir.y).toBeLessThan(0); // label above a left-to-right edge
  });

  it("finds the circle through three points", () => {
    const c = circumcircle({ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 })!;
    expect(c.center.x).toBeCloseTo(0);
    expect(c.center.y).toBeCloseTo(0);
    expect(c.radius).toBeCloseTo(1);
    expect(circumcircle(A, B, { x: 100, y: 0 })).toBeNull();
  });

  it("passes through the midpoint handle with the tip exactly on the target edge", () => {
    for (const bend of [0.1, 0.25, -0.4, 0.8, -1.5]) {
      const g = arcGeometry(A, B, bend);
      expect(g.kind).toBe("arc");
      const { center, radius } = g.arc!;
      expect(g.handle.x).toBeCloseTo(100);
      expect(g.handle.y).toBeCloseTo(-bend * 200);
      expect(dist(g.handle, center)).toBeCloseTo(radius);
      expect(dist(g.tip, B)).toBeCloseTo(R, 5);
      expect(dist(g.start, A)).toBeCloseTo(R, 5);
      // tangent is perpendicular to the radius at the tip
      const radial = { x: g.tip.x - center.x, y: g.tip.y - center.y };
      expect(radial.x * g.tipDir.x + radial.y * g.tipDir.y).toBeCloseTo(0, 6);
      // label points away from the circle centre (outer side)
      expect((g.handle.x - center.x) * g.label.dir.x + (g.handle.y - center.y) * g.label.dir.y).toBeGreaterThan(0);
    }
  });

  it("arrow tangent points toward the target", () => {
    const g = arcGeometry(A, B, 0.3);
    const toB = { x: B.x - g.tip.x, y: B.y - g.tip.y };
    expect(toB.x * g.tipDir.x + toB.y * g.tipDir.y).toBeGreaterThan(0);
  });

  it("derives the bend from a dragged point and snaps to straight", () => {
    expect(bendFromPoint(A, B, { x: 100, y: -50 })).toBeCloseTo(0.25);
    expect(bendFromPoint(A, B, { x: 30, y: 40 })).toBeCloseTo(-0.2);
    expect(bendFromPoint(A, B, { x: 120, y: 4 })).toBe(0);
    const g = arcGeometry(A, B, bendFromPoint(A, B, { x: 100, y: -50 }));
    expect(g.handle.y).toBeCloseTo(-50);
  });

  it("matches lineGeometry for tiny bends", () => {
    expect(arcGeometry(A, B, 1e-9).d).toBe(lineGeometry(A, B).d);
  });
});

describe("opposite transitions", () => {
  const doc: Doc = {
    version: 1,
    name: "",
    states: [
      { id: "a", x: 0, y: 0, label: "", accepting: false },
      { id: "b", x: 200, y: 0, label: "", accepting: false },
    ],
    transitions: [
      { id: "ab", from: "a", to: "b", label: "x", bend: 0 },
      { id: "ba", from: "b", to: "a", label: "y", bend: 0 },
    ],
    startId: "a",
  };
  it("auto-bend apart so they never overlap", () => {
    expect(effectiveBend(doc, doc.transitions[0])).toBe(AUTO_BEND);
    const g1 = transitionGeometry(doc, doc.transitions[0])!;
    const g2 = transitionGeometry(doc, doc.transitions[1])!;
    expect(g1.handle.y).toBeLessThan(0);
    expect(g2.handle.y).toBeGreaterThan(0);
  });
  it("keep an explicit bend", () => {
    const d2 = { ...doc, transitions: [{ ...doc.transitions[0], bend: -0.3 }, doc.transitions[1]] };
    expect(effectiveBend(d2, d2.transitions[0])).toBe(-0.3);
  });
});

describe("self-loops and start arrow", () => {
  it("attaches the loop to the state circle at its angle", () => {
    const s = { x: 50, y: 50 };
    const g = loopGeometry(s, -Math.PI / 2);
    expect(dist(g.start, s)).toBeCloseTo(R, 5);
    expect(dist(g.tip, s)).toBeCloseTo(R, 5);
    expect(g.handle.x).toBeCloseTo(50);
    expect(g.handle.y).toBeCloseTo(50 - R * 2.25);
    expect(g.label.dir.y).toBeCloseTo(-1);
  });
  it("snaps loop angles to 0/90/180/270°", () => {
    expect(loopAngleFromPoint({ x: 0, y: 0 }, { x: 100, y: 5 })).toBe(0);
    expect(loopAngleFromPoint({ x: 0, y: 0 }, { x: 3, y: -80 })).toBeCloseTo((3 * Math.PI) / 2);
    expect(loopAngleFromPoint({ x: 0, y: 0 }, { x: 50, y: 50 })).toBeCloseTo(Math.PI / 4);
  });
  it("places the start arrow tip on the state edge", () => {
    const s = { x: 0, y: 0 };
    const g = startGeometry(s, Math.PI);
    expect(g.tip.x).toBeCloseTo(-R);
    expect(g.tipDir.x).toBeCloseTo(1);
    expect(startAngleFromPoint(s, { x: 10, y: 100 })).toBeCloseTo(Math.PI / 2);
  });
  it("chooses a free side for a new loop", () => {
    const doc: Doc = {
      version: 1,
      name: "",
      states: [
        { id: "a", x: 0, y: 0, label: "", accepting: false },
        { id: "b", x: 0, y: -200, label: "", accepting: false },
      ],
      transitions: [{ id: "t", from: "a", to: "b", label: "", bend: 0 }],
      startId: "a",
    };
    const angle = freeLoopAngle(doc, "a");
    expect(angle).toBeCloseTo(0); // up is taken by b, left by the start arrow
  });
});

describe("labels and bounds", () => {
  it("keeps labels off the line", () => {
    const c = labelCenter({ x: 0, y: 0 }, { x: 0, y: -1 }, 20, 10);
    expect(c.y + 5).toBeLessThan(0);
    const g = arcGeometry(A, B, 0);
    const box = transitionLabelBox(g, "a,b");
    expect(box.y + box.height).toBeLessThan(0);
  });
  it("covers states, loops, labels and the start arrow", () => {
    const doc: Doc = {
      version: 1,
      name: "",
      states: [{ id: "a", x: 0, y: 0, label: "q", accepting: false }],
      transitions: [{ id: "l", from: "a", to: "a", label: "x", bend: -Math.PI / 2 }],
      startId: "a",
    };
    const b = docBounds(doc)!;
    expect(b.minX).toBeLessThanOrEqual(-R - 44);
    expect(b.minY).toBeLessThan(-R * 2.25);
    expect(b.maxY).toBeCloseTo(R);
    expect(docBounds({ ...doc, states: [], transitions: [] })).toBeNull();
  });
});
