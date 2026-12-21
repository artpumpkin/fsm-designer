import { measureLabel } from "./labels";
import { DEFAULT_START_ANGLE, STATE_RADIUS, isSelfLoop, type Doc, type State, type Transition } from "./model";

export type Vec = { x: number; y: number };

export const ARROW_LEN = 10;
export const ARROW_HALF = 4.5;
/** Bend applied to a straight edge when the opposite edge also exists, so the two never overlap. */
export const AUTO_BEND = 0.16;
export const LOOP_DISTANCE = 1.5;
export const LOOP_RADIUS = 0.75;
export const START_LENGTH = 44;
export const BEND_SNAP_PX = 6;
const LABEL_GAP = 6;
const TAU = Math.PI * 2;

const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
const mul = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k });
const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y;
const len = (a: Vec) => Math.hypot(a.x, a.y);
const polar = (angle: number, r = 1): Vec => ({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
const norm = (a: number) => ((a % TAU) + TAU) % TAU;
const f = (n: number) => +n.toFixed(2);

export function unit(a: Vec): Vec {
  const l = len(a);
  return l < 1e-9 ? { x: 1, y: 0 } : { x: a.x / l, y: a.y / l };
}

/** Left-hand normal of the direction a→b on screen (y down). */
export function leftNormal(a: Vec, b: Vec): Vec {
  const u = unit(sub(b, a));
  return { x: u.y, y: -u.x };
}

export function circumcircle(a: Vec, b: Vec, c: Vec): { center: Vec; radius: number } | null {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-9) return null;
  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  const center = {
    x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
    y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
  };
  return { center, radius: len(sub(a, center)) };
}

type ArcData = { center: Vec; radius: number; start: number; end: number; dir: 1 | -1 };

export type EdgeGeometry = {
  kind: "line" | "arc" | "loop" | "start";
  /** Visible stroke, ending at the base of the arrowhead. */
  d: string;
  start: Vec;
  /** Arrowhead tip: exactly on the target circle's edge. */
  tip: Vec;
  /** Unit direction of travel at the tip (tangent of the arc). */
  tipDir: Vec;
  /** Draggable point: arc midpoint, loop apex or start arrow tail. */
  handle: Vec;
  label: { anchor: Vec; dir: Vec };
  arc?: ArcData;
};

function arcPath(arc: ArcData, endAngle: number): string {
  const p0 = add(arc.center, polar(arc.start, arc.radius));
  const p1 = add(arc.center, polar(endAngle, arc.radius));
  const span = arc.dir > 0 ? norm(endAngle - arc.start) : norm(arc.start - endAngle);
  return `M${f(p0.x)} ${f(p0.y)}A${f(arc.radius)} ${f(arc.radius)} 0 ${span > Math.PI ? 1 : 0} ${arc.dir > 0 ? 1 : 0} ${f(p1.x)} ${f(p1.y)}`;
}

function arcTangent(angle: number, dir: 1 | -1): Vec {
  return { x: -Math.sin(angle) * dir, y: Math.cos(angle) * dir };
}

export function lineGeometry(a: Vec, b: Vec, r = STATE_RADIUS): EdgeGeometry {
  const u = unit(sub(b, a));
  const start = add(a, mul(u, r));
  const tip = sub(b, mul(u, r));
  const end = sub(tip, mul(u, ARROW_LEN * 0.7));
  const mid = mul(add(a, b), 0.5);
  return {
    kind: "line",
    d: `M${f(start.x)} ${f(start.y)}L${f(end.x)} ${f(end.y)}`,
    start,
    tip,
    tipDir: u,
    handle: mid,
    label: { anchor: mid, dir: leftNormal(a, b) },
  };
}

export function arcGeometry(a: Vec, b: Vec, bend: number, r = STATE_RADIUS): EdgeGeometry {
  const chord = len(sub(b, a));
  if (Math.abs(bend) < 1e-6 || chord < 1e-6) return lineGeometry(a, b, r);
  const mid = mul(add(a, b), 0.5);
  const p = add(mid, mul(leftNormal(a, b), bend * chord));
  const circle = circumcircle(a, b, p);
  if (!circle) return lineGeometry(a, b, r);
  const { center, radius } = circle;
  const ta = Math.atan2(a.y - center.y, a.x - center.x);
  const tb = Math.atan2(b.y - center.y, b.x - center.x);
  const tp = Math.atan2(p.y - center.y, p.x - center.x);
  const dir: 1 | -1 = norm(tp - ta) < norm(tb - ta) ? 1 : -1;
  const delta = 2 * Math.asin(Math.min(1, r / (2 * radius)));
  const start = ta + dir * delta;
  const tipAngle = tb - dir * delta;
  const endAngle = tipAngle - dir * ((ARROW_LEN * 0.7) / radius);
  const arc: ArcData = { center, radius, start, end: tipAngle, dir };
  return {
    kind: "arc",
    d: arcPath(arc, endAngle),
    start: add(center, polar(start, radius)),
    tip: add(center, polar(tipAngle, radius)),
    tipDir: arcTangent(tipAngle, dir),
    handle: p,
    label: { anchor: p, dir: unit(sub(p, center)) },
    arc,
  };
}

export function loopGeometry(s: Vec, angle: number, r = STATE_RADIUS): EdgeGeometry {
  const center = add(s, polar(angle, r * LOOP_DISTANCE));
  const radius = r * LOOP_RADIUS;
  const d = r * LOOP_DISTANCE;
  const alpha = Math.acos((d * d + radius * radius - r * r) / (2 * d * radius));
  const back = angle + Math.PI;
  const start = back + alpha;
  const tipAngle = back - alpha + TAU;
  const endAngle = tipAngle - (ARROW_LEN * 0.7) / radius;
  const arc: ArcData = { center, radius, start, end: tipAngle, dir: 1 };
  const apex = add(center, polar(angle, radius));
  return {
    kind: "loop",
    d: arcPath(arc, endAngle),
    start: add(center, polar(start, radius)),
    tip: add(center, polar(tipAngle, radius)),
    tipDir: arcTangent(tipAngle, 1),
    handle: apex,
    label: { anchor: apex, dir: polar(angle) },
    arc,
  };
}

export function startGeometry(s: Vec, angle: number, r = STATE_RADIUS): EdgeGeometry {
  const out = polar(angle);
  const tail = add(s, mul(out, r + START_LENGTH));
  const tip = add(s, mul(out, r));
  const end = add(tip, mul(out, ARROW_LEN * 0.7));
  return {
    kind: "start",
    d: `M${f(tail.x)} ${f(tail.y)}L${f(end.x)} ${f(end.y)}`,
    start: tail,
    tip,
    tipDir: mul(out, -1),
    handle: tail,
    label: { anchor: tail, dir: out },
  };
}

export function arrowPoints(tip: Vec, dir: Vec): string {
  const base = sub(tip, mul(dir, ARROW_LEN));
  const n = { x: -dir.y * ARROW_HALF, y: dir.x * ARROW_HALF };
  return [tip, add(base, n), sub(base, n)].map((p) => `${f(p.x)},${f(p.y)}`).join(" ");
}

/** Bend actually drawn: straight edges with an opposite twin are bent apart. */
export function effectiveBend(doc: Doc, t: Transition): number {
  if (isSelfLoop(t) || t.bend !== 0) return t.bend;
  const twin = doc.transitions.some((o) => o.id !== t.id && o.from === t.to && o.to === t.from);
  return twin ? AUTO_BEND : 0;
}

export function transitionGeometry(doc: Doc, t: Transition, states?: Map<string, State>): EdgeGeometry | null {
  const lookup = (id: string) => states?.get(id) ?? doc.states.find((s) => s.id === id);
  const a = lookup(t.from);
  const b = lookup(t.to);
  if (!a || !b) return null;
  if (isSelfLoop(t)) return loopGeometry(a, t.bend);
  return arcGeometry(a, b, effectiveBend(doc, t));
}

export function startArrowGeometry(doc: Doc): EdgeGeometry | null {
  const s = doc.startId ? doc.states.find((st) => st.id === doc.startId) : undefined;
  return s ? startGeometry(s, doc.startAngle ?? DEFAULT_START_ANGLE) : null;
}

/** New bend from dragging the midpoint handle to q; snaps to straight within snapPx of the chord. */
export function bendFromPoint(a: Vec, b: Vec, q: Vec, snapPx = BEND_SNAP_PX): number {
  const chord = len(sub(b, a));
  if (chord < 1e-6) return 0;
  const perp = dot(sub(q, mul(add(a, b), 0.5)), leftNormal(a, b));
  return Math.abs(perp) < snapPx ? 0 : perp / chord;
}

export function snapAngle(angle: number, step: number, tolerance: number): number {
  const snapped = Math.round(angle / step) * step;
  return Math.abs(angle - snapped) < tolerance ? norm(snapped) : norm(angle);
}

/** Self-loop angle from dragging its apex to q; snaps to 0/90/180/270°. */
export function loopAngleFromPoint(s: Vec, q: Vec): number {
  return snapAngle(Math.atan2(q.y - s.y, q.x - s.x), Math.PI / 2, 0.14);
}

/** Start arrow direction from dragging its tail to q; snaps to 45° steps. */
export function startAngleFromPoint(s: Vec, q: Vec): number {
  return snapAngle(Math.atan2(q.y - s.y, q.x - s.x), Math.PI / 4, 0.12);
}

/** Picks the free side of a state for a new self-loop (the cardinal direction farthest from its edges). */
export function freeLoopAngle(doc: Doc, stateId: string): number {
  const s = doc.states.find((st) => st.id === stateId);
  if (!s) return -Math.PI / 2;
  const used: number[] = [];
  for (const t of doc.transitions) {
    if (t.from === stateId && t.to === stateId) used.push(t.bend);
    else if (t.from === stateId || t.to === stateId) {
      const o = doc.states.find((st) => st.id === (t.from === stateId ? t.to : t.from));
      if (o) used.push(Math.atan2(o.y - s.y, o.x - s.x));
    }
  }
  if (doc.startId === stateId) used.push(doc.startAngle ?? DEFAULT_START_ANGLE);
  const candidates = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
  let best = candidates[0];
  let bestGap = -1;
  for (const c of candidates) {
    const gap = used.length ? Math.min(...used.map((u) => Math.abs(Math.atan2(Math.sin(u - c), Math.cos(u - c))))) : Math.PI;
    if (gap > bestGap + 1e-9) {
      bestGap = gap;
      best = c;
    }
  }
  return norm(best);
}

export const LABEL_FONT = 14;
export const STATE_FONT = 15;

/** Centre of a label box of size w×h placed on the outer side of an edge, never touching the line. */
export function labelCenter(anchor: Vec, dir: Vec, w: number, h: number, offset = 0): Vec {
  const g = LABEL_GAP + offset;
  return { x: anchor.x + dir.x * (g + w / 2), y: anchor.y + dir.y * (g + h / 2) };
}

export function transitionLabelBox(geom: EdgeGeometry, label: string, offset = 0) {
  const { width, height } = measureLabel(label, LABEL_FONT);
  const c = labelCenter(geom.label.anchor, geom.label.dir, width, height, offset);
  return { x: c.x - width / 2, y: c.y - height / 2, width, height, cx: c.x, cy: c.y };
}

/** Font size that fits a state label inside the circle (shrinks to 10px, then overflows). */
export function stateFontSize(label: string, r = STATE_RADIUS): number {
  const max = 2 * r - 10;
  const w = measureLabel(label, STATE_FONT).width;
  return w <= max ? STATE_FONT : Math.max(10, (STATE_FONT * max) / w);
}

function samplePoints(g: EdgeGeometry): Vec[] {
  const pts = [g.start, g.tip, g.handle];
  if (g.arc) {
    const { center, radius, start, end, dir } = g.arc;
    const span = dir > 0 ? norm(end - start) : norm(start - end);
    for (let i = 1; i < 24; i++) pts.push(add(center, polar(start + (dir * span * i) / 24, radius)));
  }
  return pts;
}

export type Bounds = { minX: number; minY: number; maxX: number; maxY: number };

/** Bounding box of everything drawn: states, edges, arrowheads, labels and the start arrow. */
export function docBounds(doc: Doc): Bounds | null {
  if (!doc.states.length) return null;
  const b: Bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const grow = (x: number, y: number) => {
    b.minX = Math.min(b.minX, x);
    b.minY = Math.min(b.minY, y);
    b.maxX = Math.max(b.maxX, x);
    b.maxY = Math.max(b.maxY, y);
  };
  for (const s of doc.states) {
    grow(s.x - STATE_RADIUS, s.y - STATE_RADIUS);
    grow(s.x + STATE_RADIUS, s.y + STATE_RADIUS);
    const w = measureLabel(s.label, stateFontSize(s.label)).width / 2;
    grow(s.x - w, s.y);
    grow(s.x + w, s.y);
  }
  for (const t of doc.transitions) {
    const g = transitionGeometry(doc, t);
    if (!g) continue;
    for (const p of samplePoints(g)) grow(p.x, p.y);
    if (t.label.trim()) {
      const box = transitionLabelBox(g, t.label, t.labelOffset);
      grow(box.x, box.y);
      grow(box.x + box.width, box.y + box.height);
    }
  }
  const sg = startArrowGeometry(doc);
  if (sg) grow(sg.start.x, sg.start.y);
  return b;
}
