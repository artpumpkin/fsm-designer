import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { Popover } from "radix-ui";
import { useMemo } from "react";
import { alphabet, classify } from "@core/automaton";
import { plainText } from "@core/labels";
import type { Issue } from "@core/validate";
import { validate } from "@core/validate";
import { cn } from "@/lib/cn";
import { select, useEditor } from "@/lib/editor";

export function IssueList({ issues, onPick }: { issues: Issue[]; onPick?: () => void }) {
  if (!issues.length)
    return (
      <p className="flex items-center gap-1.5 text-[13px] font-medium text-good">
        <CheckCircle2 className="size-4" /> No issues found
      </p>
    );
  return (
    <ul className="space-y-1">
      {issues.map((i, n) => (
        <li key={n}>
          <button
            type="button"
            disabled={!i.ids.length}
            onClick={() => {
              select(i.ids);
              onPick?.();
            }}
            className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-[12.5px] text-fg-2 transition enabled:hover:bg-sunken enabled:hover:text-fg disabled:cursor-default"
          >
            {i.severity === "warning" ? <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warn" aria-label="Warning" /> : <Info className="mt-0.5 size-3.5 shrink-0 text-fg-3" aria-label="Note" />}
            <span>{i.message}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function SelectionAnnouncer() {
  const selection = useEditor((s) => s.selection);
  const doc = useEditor((s) => s.doc);
  let text = "";
  if (selection.length === 1) {
    const s = doc.states.find((x) => x.id === selection[0]);
    const t = doc.transitions.find((x) => x.id === selection[0]);
    if (s) text = `Selected state ${plainText(s.label) || "unnamed"}${s.accepting ? ", accepting" : ""}${doc.startId === s.id ? ", start" : ""}. Type to rename.`;
    else if (t) {
      const from = doc.states.find((x) => x.id === t.from);
      const to = doc.states.find((x) => x.id === t.to);
      text = `Selected transition from ${plainText(from?.label ?? "")} to ${plainText(to?.label ?? "")} on ${t.label || "epsilon"}. Type to change symbols.`;
    }
  } else if (selection.length > 1) text = `${selection.length} items selected`;
  return (
    <div className="sr-only" aria-live="polite">
      {text}
    </div>
  );
}

export function StatusBar() {
  const doc = useEditor((s) => s.doc);
  const kind = useMemo(() => classify(doc), [doc]);
  const sigma = useMemo(() => alphabet(doc), [doc]);
  const issues = useMemo(() => validate(doc), [doc]);
  const warnings = issues.filter((i) => i.severity === "warning").length;
  const notes = issues.length - warnings;
  return (
    <footer className="flex h-7 shrink-0 items-center gap-3 border-t border-line bg-elev px-3 text-[12px] text-fg-3">
      <span className={cn("rounded-md px-1.5 py-px text-[11px] font-bold", kind === "DFA" ? "bg-accent-soft text-accent" : "bg-warn-soft text-warn")} title="Automaton type">
        {doc.states.length ? kind : "Empty"}
      </span>
      <span className="num">
        {doc.states.length} state{doc.states.length === 1 ? "" : "s"} · {doc.transitions.length} transition{doc.transitions.length === 1 ? "" : "s"}
      </span>
      {sigma.length > 0 && <span className="num hidden truncate md:inline">Σ = {`{ ${sigma.join(", ")} }`}</span>}
      <div className="flex-1" />
      {doc.states.length > 0 && (
        <Popover.Root>
          <Popover.Trigger asChild>
            <button type="button" className="flex items-center gap-1.5 rounded-md px-1.5 py-0.5 font-medium transition hover:bg-sunken hover:text-fg">
              {warnings ? (
                <>
                  <AlertTriangle className="size-3.5 text-warn" />
                  {warnings} warning{warnings === 1 ? "" : "s"}
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-3.5 text-good" />
                  No warnings
                </>
              )}
              {notes > 0 && <span className="text-fg-3">· {notes} note{notes === 1 ? "" : "s"}</span>}
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content side="top" align="end" sideOffset={6} className="z-50 w-80 rounded-2xl border border-line bg-elev p-2 shadow-pop outline-none data-[state=open]:animate-[menuIn_.14s_ease]">
              <div className="px-2 pb-1 pt-1 text-[11px] font-bold uppercase tracking-[0.07em] text-fg-3">Checks</div>
              <IssueList issues={issues} />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
      <SelectionAnnouncer />
    </footer>
  );
}
