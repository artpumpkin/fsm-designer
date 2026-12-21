import { useLayoutEffect, useRef } from "react";
import { LABEL_FONT, stateFontSize, transitionGeometry, transitionLabelBox } from "@core/geometry";
import { finishEditing, updateEditing, useEditor } from "@/lib/editor";

/** In-place label input drawn over the canvas, with a real caret. Enter confirms, Escape cancels. */
export function LabelEditor() {
  const editing = useEditor((s) => s.editing);
  const doc = useEditor((s) => s.doc);
  const viewport = useEditor((s) => s.viewport);
  const ref = useRef<HTMLInputElement>(null);
  const id = editing?.id;
  const caretAtEnd = editing?.caretAtEnd;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !id) return;
    el.focus({ preventScroll: true });
    if (caretAtEnd) el.setSelectionRange(el.value.length, el.value.length);
    else el.select();
  }, [id, caretAtEnd]);

  if (!editing) return null;
  const state = doc.states.find((s) => s.id === editing.id);
  const transition = state ? undefined : doc.transitions.find((t) => t.id === editing.id);
  let cx: number, cy: number, fontSize: number;
  if (state) {
    cx = state.x;
    cy = state.y;
    fontSize = stateFontSize(editing.text || "q");
  } else if (transition) {
    const geom = transitionGeometry(doc, transition);
    if (!geom) return null;
    const box = transitionLabelBox(geom, editing.text || "a", transition.labelOffset);
    cx = box.cx;
    cy = box.cy;
    fontSize = LABEL_FONT;
  } else return null;

  const { x, y, zoom } = viewport;
  const px = fontSize * zoom;
  const width = Math.max(3, editing.text.length + 1) * px * 0.62 + 16;

  return (
    <input
      ref={ref}
      aria-label={state ? "State label" : "Transition label (comma-separated symbols)"}
      value={editing.text}
      spellCheck={false}
      autoComplete="off"
      autoCapitalize="off"
      onChange={(e) => updateEditing(e.target.value)}
      onBlur={() => finishEditing(true)}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          finishEditing(true);
          document.querySelector<SVGElement>(".fsm-canvas")?.focus({ preventScroll: true });
        } else if (e.key === "Escape") {
          e.preventDefault();
          finishEditing(false);
          document.querySelector<SVGElement>(".fsm-canvas")?.focus({ preventScroll: true });
        }
      }}
      className="absolute z-10 rounded-md border border-accent bg-elev text-center font-medium text-fg shadow-card outline-none ring-4 ring-accent-soft"
      style={{
        left: x + cx * zoom - width / 2,
        top: y + cy * zoom - (px * 1.6) / 2,
        width,
        height: px * 1.6,
        fontSize: px,
        caretColor: "var(--accent)",
      }}
    />
  );
}
