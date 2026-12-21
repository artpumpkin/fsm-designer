import { ContextMenu } from "radix-ui";
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import {
  LABEL_FONT,
  arrowPoints,
  bendFromPoint,
  loopAngleFromPoint,
  startAngleFromPoint,
  startArrowGeometry,
  stateFontSize,
  transitionGeometry,
  transitionLabelBox,
  arcGeometry,
  loopGeometry,
  freeLoopAngle,
  type EdgeGeometry,
  type Vec,
} from "@core/geometry";
import { renderTokens } from "@core/labels";
import { ACCEPT_INSET, GRID_SIZE, STATE_RADIUS as R, type Doc, type State } from "@core/model";
import * as ops from "@core/ops";
import { cn } from "@/lib/cn";
import {
  commit,
  commitFrom,
  copySelection,
  deleteSelection,
  duplicate,
  finishEditing,
  getState,
  paste,
  screenToWorld,
  select,
  setPrefs,
  setState,
  setStartState,
  setViewport,
  startEditing,
  toggleAccepting,
  transient,
  useEditor,
  zoomAt,
  zoomToFit,
} from "@/lib/editor";
import { LabelEditor } from "./LabelEditor";

type Gesture =
  | { kind: "pan"; sx: number; sy: number; vx: number; vy: number }
  | { kind: "box"; start: Vec; additive: boolean; base: string[] }
  | { kind: "pending"; id: string; shift: boolean; sx: number; sy: number; wasSelected: boolean }
  | { kind: "move"; base: Doc; origin: Vec; starts: Map<string, Vec>; anchor: string }
  | { kind: "link"; from: string }
  | { kind: "bend"; base: Doc; id: string }
  | { kind: "start"; base: Doc }
  | { kind: "pinch"; d0: number; c0: Vec; v0: { x: number; y: number; zoom: number } };

type Overlay = {
  box?: { a: Vec; b: Vec };
  guides?: { x?: number; y?: number; from: Vec; to: Vec }[];
  link?: { from: string; to: Vec; target: string | null };
};

const DBL_MS = 320;

function tokensToTspans(label: string): ReactNode {
  return renderTokens(label).map((t, i) =>
    t.sub ? (
      <tspan key={i}>
        <tspan fontSize="72%" dy="0.32em">
          {t.text}
        </tspan>
        <tspan dy="-0.32em">{"​"}</tspan>
      </tspan>
    ) : (
      <tspan key={i}>{t.text}</tspan>
    ),
  );
}

function stateAt(doc: Doc, p: Vec, slack = 0): State | undefined {
  for (let i = doc.states.length - 1; i >= 0; i--) {
    const s = doc.states[i];
    if (Math.hypot(s.x - p.x, s.y - p.y) <= R + slack) return s;
  }
  return undefined;
}

export function Canvas() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const doc = useEditor((s) => s.doc);
  const selection = useEditor((s) => s.selection);
  const viewport = useEditor((s) => s.viewport);
  const tool = useEditor((s) => s.tool);
  const editing = useEditor((s) => s.editing);
  const sim = useEditor((s) => s.sim);
  const prefs = useEditor((s) => s.prefs);
  const tableHover = useEditor((s) => s.tableHover);
  const spacePan = useEditor((s) => s.spacePan);
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, Vec>());
  const lastDown = useRef<{ t: number; x: number; y: number; id: string | null }>({ t: 0, x: 0, y: 0, id: null });
  const [overlay, setOverlay] = useState<Overlay>({});
  const [grabbing, setGrabbing] = useState(false);
  const [ctxTarget, setCtxTarget] = useState<{ kind: "state" | "transition" | "background"; id?: string; at: Vec }>({ kind: "background", at: { x: 0, y: 0 } });

  const statesById = useMemo(() => new Map(doc.states.map((s) => [s.id, s])), [doc.states]);
  const selected = useMemo(() => new Set(selection), [selection]);

  // Resize tracking
  useEffect(() => {
    const el = wrapRef.current!;
    let measured = false;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setState({ canvasSize: { w: r.width, h: r.height } });
      // The document is loaded before the canvas has a size: fit once it does.
      if (!measured && r.width > 0) {
        measured = true;
        zoomToFit(false);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Wheel: pinch / ctrl+wheel / mouse wheel zoom around the cursor, trackpad scroll pans.
  useEffect(() => {
    const el = svgRef.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const sx = e.clientX - r.left;
      const sy = e.clientY - r.top;
      const mouseWheel = e.deltaMode === 1 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 40 && Number.isInteger(e.deltaY));
      if (e.ctrlKey || e.metaKey) zoomAt(sx, sy, Math.exp(-e.deltaY * 0.01));
      else if (mouseWheel) zoomAt(sx, sy, Math.exp(-(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY) * 0.0022));
      else {
        const v = getState().viewport;
        setViewport({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY });
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const capture = (id: number) => {
    try {
      svgRef.current!.setPointerCapture(id);
    } catch {
      /* pointer already released */
    }
  };

  const local = (e: { clientX: number; clientY: number }) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const snapPoint = (p: Vec): Vec => (getState().prefs.snap ? { x: Math.round(p.x / GRID_SIZE) * GRID_SIZE, y: Math.round(p.y / GRID_SIZE) * GRID_SIZE } : p);

  function cancelGesture() {
    const g = gesture.current;
    if (g && (g.kind === "move" || g.kind === "bend" || g.kind === "start")) transient(g.base);
    gesture.current = null;
    setOverlay({});
    setGrabbing(false);
  }

  function onPointerDown(e: RPointerEvent<SVGSVGElement>) {
    const sp = local(e);
    pointers.current.set(e.pointerId, sp);
    if (e.pointerType === "touch" && pointers.current.size === 2) {
      cancelGesture();
      const [a, b] = [...pointers.current.values()];
      gesture.current = { kind: "pinch", d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, c0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, v0: getState().viewport };
      return;
    }
    if (pointers.current.size > 1) return;
    svgRef.current!.focus({ preventScroll: true });
    const st = getState();
    if (e.button === 1 || st.tool === "pan" || st.spacePan) {
      e.preventDefault();
      capture(e.pointerId);
      gesture.current = { kind: "pan", sx: sp.x, sy: sp.y, vx: st.viewport.x, vy: st.viewport.y };
      setGrabbing(true);
      return;
    }
    if (e.button !== 0) return;

    const el = (e.target as Element).closest("[data-kind]") as SVGElement | null;
    const kind = el?.dataset.kind ?? "background";
    const id = el?.dataset.id ?? null;
    const wp = screenToWorld(sp.x, sp.y);
    const now = performance.now();
    const ld = lastDown.current;
    const dbl = now - ld.t < DBL_MS && Math.hypot(ld.x - sp.x, ld.y - sp.y) < 8 && ld.id === id;
    lastDown.current = { t: dbl ? 0 : now, x: sp.x, y: sp.y, id };
    if (st.editing && st.editing.id !== id) finishEditing(true);

    if (dbl) {
      if (kind === "background") {
        const p = snapPoint(wp);
        const r = ops.addState(getState().doc, p.x, p.y);
        commit(r.doc, "Add state", { selection: [r.id] });
      } else if (kind === "state" && id) toggleAccepting(id);
      else if (kind === "transition" && id) startEditing(id);
      return;
    }

    capture(e.pointerId);
    if (kind === "background") {
      if (st.tool === "state") {
        const p = snapPoint(wp);
        const r = ops.addState(st.doc, p.x, p.y);
        commit(r.doc, "Add state", { selection: [r.id] });
        return;
      }
      gesture.current = { kind: "box", start: wp, additive: e.shiftKey, base: e.shiftKey ? st.selection : [] };
      if (!e.shiftKey) select([]);
      return;
    }
    if (!id) return;
    if (kind === "state") {
      if (st.tool === "transition") {
        gesture.current = { kind: "link", from: id };
        setOverlay({ link: { from: id, to: wp, target: id } });
        return;
      }
      const wasSelected = st.selection.includes(id);
      if (!e.shiftKey && !wasSelected) select([id]);
      gesture.current = { kind: "pending", id, shift: e.shiftKey, sx: sp.x, sy: sp.y, wasSelected };
      return;
    }
    if (kind === "transition" || kind === "handle") {
      if (e.shiftKey) select(st.selection.includes(id) ? st.selection.filter((x) => x !== id) : [...st.selection, id]);
      else if (!st.selection.includes(id) || st.selection.length > 1) select([id]);
      gesture.current = { kind: "bend", base: st.doc, id };
      return;
    }
    if (kind === "start") gesture.current = { kind: "start", base: st.doc };
  }

  function onPointerMove(e: RPointerEvent<SVGSVGElement>) {
    const sp = local(e);
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, sp);
    const g = gesture.current;
    if (!g) {
      const el = (e.target as Element).closest("[data-kind]") as SVGElement | null;
      const id = el && (el.dataset.kind === "state" || el.dataset.kind === "transition") ? el.dataset.id! : null;
      if (getState().hover !== id) setState({ hover: id });
      return;
    }
    const st = getState();
    const wp = screenToWorld(sp.x, sp.y);
    switch (g.kind) {
      case "pinch": {
        if (pointers.current.size < 2) return;
        const [a, b] = [...pointers.current.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const zoom = Math.min(4, Math.max(0.1, g.v0.zoom * (d / g.d0)));
        const w = { x: (g.c0.x - g.v0.x) / g.v0.zoom, y: (g.c0.y - g.v0.y) / g.v0.zoom };
        setViewport({ zoom, x: c.x - w.x * zoom, y: c.y - w.y * zoom });
        return;
      }
      case "pan":
        setViewport({ ...st.viewport, x: g.vx + sp.x - g.sx, y: g.vy + sp.y - g.sy });
        return;
      case "box": {
        const a = g.start;
        const minX = Math.min(a.x, wp.x), maxX = Math.max(a.x, wp.x), minY = Math.min(a.y, wp.y), maxY = Math.max(a.y, wp.y);
        const inside = new Set(st.doc.states.filter((s) => s.x >= minX && s.x <= maxX && s.y >= minY && s.y <= maxY).map((s) => s.id));
        const ids = [...inside, ...st.doc.transitions.filter((t) => inside.has(t.from) && inside.has(t.to)).map((t) => t.id)];
        select(g.additive ? [...new Set([...g.base, ...ids])] : ids);
        setOverlay({ box: { a, b: wp } });
        return;
      }
      case "pending": {
        if (Math.hypot(sp.x - g.sx, sp.y - g.sy) < 4) return;
        if (g.shift) {
          gesture.current = { kind: "link", from: g.id };
          setOverlay({ link: { from: g.id, to: wp, target: null } });
          return;
        }
        const sel = st.selection.includes(g.id) ? st.selection : [g.id];
        if (sel !== st.selection) select(sel);
        const starts = new Map(st.doc.states.filter((s) => sel.includes(s.id)).map((s) => [s.id, { x: s.x, y: s.y }]));
        gesture.current = { kind: "move", base: st.doc, origin: wp, starts, anchor: g.id };
        return onPointerMove(e);
      }
      case "move": {
        const a0 = g.starts.get(g.anchor)!;
        let ax = a0.x + wp.x - g.origin.x;
        let ay = a0.y + wp.y - g.origin.y;
        const guides: NonNullable<Overlay["guides"]> = [];
        const tol = 6 / st.viewport.zoom;
        let snappedX = false, snappedY = false;
        if (st.prefs.guides) {
          let bestX: State | undefined, bestY: State | undefined;
          for (const s of g.base.states) {
            if (g.starts.has(s.id)) continue;
            if (Math.abs(s.x - ax) < tol && (!bestX || Math.abs(s.x - ax) < Math.abs(bestX.x - ax))) bestX = s;
            if (Math.abs(s.y - ay) < tol && (!bestY || Math.abs(s.y - ay) < Math.abs(bestY.y - ay))) bestY = s;
          }
          if (bestX) {
            ax = bestX.x;
            snappedX = true;
            guides.push({ x: ax, from: { x: ax, y: bestX.y }, to: { x: ax, y: ay } });
          }
          if (bestY) {
            ay = bestY.y;
            snappedY = true;
            guides.push({ y: ay, from: { x: bestY.x, y: ay }, to: { x: ax, y: ay } });
          }
        }
        if (st.prefs.snap) {
          if (!snappedX) ax = Math.round(ax / GRID_SIZE) * GRID_SIZE;
          if (!snappedY) ay = Math.round(ay / GRID_SIZE) * GRID_SIZE;
        }
        const dx = ax - a0.x, dy = ay - a0.y;
        const pos = new Map([...g.starts].map(([id, p]) => [id, { x: p.x + dx, y: p.y + dy }]));
        transient(ops.moveStates(g.base, pos));
        setOverlay(guides.length ? { guides } : {});
        return;
      }
      case "link": {
        const target = stateAt(st.doc, wp, 4);
        setOverlay({ link: { from: g.from, to: wp, target: target?.id ?? null } });
        return;
      }
      case "bend": {
        const t = g.base.transitions.find((x) => x.id === g.id);
        if (!t) return;
        const a = statesById.get(t.from), b = statesById.get(t.to);
        if (!a || !b) return;
        const bend = t.from === t.to ? loopAngleFromPoint(a, wp) : bendFromPoint(a, b, wp, 6 / st.viewport.zoom);
        transient(ops.updateTransition(g.base, g.id, { bend }));
        return;
      }
      case "start": {
        const s = g.base.startId ? statesById.get(g.base.startId) : undefined;
        if (s) transient({ ...g.base, startAngle: startAngleFromPoint(s, wp) });
        return;
      }
    }
  }

  function onPointerUp(e: RPointerEvent<SVGSVGElement>) {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (!g) return;
    if (g.kind === "pinch") {
      if (pointers.current.size < 2) gesture.current = null;
      return;
    }
    gesture.current = null;
    setGrabbing(false);
    const st = getState();
    switch (g.kind) {
      case "pending":
        if (g.shift) select(g.wasSelected ? st.selection.filter((x) => x !== g.id) : [...st.selection, g.id]);
        else if (st.selection.length > 1 && g.wasSelected) select([g.id]);
        break;
      case "move":
        commitFrom(g.base, g.starts.size > 1 ? "Move states" : "Move state");
        break;
      case "bend":
        commitFrom(g.base, "Bend transition");
        break;
      case "start":
        commitFrom(g.base, "Move start arrow");
        break;
      case "link": {
        const target = overlay.link?.target ?? stateAt(st.doc, screenToWorld(local(e).x, local(e).y), 4)?.id;
        if (target) {
          const r = ops.addTransition(st.doc, g.from, target);
          commit(r.doc, "Add transition", { selection: [r.id] });
        }
        break;
      }
    }
    setOverlay({});
  }

  function onPointerCancel(e: RPointerEvent<SVGSVGElement>) {
    pointers.current.delete(e.pointerId);
    cancelGesture();
  }

  function onContextMenu(e: React.MouseEvent) {
    cancelGesture();
    const el = (e.target as Element).closest("[data-kind]") as SVGElement | null;
    const kind = el?.dataset.kind;
    const id = el?.dataset.id;
    const at = screenToWorld(local(e).x, local(e).y);
    if ((kind === "state" || kind === "transition" || kind === "handle") && id) {
      if (!getState().selection.includes(id)) select([id]);
      setCtxTarget({ kind: kind === "state" ? "state" : "transition", id, at });
    } else setCtxTarget({ kind: "background", at });
  }

  // ---------- render ----------
  const step = sim.result?.steps[sim.index];
  const active = new Set(step?.active ?? []);
  const taken = new Set(step?.taken ?? []);
  const finalStep = !!sim.result && sim.index === sim.result.steps.length - 1;
  const verdict = finalStep ? (sim.result!.accepted ? "accept" : "reject") : null;

  const { x: vx, y: vy, zoom } = viewport;
  const gridStep = GRID_SIZE * zoom >= 8 ? GRID_SIZE : GRID_SIZE * 5;
  const gs = gridStep * zoom;

  const edges = doc.transitions.map((t) => {
    const geom = transitionGeometry(doc, t, statesById);
    return geom ? { t, geom } : null;
  });
  const start = startArrowGeometry(doc);
  const startSelected = !!doc.startId && selected.has(doc.startId);

  let linkPreview: EdgeGeometry | null = null;
  if (overlay.link) {
    const from = statesById.get(overlay.link.from);
    const target = overlay.link.target ? statesById.get(overlay.link.target) : undefined;
    if (from) {
      if (target && target.id === from.id) linkPreview = loopGeometry(from, freeLoopAngle(doc, from.id));
      else if (target) linkPreview = arcGeometry(from, target, 0);
      else {
        const to = overlay.link.to;
        const l = Math.hypot(to.x - from.x, to.y - from.y) || 1;
        const u = { x: (to.x - from.x) / l, y: (to.y - from.y) / l };
        const s0 = { x: from.x + u.x * R, y: from.y + u.y * R };
        const e0 = { x: to.x - u.x * 7, y: to.y - u.y * 7 };
        linkPreview = { kind: "line", d: `M${s0.x} ${s0.y}L${e0.x} ${e0.y}`, start: s0, tip: to, tipDir: u, handle: to, label: { anchor: to, dir: u } };
      }
    }
  }

  const cursor = grabbing ? "grabbing" : tool === "pan" || spacePan ? "grab" : tool === "state" || tool === "transition" ? "crosshair" : "default";

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>
        <div ref={wrapRef} className="absolute inset-0 overflow-hidden bg-canvas" onContextMenuCapture={onContextMenu}>
          <svg
            ref={svgRef}
            className="fsm-canvas absolute inset-0 size-full outline-none"
            style={{ cursor }}
            tabIndex={0}
            role="application"
            aria-label="State machine canvas"
            aria-describedby="canvas-help"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
            onPointerLeave={() => !gesture.current && getState().hover && setState({ hover: null })}
          >
            <defs>
              <pattern id="dot-grid" width={gs} height={gs} patternUnits="userSpaceOnUse" patternTransform={`translate(${vx} ${vy})`}>
                <circle cx={0.5} cy={0.5} r={Math.max(0.7, Math.min(1.2, zoom))} fill="var(--grid)" />
              </pattern>
            </defs>
            {prefs.grid && <rect width="100%" height="100%" fill="url(#dot-grid)" />}
            <g transform={`translate(${vx} ${vy}) scale(${zoom})`}>
              {/* transitions */}
              {edges.map((e) => {
                if (!e) return null;
                const { t, geom } = e;
                const isSel = selected.has(t.id);
                const isTaken = taken.has(t.id);
                const color = isSel || isTaken ? "var(--accent)" : "var(--ink)";
                const editingThis = editing?.id === t.id;
                const box = t.label.trim() ? transitionLabelBox(geom, t.label, t.labelOffset) : null;
                return (
                  <g key={t.id} data-kind="transition" data-id={t.id}>
                    <path d={geom.d} className="fsm-edge-hit" />
                    {box && <rect x={box.x - 4} y={box.y - 2} width={box.width + 8} height={box.height + 4} fill="transparent" />}
                    <path
                      d={geom.d}
                      fill="none"
                      stroke={color}
                      strokeWidth={isTaken ? 2.5 : isSel ? 2 : 1.5}
                      strokeLinecap="round"
                      className={cn(isTaken && sim.playing && "fsm-taken")}
                    />
                    <polygon points={arrowPoints(geom.tip, geom.tipDir)} fill={color} />
                    {box && !editingThis && (
                      <text x={box.cx} y={box.cy} fontSize={LABEL_FONT} textAnchor="middle" dominantBaseline="central" fill={color} fontWeight={isTaken ? 700 : 500}>
                        {tokensToTspans(t.label)}
                      </text>
                    )}
                  </g>
                );
              })}

              {start && (
                <g data-kind="start" data-id="start" style={{ cursor: "grab" }}>
                  <path d={start.d} className="fsm-edge-hit" />
                  <path d={start.d} fill="none" stroke={startSelected ? "var(--accent)" : "var(--ink)"} strokeWidth={1.5} strokeLinecap="round" />
                  <polygon points={arrowPoints(start.tip, start.tipDir)} fill={startSelected ? "var(--accent)" : "var(--ink)"} />
                </g>
              )}

              {/* states */}
              {doc.states.map((s) => {
                const isSel = selected.has(s.id);
                const isActive = active.has(s.id);
                const fs = stateFontSize(s.label);
                const rejectedHere = verdict === "reject" && isActive;
                const acceptedHere = verdict === "accept" && isActive && s.accepting;
                return (
                  <g key={s.id} data-kind="state" data-id={s.id} style={{ cursor: tool === "select" ? "move" : undefined }}>
                    {(isSel || tableHover === s.id) && (
                      <circle cx={s.x} cy={s.y} r={R + 5} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={1} strokeDasharray={isSel ? undefined : "3 3"} opacity={isSel ? 1 : 0.8} />
                    )}
                    {isActive && sim.playing && <circle cx={s.x} cy={s.y} r={R} fill="none" stroke="var(--accent)" strokeWidth={2} className="fsm-pulse" />}
                    <circle
                      cx={s.x}
                      cy={s.y}
                      r={R}
                      fill={isActive ? "color-mix(in oklab, var(--accent) 16%, var(--state-fill))" : "var(--state-fill)"}
                      stroke={isActive || isSel ? "var(--accent)" : "var(--ink)"}
                      strokeWidth={isActive ? 2.5 : 1.5}
                      strokeDasharray={rejectedHere ? "5 4" : undefined}
                    />
                    {s.accepting && <circle cx={s.x} cy={s.y} r={R - ACCEPT_INSET} fill="none" stroke={isActive || isSel ? "var(--accent)" : "var(--ink)"} strokeWidth={isActive ? 2 : 1.5} />}
                    {s.label && editing?.id !== s.id && (
                      <text x={s.x} y={s.y} fontSize={fs} textAnchor="middle" dominantBaseline="central" fill="var(--ink)" fontWeight={isActive ? 700 : 500}>
                        {tokensToTspans(s.label)}
                      </text>
                    )}
                    {(acceptedHere || rejectedHere) && (
                      <g transform={`translate(${s.x + R * 0.72} ${s.y - R * 0.72})`} aria-hidden>
                        <circle r={8} fill={acceptedHere ? "var(--good)" : "var(--bad)"} stroke="var(--state-fill)" strokeWidth={2} />
                        <path d={acceptedHere ? "M-3.5 0.2 L-1 2.7 L3.6 -2.4" : "M-2.8 -2.8 L2.8 2.8 M2.8 -2.8 L-2.8 2.8"} fill="none" stroke="white" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                      </g>
                    )}
                  </g>
                );
              })}

              {/* handles for selected transitions */}
              {edges.map((e) =>
                e && selected.has(e.t.id) && selection.length <= 3 ? (
                  <circle
                    key={`h-${e.t.id}`}
                    data-kind="handle"
                    data-id={e.t.id}
                    cx={e.geom.handle.x}
                    cy={e.geom.handle.y}
                    r={5 / Math.max(zoom, 0.6)}
                    fill="var(--state-fill)"
                    stroke="var(--accent)"
                    strokeWidth={1.5 / Math.max(zoom, 0.6)}
                    style={{ cursor: "grab" }}
                  />
                ) : null,
              )}

              {linkPreview && (
                <g pointerEvents="none" opacity={0.85}>
                  <path d={linkPreview.d} fill="none" stroke="var(--accent)" strokeWidth={1.5} strokeDasharray="5 4" strokeLinecap="round" />
                  <polygon points={arrowPoints(linkPreview.tip, linkPreview.tipDir)} fill="var(--accent)" />
                </g>
              )}

              {overlay.guides?.map((g, i) => (
                <line key={i} x1={g.from.x} y1={g.from.y} x2={g.to.x} y2={g.to.y} stroke="var(--guide)" strokeWidth={1 / zoom} strokeDasharray={`${4 / zoom} ${3 / zoom}`} pointerEvents="none" />
              ))}

              {overlay.box && (
                <rect
                  x={Math.min(overlay.box.a.x, overlay.box.b.x)}
                  y={Math.min(overlay.box.a.y, overlay.box.b.y)}
                  width={Math.abs(overlay.box.a.x - overlay.box.b.x)}
                  height={Math.abs(overlay.box.a.y - overlay.box.b.y)}
                  fill="var(--accent-soft)"
                  stroke="var(--accent)"
                  strokeWidth={1 / zoom}
                  pointerEvents="none"
                />
              )}
            </g>
          </svg>
          <LabelEditor />
          <p id="canvas-help" className="sr-only">
            Double-click to add a state. Shift-drag from a state to connect it. Type to rename the selected item. Press Tab to move between items and the question mark for all shortcuts. The Table tab lists
            every state and transition.
          </p>
        </div>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content className="z-50 min-w-48 rounded-2xl border border-line bg-elev p-1.5 shadow-pop outline-none data-[state=open]:animate-[menuIn_.14s_ease]">
          <CanvasMenu target={ctxTarget} />
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}

function CtxItem({ children, onSelect, shortcut, danger }: { children: ReactNode; onSelect: () => void; shortcut?: string; danger?: boolean }) {
  return (
    <ContextMenu.Item
      onSelect={onSelect}
      className={cn(
        "flex h-8 cursor-pointer select-none items-center gap-2.5 rounded-lg px-2 text-[13px] font-medium text-fg-2 outline-none data-[highlighted]:bg-sunken data-[highlighted]:text-fg",
        danger && "text-bad data-[highlighted]:text-bad",
      )}
    >
      <span className="flex-1">{children}</span>
      {shortcut && <span className="text-[11.5px] font-semibold text-fg-3">{shortcut}</span>}
    </ContextMenu.Item>
  );
}

const Sep = () => <ContextMenu.Separator className="my-1 h-px bg-line" />;

function CanvasMenu({ target }: { target: { kind: "state" | "transition" | "background"; id?: string; at: Vec } }) {
  const doc = useEditor((s) => s.doc);
  const selection = useEditor((s) => s.selection);
  const prefs = useEditor((s) => s.prefs);
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl+";
  if (target.kind === "background" || !target.id) {
    return (
      <>
        <CtxItem
          onSelect={() => {
            const r = ops.addState(getState().doc, target.at.x, target.at.y);
            commit(r.doc, "Add state", { selection: [r.id] });
          }}
        >
          Add state here
        </CtxItem>
        <CtxItem onSelect={paste} shortcut={`${mod}V`}>
          Paste
        </CtxItem>
        <Sep />
        <CtxItem onSelect={() => select([...doc.states.map((s) => s.id), ...doc.transitions.map((t) => t.id)])} shortcut={`${mod}A`}>
          Select all
        </CtxItem>
        <CtxItem onSelect={() => zoomToFit()} shortcut="⇧1">
          Zoom to fit
        </CtxItem>
        <CtxItem onSelect={() => setPrefs({ grid: !prefs.grid })}>{prefs.grid ? "Hide grid" : "Show grid"}</CtxItem>
      </>
    );
  }
  const multi = selection.length > 1;
  if (target.kind === "state" && !multi) {
    const s = doc.states.find((x) => x.id === target.id);
    if (!s) return null;
    return (
      <>
        <CtxItem onSelect={() => startEditing(s.id)} shortcut="↵">
          Rename
        </CtxItem>
        <CtxItem onSelect={() => toggleAccepting(s.id)}>{s.accepting ? "Make non-accepting" : "Make accepting"}</CtxItem>
        <CtxItem onSelect={() => setStartState(doc.startId === s.id ? null : s.id)}>{doc.startId === s.id ? "Remove start arrow" : "Set as start state"}</CtxItem>
        <CtxItem
          onSelect={() => {
            const r = ops.addTransition(getState().doc, s.id, s.id);
            commit(r.doc, "Add transition", { selection: [r.id] });
          }}
        >
          Add self-loop
        </CtxItem>
        <Sep />
        <CtxItem onSelect={duplicate} shortcut={`${mod}D`}>
          Duplicate
        </CtxItem>
        <CtxItem onSelect={() => copySelection()} shortcut={`${mod}C`}>
          Copy
        </CtxItem>
        <CtxItem onSelect={deleteSelection} shortcut="⌫" danger>
          Delete
        </CtxItem>
      </>
    );
  }
  if (target.kind === "transition" && !multi) {
    const t = doc.transitions.find((x) => x.id === target.id);
    if (!t) return null;
    return (
      <>
        <CtxItem onSelect={() => startEditing(t.id)} shortcut="↵">
          Edit label
        </CtxItem>
        {t.from !== t.to && (
          <CtxItem onSelect={() => commit(ops.updateTransition(getState().doc, t.id, { bend: 0 }), "Straighten")}>Straighten</CtxItem>
        )}
        {t.from !== t.to && (
          <CtxItem
            onSelect={() => {
              const d = getState().doc;
              if (d.transitions.some((o) => o.from === t.to && o.to === t.from)) return;
              commit({ ...d, transitions: d.transitions.map((x) => (x.id === t.id ? { ...x, from: t.to, to: t.from, bend: -x.bend } : x)) }, "Reverse transition");
            }}
          >
            Reverse direction
          </CtxItem>
        )}
        <Sep />
        <CtxItem onSelect={deleteSelection} shortcut="⌫" danger>
          Delete
        </CtxItem>
      </>
    );
  }
  return (
    <>
      <CtxItem onSelect={duplicate} shortcut={`${mod}D`}>
        Duplicate {selection.length} items
      </CtxItem>
      <CtxItem onSelect={() => copySelection()} shortcut={`${mod}C`}>
        Copy
      </CtxItem>
      <CtxItem onSelect={deleteSelection} shortcut="⌫" danger>
        Delete {selection.length} items
      </CtxItem>
    </>
  );
}
