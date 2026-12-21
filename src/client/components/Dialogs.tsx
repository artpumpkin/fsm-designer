import { Check, Copy, Search } from "lucide-react";
import { Dialog as RDialog } from "radix-ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { classify } from "@core/automaton";
import { shareHash } from "@core/serialize";
import { cn } from "@/lib/cn";
import { commands, MOD, SHIFT } from "@/lib/commands";
import { openDialog, useEditor } from "@/lib/editor";
import { copyText } from "@/lib/files";
import { DiagramsList } from "./DiagramsPanel";
import { PanelTabs } from "./RightPanel";
import { Logo } from "./TopBar";
import { Button, Dialog, Kbd } from "./ui";

export function CommandPalette() {
  const open = useEditor((s) => s.dialog === "palette");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const all = useMemo(() => (open ? commands() : []), [open]);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return all;
    const words = q.split(/\s+/);
    return all.filter((c) => {
      const hay = `${c.title} ${c.group} ${c.keywords ?? ""}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [all, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
    }
  }, [open]);
  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const run = (i: number) => {
    const c = results[i];
    if (!c) return;
    openDialog(null);
    requestAnimationFrame(() => c.run());
  };

  return (
    <RDialog.Root open={open} onOpenChange={(v) => openDialog(v ? "palette" : null)}>
      <RDialog.Portal>
        <RDialog.Overlay className="fixed inset-0 z-50 bg-[rgb(14_10_30/0.32)] data-[state=open]:animate-[fadeIn_.12s_ease]" />
        <RDialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-[12vh] z-50 w-[min(92vw,34rem)] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-elev shadow-pop outline-none data-[state=open]:animate-[menuIn_.14s_ease]"
        >
          <RDialog.Title className="sr-only">Command palette</RDialog.Title>
          <div className="flex items-center gap-2 border-b border-line px-4">
            <Search className="size-4 text-fg-3" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type a command…"
              role="combobox"
              aria-expanded
              aria-controls="palette-list"
              aria-activedescendant={results[active] ? `cmd-${results[active].id}` : undefined}
              className="h-12 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-fg-3"
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(results.length - 1, a + 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(0, a - 1));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  run(active);
                }
              }}
            />
            <Kbd>esc</Kbd>
          </div>
          <ul ref={listRef} id="palette-list" role="listbox" aria-label="Commands" className="max-h-[52vh] overflow-y-auto p-1.5">
            {results.map((c, i) => (
              <li
                key={c.id}
                id={`cmd-${c.id}`}
                role="option"
                aria-selected={i === active}
                data-index={i}
                onPointerMove={() => setActive(i)}
                onClick={() => run(i)}
                className={cn("flex h-9 cursor-pointer items-center gap-3 rounded-lg px-2.5 text-[13.5px]", i === active ? "bg-accent-soft text-fg" : "text-fg-2")}
              >
                <span className="w-24 shrink-0 text-[11.5px] font-semibold text-fg-3">{c.group}</span>
                <span className="flex-1 truncate font-medium">{c.title}</span>
                {c.keys && <Kbd>{c.keys}</Kbd>}
              </li>
            ))}
            {!results.length && <li className="px-3 py-6 text-center text-[13px] text-fg-3">No matching command</li>}
          </ul>
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  );
}

const SHORTCUTS: [string, [string, string][]][] = [
  [
    "Canvas",
    [
      ["Add a state", "Double-click empty space"],
      ["Toggle accepting", "Double-click a state"],
      ["Add a transition", "Shift-drag from a state"],
      ["Edit a transition label", "Double-click the arrow"],
      ["Rename the selection", "Just type, or Enter / F2"],
      ["Confirm / cancel editing", "Enter / Esc"],
      ["Box select", "Drag on empty space"],
      ["Add to selection", "Shift-click"],
      ["Bend an arrow, move a loop", "Drag it"],
      ["Context menu", "Right-click or long-press"],
    ],
  ],
  [
    "Tools",
    [
      ["Select", "V"],
      ["State", "S"],
      ["Transition", "T"],
      ["Pan", "H, or hold Space"],
    ],
  ],
  [
    "Edit",
    [
      ["Undo / redo", `${MOD}Z / ${SHIFT}${MOD}Z`],
      ["Copy / paste / duplicate", `${MOD}C / ${MOD}V / ${MOD}D`],
      ["Select all", `${MOD}A`],
      ["Delete", "Delete or Backspace"],
      ["Nudge states", "Arrow keys (Shift = 10px)"],
      ["Move between items", "Tab / Shift-Tab"],
      ["Deselect", "Esc"],
    ],
  ],
  [
    "View & app",
    [
      ["Zoom", "Pinch, scroll wheel or ⌘ + scroll"],
      ["Pan", "Two-finger scroll, middle-drag, Space-drag"],
      ["Zoom to fit / 100%", `${SHIFT}1 / ${MOD}0`],
      ["Command palette", `${MOD}K`],
      ["Export", `${MOD}E`],
      ["Side panel", `${MOD}\\`],
      ["This sheet", "?"],
    ],
  ],
];

export function ShortcutsDialog() {
  const open = useEditor((s) => s.dialog === "shortcuts");
  return (
    <Dialog open={open} onOpenChange={(v) => openDialog(v ? "shortcuts" : null)} title="Keyboard shortcuts" description="Everything is also reachable from the command palette." wide>
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {SHORTCUTS.map(([group, rows]) => (
          <section key={group}>
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.07em] text-fg-3">{group}</h3>
            <dl className="space-y-1.5">
              {rows.map(([what, how]) => (
                <div key={what} className="flex items-baseline justify-between gap-3 text-[13px]">
                  <dt className="text-fg-2">{what}</dt>
                  <dd className="text-right font-semibold text-fg">{how}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <p className="mt-5 text-[12px] text-fg-3">
        Labels: <code className="rounded bg-sunken px-1">q_0</code> gives a subscript, <code className="rounded bg-sunken px-1">\alpha</code> a Greek letter. Transition labels are comma-separated
        symbols; empty or <code className="rounded bg-sunken px-1">\epsilon</code> is an ε-move. When one item is selected, typing renames it; otherwise V, S, T and H pick tools.
      </p>
    </Dialog>
  );
}

export function ShareDialog() {
  const open = useEditor((s) => s.dialog === "share");
  const doc = useEditor((s) => s.doc);
  const [copied, setCopied] = useState(false);
  const url = useMemo(() => (open ? `${location.origin}/${shareHash(doc)}` : ""), [open, doc]);
  useEffect(() => setCopied(false), [open]);
  const copy = async () => {
    if (await copyText(url)) {
      setCopied(true);
      toast.success("Link copied");
    } else toast.error("Copy failed; select the link and copy it manually.");
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => openDialog(v ? "share" : null)}
      title="Share link"
      description="The whole diagram is compressed into the link itself. It is never uploaded; anyone with the link gets their own copy."
    >
      <div className="space-y-3">
        <div className="flex gap-2">
          <input readOnly value={url} aria-label="Share link" onFocus={(e) => e.target.select()} className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-sunken px-3 font-mono text-[12px] text-fg-2 outline-none focus:border-accent" />
          <Button onClick={copy}>
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        <p className="num text-[12px] text-fg-3">
          {url.length.toLocaleString()} characters · {doc.states.length} states, {doc.transitions.length} transitions
        </p>
      </div>
    </Dialog>
  );
}

export function AboutDialog() {
  const open = useEditor((s) => s.dialog === "about");
  return (
    <Dialog open={open} onOpenChange={(v) => openDialog(v ? "about" : null)} title="About FSM Designer">
      <div className="space-y-3 text-[13.5px] leading-relaxed text-fg-2">
        <div className="flex items-center gap-3">
          <Logo className="size-10" />
          <div>
            <div className="font-bold text-fg">FSM Designer</div>
            <div className="text-[12.5px] text-fg-3">Draw, simulate and export finite state machines.</div>
          </div>
        </div>
        <p>
          A free editor for DFAs, NFAs and ε-NFAs. There is no account and no server: your diagrams stay in this browser, and share links carry the diagram inside the URL.
        </p>
        <p>
          Inspired by{" "}
          <a href="https://madebyevan.com/fsm/" target="_blank" rel="noopener noreferrer" className="font-semibold text-accent underline underline-offset-2">
            Evan Wallace’s Finite State Machine Designer
          </a>{" "}
          (2010), whose speed and directness this app tries to keep. The code here is written from scratch.
        </p>
        <p className="text-[12.5px] text-fg-3">Works offline once loaded, and can be installed as an app from your browser’s menu.</p>
      </div>
    </Dialog>
  );
}

export function MobileSheets() {
  const dialog = useEditor((s) => s.dialog);
  const doc = useEditor((s) => s.doc);
  const kind = useMemo(() => classify(doc), [doc]);
  return (
    <>
      <RDialog.Root open={dialog === "panel"} onOpenChange={(v) => openDialog(v ? "panel" : null)}>
        <RDialog.Portal>
          <RDialog.Overlay className="fixed inset-0 z-40 bg-[rgb(14_10_30/0.25)] data-[state=open]:animate-[fadeIn_.16s_ease]" />
          <RDialog.Content
            aria-describedby={undefined}
            className="pb-safe fixed inset-x-0 bottom-0 z-40 flex h-[62dvh] flex-col rounded-t-3xl border border-line bg-elev shadow-pop outline-none data-[state=open]:animate-[sheetUp_.24s_cubic-bezier(.2,.9,.3,1)]"
          >
            <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-line-strong" />
            <div className="flex items-center justify-between px-4 pt-2">
              <RDialog.Title className="text-[15px] font-bold text-fg">Panel</RDialog.Title>
              <span className="text-[12px] text-fg-3">
                {doc.states.length ? kind : "Empty"} · {doc.states.length} states · {doc.transitions.length} transitions
              </span>
            </div>
            <PanelTabs />
          </RDialog.Content>
        </RDialog.Portal>
      </RDialog.Root>
      <Dialog open={dialog === "diagrams"} onOpenChange={(v) => openDialog(v ? "diagrams" : null)} title="My diagrams">
        <div className="-mx-5 -mb-5 flex max-h-[60dvh] flex-col">
          <DiagramsList onPick={() => openDialog(null)} />
        </div>
      </Dialog>
    </>
  );
}
