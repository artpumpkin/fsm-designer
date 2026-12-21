import { useEffect, useRef, useState } from "react";
import { EXAMPLES } from "@core/examples";
import { cn } from "@/lib/cn";
import { openExample, useEditor } from "@/lib/editor";
import { Kbd } from "./ui";

const GESTURES: [string, string][] = [
  ["Double-click", "empty space to add a state"],
  ["Shift-drag", "from a state to connect it"],
  ["Type", "to rename what is selected"],
  ["Double-click", "a state to make it accepting"],
];

const TOUCH: [string, string][] = [
  ["Double-tap", "empty space to add a state"],
  ["Transition tool", "then drag between states"],
  ["Select, then type", "to rename it"],
  ["Double-tap", "a state to make it accepting"],
];

/** Short hint over an empty document; disappears on the first action. */
export function HintOverlay({ touch }: { touch: boolean }) {
  const show = useEditor((s) => s.doc.states.length === 0 && !s.touched);
  const rows = touch ? TOUCH : GESTURES;
  // Stay mounted briefly after hiding so the card can fade out. It appears without a fade on
  // first load (it is the page's largest text, so it should paint at once) and fades in later.
  const [mounted, setMounted] = useState(show);
  const hiddenBefore = useRef(false);
  useEffect(() => {
    if (show) {
      setMounted(true);
      return;
    }
    hiddenBefore.current = true;
    const t = setTimeout(() => setMounted(false), 180);
    return () => clearTimeout(t);
  }, [show]);
  if (!show && !mounted) return null;
  return (
    <div
      aria-hidden={!show}
      className={cn(
        "pointer-events-none absolute inset-0 z-[5] grid place-items-center p-6 transition-[opacity,translate] duration-[180ms] ease-out",
        show ? "opacity-100" : "-translate-y-1 opacity-0",
        show && hiddenBefore.current && "animate-[hintIn_.18s_ease-out]",
      )}
    >
      <div className="w-full max-w-sm rounded-3xl border border-line bg-elev/90 p-5 shadow-card backdrop-blur">
        <h2 className="text-[15px] font-bold text-fg">Draw a state machine</h2>
        <ul className="mt-3 space-y-2">
          {rows.map(([k, v], i) => (
            <li key={i} className="flex items-center gap-2.5 text-[13px] text-fg-2">
              <Kbd className="h-6 shrink-0 px-2 text-[11.5px] text-fg-2">{k}</Kbd>
              {v}
            </li>
          ))}
        </ul>
        <div className="mt-4 border-t border-line pt-3">
          <div className="mb-2 text-[12px] text-fg-3">Or start from an example:</div>
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLES.slice(0, 4).map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => openExample(e.id)}
                className="pointer-events-auto rounded-full border border-line px-2.5 py-1 text-[12px] font-semibold text-fg-2 transition hover:border-accent hover:text-accent"
              >
                {e.title}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
