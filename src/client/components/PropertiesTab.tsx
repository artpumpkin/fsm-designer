import { ArrowRight, Copy, RotateCcw, Trash2 } from "lucide-react";
import { useMemo } from "react";
import { alphabet, classify } from "@core/automaton";
import { EPSILON, parseSymbols, plainText } from "@core/labels";
import type { Doc, State, Transition } from "@core/model";
import * as ops from "@core/ops";
import { validate } from "@core/validate";
import { commit, deleteSelection, duplicate, getState, setPrefs, setStartState, useEditor } from "@/lib/editor";
import { Badge, Button, Field, Input, SectionTitle, Segmented, SwitchRow } from "./ui";
import { IssueList } from "./StatusBar";

const name = (s: State | undefined) => (s ? plainText(s.label) || "unnamed" : "?");

function LabelField({ id, value, hint, label }: { id: string; value: string; hint?: string; label: string }) {
  return (
    <Field label={label} hint={hint}>
      {(fid) => (
        <Input
          id={fid}
          value={value}
          spellCheck={false}
          autoComplete="off"
          maxLength={200}
          onChange={(e) => commit(ops.setLabel(getState().doc, id, e.target.value), "Edit label", { key: `label:${id}` })}
        />
      )}
    </Field>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <Field label={label}>
      {(id) => (
        <Input
          id={id}
          type="number"
          className="num"
          value={Math.round(value)}
          onChange={(e) => {
            const v = Number(e.target.value);
            if (Number.isFinite(v)) onChange(v);
          }}
        />
      )}
    </Field>
  );
}

function StateProps({ doc, s }: { doc: Doc; s: State }) {
  const outgoing = doc.transitions.filter((t) => t.from === s.id);
  return (
    <div className="space-y-4">
      <LabelField id={s.id} label="Label" value={s.label} hint="Use _ for subscripts (q_0) and \alpha … \omega for Greek letters." />
      <div className="rounded-2xl border border-line px-3 py-1.5">
        <SwitchRow label="Accepting state" hint="Drawn as a double circle" checked={s.accepting} onCheckedChange={() => commit(ops.toggleAccepting(getState().doc, s.id), "Toggle accepting")} />
        <SwitchRow label="Start state" hint="Marked by an incoming arrow" checked={doc.startId === s.id} onCheckedChange={(v) => setStartState(v ? s.id : null)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="X" value={s.x} onChange={(x) => commit(ops.updateState(getState().doc, s.id, { x }), "Move state", { key: `pos:${s.id}` })} />
        <NumberField label="Y" value={s.y} onChange={(y) => commit(ops.updateState(getState().doc, s.id, { y }), "Move state", { key: `pos:${s.id}` })} />
      </div>
      {outgoing.length > 0 && (
        <div>
          <SectionTitle>Outgoing</SectionTitle>
          <ul className="space-y-1 text-[13px]">
            {outgoing.map((t) => (
              <li key={t.id} className="flex items-center gap-2 text-fg-2">
                <span className="font-semibold text-fg">{parseSymbols(t.label).join(", ")}</span>
                <ArrowRight className="size-3.5 text-fg-3" />
                <span>{name(doc.states.find((x) => x.id === t.to))}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <ItemActions />
    </div>
  );
}

const LOOP_SIDES = [
  { value: String(-Math.PI / 2), label: "Top" },
  { value: "0", label: "Right" },
  { value: String(Math.PI / 2), label: "Bottom" },
  { value: String(Math.PI), label: "Left" },
];

function nearestSide(angle: number): string {
  const a = Math.atan2(Math.sin(angle), Math.cos(angle));
  let best = LOOP_SIDES[0].value;
  let bestD = Infinity;
  for (const s of LOOP_SIDES) {
    const v = Number(s.value);
    const d = Math.abs(Math.atan2(Math.sin(a - v), Math.cos(a - v)));
    if (d < bestD) {
      bestD = d;
      best = s.value;
    }
  }
  return best;
}

function TransitionProps({ doc, t }: { doc: Doc; t: Transition }) {
  const from = doc.states.find((s) => s.id === t.from);
  const to = doc.states.find((s) => s.id === t.to);
  const loop = t.from === t.to;
  const symbols = parseSymbols(t.label);
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-fg">
        <span className="rounded-lg bg-sunken px-2 py-1">{name(from)}</span>
        <ArrowRight className="size-4 text-fg-3" aria-label="to" />
        <span className="rounded-lg bg-sunken px-2 py-1">{name(to)}</span>
      </div>
      <LabelField id={t.id} label="Symbols" value={t.label} hint="Comma-separated, e.g. a,b. Leave empty or type \epsilon for an ε-move." />
      <div className="flex flex-wrap gap-1.5" aria-label="Parsed symbols">
        {symbols.map((s) => (
          <Badge key={s} tone={s === EPSILON ? "warn" : "accent"}>
            {s}
          </Badge>
        ))}
      </div>
      {loop ? (
        <div className="space-y-1.5">
          <div className="text-[12px] font-semibold text-fg-2">Loop side</div>
          <Segmented
            label="Loop side"
            className="w-full"
            value={nearestSide(t.bend)}
            options={LOOP_SIDES}
            onChange={(v) => commit(ops.updateTransition(getState().doc, t.id, { bend: (Number(v) + Math.PI * 2) % (Math.PI * 2) }), "Move loop")}
          />
          <p className="text-[11.5px] text-fg-3">Or drag the loop around the state.</p>
        </div>
      ) : (
        <Field label={`Curve (${t.bend === 0 ? "straight" : t.bend.toFixed(2)})`} hint="Drag the dot on the arc to bend it; it snaps straight near the middle.">
          {(id) => (
            <div className="flex items-center gap-2">
              <input
                id={id}
                type="range"
                min={-1}
                max={1}
                step={0.01}
                value={Math.max(-1, Math.min(1, t.bend))}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  commit(ops.updateTransition(getState().doc, t.id, { bend: Math.abs(v) < 0.02 ? 0 : v }), "Bend transition", { key: `bend:${t.id}` });
                }}
                className="h-1.5 flex-1 accent-[var(--accent)]"
              />
              <Button variant="ghost" size="icon-sm" aria-label="Straighten" title="Straighten" disabled={t.bend === 0} onClick={() => commit(ops.updateTransition(getState().doc, t.id, { bend: 0 }), "Straighten")}>
                <RotateCcw className="size-4" />
              </Button>
            </div>
          )}
        </Field>
      )}
      <ItemActions />
    </div>
  );
}

function ItemActions({ count }: { count?: number }) {
  return (
    <div className="flex gap-2 pt-1">
      <Button variant="secondary" size="sm" className="flex-1" onClick={duplicate}>
        <Copy className="size-4" />
        Duplicate
      </Button>
      <Button variant="secondary" size="sm" className="flex-1 text-bad" onClick={deleteSelection}>
        <Trash2 className="size-4" />
        Delete{count ? ` ${count}` : ""}
      </Button>
    </div>
  );
}

function DocumentProps({ doc }: { doc: Doc }) {
  const prefs = useEditor((s) => s.prefs);
  const issues = useMemo(() => validate(doc), [doc]);
  const sigma = useMemo(() => alphabet(doc), [doc]);
  const kind = useMemo(() => classify(doc), [doc]);
  return (
    <div className="space-y-5">
      <div>
        <SectionTitle>Automaton</SectionTitle>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
          <dt className="text-fg-3">Type</dt>
          <dd className="font-semibold text-fg">{doc.states.length ? kind : "—"}</dd>
          <dt className="text-fg-3">Alphabet</dt>
          <dd className="font-semibold text-fg">{sigma.length ? `{ ${sigma.join(", ")} }` : "—"}</dd>
          <dt className="text-fg-3">States</dt>
          <dd className="num font-semibold text-fg">{doc.states.length}</dd>
          <dt className="text-fg-3">Transitions</dt>
          <dd className="num font-semibold text-fg">{doc.transitions.length}</dd>
        </dl>
      </div>
      {doc.states.length > 0 && (
        <Field label="Start state">
          {(id) => (
            <select
              id={id}
              value={doc.startId ?? ""}
              onChange={(e) => setStartState(e.target.value || null)}
              className="h-9 w-full rounded-xl border border-line bg-elev px-3 text-[14px] text-fg outline-none focus:border-accent focus:ring-4 focus:ring-accent-soft"
            >
              <option value="">None</option>
              {doc.states.map((s) => (
                <option key={s.id} value={s.id}>
                  {name(s)}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
      <div>
        <SectionTitle>Checks</SectionTitle>
        {doc.states.length ? <IssueList issues={issues} /> : <p className="text-[12.5px] text-fg-3">Add states to see checks here.</p>}
      </div>
      <div>
        <SectionTitle>Canvas</SectionTitle>
        <div className="rounded-2xl border border-line px-3 py-1.5">
          <SwitchRow label="Dot grid" checked={prefs.grid} onCheckedChange={(v) => setPrefs({ grid: v })} />
          <SwitchRow label="Snap to grid" checked={prefs.snap} onCheckedChange={(v) => setPrefs({ snap: v })} />
          <SwitchRow label="Alignment guides" checked={prefs.guides} onCheckedChange={(v) => setPrefs({ guides: v })} />
        </div>
      </div>
    </div>
  );
}

export function PropertiesTab() {
  const doc = useEditor((s) => s.doc);
  const selection = useEditor((s) => s.selection);
  if (selection.length === 1) {
    const s = doc.states.find((x) => x.id === selection[0]);
    if (s) return <StateProps doc={doc} s={s} />;
    const t = doc.transitions.find((x) => x.id === selection[0]);
    if (t) return <TransitionProps doc={doc} t={t} />;
  }
  if (selection.length > 1) {
    const ns = selection.filter((id) => doc.states.some((s) => s.id === id)).length;
    const nt = selection.length - ns;
    return (
      <div className="space-y-4">
        <p className="text-[13px] text-fg-2">
          <span className="font-semibold text-fg">{selection.length} items selected</span>
          <br />
          {ns} state{ns === 1 ? "" : "s"}, {nt} transition{nt === 1 ? "" : "s"}. Drag any selected state to move them together, or use the arrow keys.
        </p>
        <ItemActions count={selection.length} />
      </div>
    );
  }
  return <DocumentProps doc={doc} />;
}
