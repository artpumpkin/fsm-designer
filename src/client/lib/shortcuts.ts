import { useEffect } from "react";
import {
  copySelection,
  deleteSelection,
  duplicate,
  getState,
  nudge,
  openDialog,
  paste,
  redo,
  saveNow,
  select,
  selectAll,
  setPrefs,
  setState,
  setTool,
  setViewport,
  startEditing,
  undo,
  zoomBy,
  zoomTo,
  zoomToFit,
} from "./editor";
import { importFromFile } from "./files";

const TOOL_KEYS: Record<string, "select" | "state" | "transition" | "pan"> = { v: "select", s: "state", t: "transition", h: "pan" };

export function useShortcuts() {
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const target = e.target instanceof Element ? e.target : document.body;
      const st = getState();
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key;
      if (mod && key.toLowerCase() === "k") {
        e.preventDefault();
        openDialog(st.dialog === "palette" ? null : "palette");
        return;
      }
      if (target.closest("input, textarea, select, [contenteditable='true'], [role='dialog'], [role='menu'], [role='listbox']")) return;
      if (st.dialog || st.editing) return;
      const onCanvas = target === document.body || !!target.closest(".fsm-canvas");

      if (mod) {
        const k = key.toLowerCase();
        const run = (fn: () => void) => {
          e.preventDefault();
          fn();
        };
        if (k === "z") return run(e.shiftKey ? redo : undo);
        if (k === "y") return run(redo);
        if (k === "c" && st.selection.length) return run(() => copySelection());
        if (k === "x" && st.selection.length) return run(() => copySelection(true));
        if (k === "v") return run(paste);
        if (k === "d") return run(duplicate);
        if (k === "a") return run(selectAll);
        if (k === "e") return run(() => openDialog("export"));
        if (k === "o") return run(importFromFile);
        if (k === "s") return run(saveNow);
        if (k === "\\") return run(() => setPrefs({ rightOpen: !st.prefs.rightOpen }));
        if (k === "=" || k === "+") return run(() => zoomBy(1.25));
        if (k === "-") return run(() => zoomBy(0.8));
        if (k === "0") return run(() => zoomTo(1));
        return;
      }
      if (e.altKey) return;

      if (key === "Escape") {
        if (st.selection.length) select([]);
        else if (st.tool !== "select") setTool("select");
        return;
      }
      if (key === "Delete" || key === "Backspace") {
        if (st.selection.length) {
          e.preventDefault();
          deleteSelection();
        }
        return;
      }
      if (key === " " && onCanvas) {
        e.preventDefault();
        if (!e.repeat) setState({ spacePan: true });
        return;
      }
      if (key.startsWith("Arrow") && onCanvas) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = key === "ArrowLeft" ? -step : key === "ArrowRight" ? step : 0;
        const dy = key === "ArrowUp" ? -step : key === "ArrowDown" ? step : 0;
        if (st.doc.states.some((s) => st.selection.includes(s.id))) nudge(dx, dy);
        else setViewport({ ...st.viewport, x: st.viewport.x - dx * 20, y: st.viewport.y - dy * 20 });
        return;
      }
      if (key === "Tab" && target.closest(".fsm-canvas")) {
        const items = [...st.doc.states.map((s) => s.id), ...st.doc.transitions.map((t) => t.id)];
        if (!items.length) return;
        const cur = st.selection.length === 1 ? items.indexOf(st.selection[0]) : -1;
        const next = cur === -1 ? (e.shiftKey ? items.length - 1 : 0) : cur + (e.shiftKey ? -1 : 1);
        if (next < 0 || next >= items.length) {
          select([]);
          return;
        }
        e.preventDefault();
        select([items[next]]);
        return;
      }
      const single = st.selection.length === 1 ? st.selection[0] : null;
      if (single && onCanvas && (key === "Enter" || key === "F2")) {
        e.preventDefault();
        startEditing(single);
        return;
      }
      if (key === "?") {
        e.preventDefault();
        openDialog("shortcuts");
        return;
      }
      if (single && key.length === 1 && key !== " ") {
        e.preventDefault();
        startEditing(single, key);
        return;
      }
      if (key === "!") {
        e.preventDefault();
        zoomToFit();
        return;
      }
      const tool = TOOL_KEYS[key.toLowerCase()];
      if (tool) {
        e.preventDefault();
        setTool(tool);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === " " && getState().spacePan) setState({ spacePan: false });
    };
    const onBlur = () => getState().spacePan && setState({ spacePan: false });
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);
}
