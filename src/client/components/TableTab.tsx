import { useMemo } from "react";
import { classify, transitionTable } from "@core/automaton";
import { parseSymbols, plainText } from "@core/labels";
import { cn } from "@/lib/cn";
import { select, setState, useEditor } from "@/lib/editor";

/** Live transition table; also the screen-reader view of the automaton. */
export function TableTab() {
  const doc = useEditor((s) => s.doc);
  const hover = useEditor((s) => s.hover);
  const tableHover = useEditor((s) => s.tableHover);
  const table = useMemo(() => transitionTable(doc), [doc]);
  const kind = useMemo(() => classify(doc), [doc]);
  const names = useMemo(() => new Map(doc.states.map((s) => [s.id, plainText(s.label) || "unnamed"])), [doc.states]);

  const hoverRow = new Set<string>();
  const hoverCols = new Set<string>();
  if (hover) {
    if (names.has(hover)) hoverRow.add(hover);
    const t = doc.transitions.find((x) => x.id === hover);
    if (t) {
      hoverRow.add(t.from);
      parseSymbols(t.label).forEach((s) => hoverCols.add(s));
    }
  }
  if (tableHover) hoverRow.add(tableHover);

  if (!doc.states.length) return <p className="text-[13px] text-fg-3">The transition table appears here once the diagram has states.</p>;

  return (
    <div className="space-y-2">
      <div className="-mx-1 overflow-x-auto px-1">
        <table className="w-full border-separate border-spacing-0 text-[13px]">
          <caption className="mb-2 text-left text-[12px] text-fg-3">
            {kind} with {doc.states.length} states. → marks the start state, * an accepting state; each cell lists the next states.
          </caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 border-b border-line bg-elev px-2 py-1.5 text-left text-[11.5px] font-bold uppercase tracking-wide text-fg-3">
                State
              </th>
              {table.symbols.map((sym) => (
                <th
                  key={sym}
                  scope="col"
                  className={cn("num border-b border-line px-2 py-1.5 text-center font-bold text-fg transition-colors", hoverCols.has(sym) && "bg-accent-soft text-accent")}
                >
                  {sym}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map(({ state, cells }) => {
              const rowHot = hoverRow.has(state.id);
              return (
                <tr
                  key={state.id}
                  onPointerEnter={() => setState({ tableHover: state.id })}
                  onPointerLeave={() => setState({ tableHover: null })}
                  className={cn("transition-colors", rowHot && "bg-accent-soft")}
                >
                  <th scope="row" className={cn("sticky left-0 border-b border-line px-2 py-1.5 text-left font-semibold", rowHot ? "bg-transparent text-accent" : "bg-elev text-fg")}>
                    <button type="button" className="flex items-center gap-1 rounded hover:underline" onClick={() => select([state.id])} onFocus={() => setState({ tableHover: state.id })} onBlur={() => setState({ tableHover: null })}>
                      <span aria-hidden className="w-3 text-fg-3">
                        {doc.startId === state.id ? "→" : ""}
                      </span>
                      {names.get(state.id)}
                      {state.accepting && <span aria-hidden>*</span>}
                      <span className="sr-only">
                        {doc.startId === state.id ? ", start state" : ""}
                        {state.accepting ? ", accepting" : ""}
                      </span>
                    </button>
                  </th>
                  {cells.map((c) => (
                    <td
                      key={c.symbol}
                      className={cn("num border-b border-line px-2 py-1.5 text-center", hoverCols.has(c.symbol) && "bg-accent-soft", c.targets.length > 1 && "font-semibold text-warn")}
                    >
                      {c.targets.length ? (
                        c.targets.map((id) => names.get(id)).join(", ")
                      ) : (
                        <span className="text-fg-3" aria-label="no transition">
                          ∅
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-[11.5px] text-fg-3">Hover a state or arrow on the canvas to find it here. Click a state to select it.</p>
    </div>
  );
}
