import { Check, ChevronLeft, ChevronRight, CircleSlash, Pause, Play, RotateCcw, X } from "lucide-react";
import { useMemo } from "react";
import { buildIndex, simulate } from "@core/automaton";
import { plainText } from "@core/labels";
import { cn } from "@/lib/cn";
import { resetSim, runSim, setSimInput, setSimSpeed, setTests, stepSim, togglePlay, useEditor } from "@/lib/editor";
import { Badge, Button, IconButton, SectionTitle, Segmented, Textarea } from "./ui";

const EMPTY_WORDS = new Set(["ε", "\\epsilon", "λ"]);

function Tape({ tokens, consumed, stuckAt }: { tokens: string[]; consumed: number; stuckAt: number | null }) {
  if (!tokens.length) return <div className="rounded-xl bg-sunken px-3 py-2 text-[13px] italic text-fg-3">ε (empty input)</div>;
  return (
    <ol className="flex flex-wrap gap-1" aria-label="Input tape">
      {tokens.map((t, i) => {
        const done = i < consumed;
        const next = i === consumed;
        const dead = stuckAt === i;
        return (
          <li
            key={i}
            aria-current={next ? "step" : undefined}
            className={cn(
              "num grid h-8 min-w-8 place-items-center rounded-lg border px-1.5 text-[13.5px] font-semibold transition-colors",
              done && !dead && "border-transparent bg-accent text-accent-fg",
              dead && "border-bad bg-bad-soft text-bad line-through",
              next && "border-accent bg-accent-soft text-accent ring-2 ring-accent-soft",
              !done && !next && !dead && "border-line text-fg-2",
            )}
          >
            <span className="sr-only">{done ? "read: " : next ? "next: " : ""}</span>
            {t}
          </li>
        );
      })}
    </ol>
  );
}

export function SimulateTab() {
  const doc = useEditor((s) => s.doc);
  const sim = useEditor((s) => s.sim);
  const tests = useEditor((s) => s.tests);
  const r = sim.result;
  const step = r?.steps[sim.index];
  const final = !!r && sim.index === r.steps.length - 1;
  const names = useMemo(() => new Map(doc.states.map((s) => [s.id, plainText(s.label) || "unnamed"])), [doc.states]);

  const batch = useMemo(() => {
    const index = buildIndex(doc);
    const lines = tests.text.split("\n").map((l) => l.trim()).filter((l, i, a) => l !== "" && a.indexOf(l) === i);
    return lines.map((line) => {
      const input = EMPTY_WORDS.has(line) ? "" : line;
      const res = simulate(doc, input, index);
      const expected = tests.expected[line];
      return { line, accepted: res.accepted, expected, pass: expected === undefined ? null : expected === res.accepted };
    });
  }, [doc, tests]);
  const marked = batch.filter((b) => b.pass !== null);
  const passed = marked.filter((b) => b.pass).length;

  const cycleExpected = (line: string) => {
    const cur = tests.expected[line];
    const expected = { ...tests.expected };
    if (cur === undefined) expected[line] = true;
    else if (cur === true) expected[line] = false;
    else delete expected[line];
    setTests({ ...tests, expected });
  };

  return (
    <div className="space-y-5">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          runSim();
        }}
      >
        <div>
          <label htmlFor="sim-input" className="mb-1.5 block text-[12px] font-semibold text-fg-2">
            Input string
          </label>
          <div className="flex gap-2">
            <input
              id="sim-input"
              value={sim.input}
              onChange={(e) => setSimInput(e.target.value)}
              placeholder="e.g. 0110 or t e t"
              spellCheck={false}
              autoComplete="off"
              className="num h-9 min-w-0 flex-1 rounded-xl border border-line bg-elev px-3 text-[14px] text-fg outline-none placeholder:text-fg-3 focus:border-accent focus:ring-4 focus:ring-accent-soft"
            />
            <Button type="submit" disabled={!doc.states.length}>
              Run
            </Button>
          </div>
          <p className="mt-1.5 text-[11.5px] text-fg-3">One symbol per character, or separate symbols with spaces or commas.</p>
        </div>
        <div className="flex items-center gap-1">
          <IconButton label="Reset" onClick={resetSim} disabled={!r}>
            <RotateCcw className="size-4" />
          </IconButton>
          <IconButton label="Step back" onClick={() => stepSim(-1)} disabled={!r || sim.index === 0}>
            <ChevronLeft className="size-[18px]" />
          </IconButton>
          <Button variant={sim.playing ? "soft" : "secondary"} size="sm" onClick={togglePlay} disabled={!doc.states.length} aria-label={sim.playing ? "Pause" : "Play"}>
            {sim.playing ? <Pause className="size-4" /> : <Play className="size-4" />}
            {sim.playing ? "Pause" : "Play"}
          </Button>
          <IconButton label="Step forward" onClick={() => stepSim(1)} disabled={!doc.states.length || (!!r && final)}>
            <ChevronRight className="size-[18px]" />
          </IconButton>
          <div className="flex-1" />
          <Segmented
            label="Playback speed"
            value={String(sim.speed)}
            onChange={(v) => setSimSpeed(Number(v))}
            options={[
              { value: "0.5", label: "½×" },
              { value: "1", label: "1×" },
              { value: "2", label: "2×" },
            ]}
          />
        </div>
      </form>

      {r && (
        <section aria-live="polite" className="space-y-3 rounded-2xl border border-line p-3">
          {r.error === "no-start" ? (
            <p className="text-[13px] font-semibold text-warn">Add a start state to simulate.</p>
          ) : (
            <>
              <Tape tokens={r.tokens} consumed={step?.consumed ?? 0} stuckAt={sim.index === r.steps.length - 1 ? r.stuckAt : null} />
              <div className="flex items-center justify-between gap-2 text-[12.5px] text-fg-3">
                <span className="num">
                  Step {sim.index} of {r.steps.length - 1}
                  {step?.symbol ? (
                    <>
                      {" "}
                      · read <b className="text-fg">{step.symbol}</b>
                    </>
                  ) : null}
                </span>
                {final &&
                  (r.accepted ? (
                    <Badge tone="good">
                      <Check className="size-3.5" /> Accepted
                    </Badge>
                  ) : (
                    <Badge tone="bad">
                      <X className="size-3.5" /> Rejected
                    </Badge>
                  ))}
              </div>
              <div className="text-[13px]">
                <span className="text-fg-3">Active: </span>
                {step && step.active.length ? (
                  <span className="font-semibold text-fg">{`{ ${step.active.map((id) => names.get(id)).join(", ")} }`}</span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-bad">
                    <CircleSlash className="size-3.5" /> none, no move on “{r.tokens[r.stuckAt ?? 0]}”
                  </span>
                )}
              </div>
              {final && !r.accepted && r.stuckAt === null && <p className="text-[12px] text-fg-3">The input ends in a non-accepting state.</p>}
            </>
          )}
        </section>
      )}

      <section className="space-y-2">
        <SectionTitle action={marked.length ? <Badge tone={passed === marked.length ? "good" : "bad"}>{`${passed}/${marked.length} pass`}</Badge> : undefined}>Batch test</SectionTitle>
        <Textarea
          aria-label="Test strings, one per line"
          value={tests.text}
          onChange={(e) => setTests({ ...tests, text: e.target.value })}
          placeholder={"One string per line\nε for the empty string"}
          spellCheck={false}
          className="num min-h-28 font-mono text-[13px]"
        />
        {batch.length > 0 && (
          <>
            <p className="text-[11.5px] text-fg-3">Click “expect” to mark the result you want; the list then works as a test suite.</p>
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line" aria-label="Batch results">
              {batch.map((b) => (
                <li key={b.line} className="flex items-center gap-2 px-3 py-1.5 text-[13px]">
                  <span className="num min-w-0 flex-1 truncate font-mono text-fg">{b.line}</span>
                  {b.accepted ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-good">
                      <Check className="size-3.5" />
                      accept
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-bad">
                      <X className="size-3.5" />
                      reject
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => cycleExpected(b.line)}
                    className={cn(
                      "w-[92px] rounded-lg border px-1.5 py-0.5 text-[11.5px] font-semibold transition",
                      b.pass === null && "border-dashed border-line-strong text-fg-3 hover:text-fg",
                      b.pass === true && "border-good/40 bg-good-soft text-good",
                      b.pass === false && "border-bad/40 bg-bad-soft text-bad",
                    )}
                    aria-label={`Expected result for ${b.line}: ${b.expected === undefined ? "not set" : b.expected ? "accept" : "reject"}. Click to change.`}
                  >
                    {b.expected === undefined ? "expect…" : `${b.pass ? "✓" : "✗"} expect ${b.expected ? "acc" : "rej"}`}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
