import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import * as z from "zod/mini";
import type { Doc } from "./model";

// zod/mini keeps the startup bundle small; messages are worded in describeIssue below.
const id = z.string().check(z.minLength(1), z.maxLength(64));
const coord = z.number().check(z.gte(-1e6), z.lte(1e6));
const text = (max: number, fallback: string) => z._default(z.string().check(z.maxLength(max)), fallback);

const StateSchema = z.object({
  id,
  x: coord,
  y: coord,
  label: text(200, ""),
  accepting: z._default(z.boolean(), false),
});

const TransitionSchema = z.object({
  id,
  from: id,
  to: id,
  label: text(200, ""),
  bend: z._default(z.number().check(z.gte(-1e3), z.lte(1e3)), 0),
  labelOffset: z.optional(z.number().check(z.gte(-200), z.lte(200))),
});

export const DocSchema = z
  .object({
    version: z.literal(1),
    name: text(120, "Untitled"),
    states: z.array(StateSchema).check(z.maxLength(1000)),
    transitions: z.array(TransitionSchema).check(z.maxLength(5000)),
    startId: z._default(z.nullable(id), null),
    startAngle: z.optional(z.number().check(z.gte(-100), z.lte(100))),
  })
  .check(
    z.superRefine((doc, ctx) => {
      const ids = new Set<string>();
      for (const item of [...doc.states, ...doc.transitions]) {
        if (ids.has(item.id)) ctx.addIssue({ code: "custom", message: `Duplicate id "${item.id}"`, input: item.id });
        ids.add(item.id);
      }
      const states = new Set(doc.states.map((s) => s.id));
      doc.transitions.forEach((t, i) => {
        if (!states.has(t.from) || !states.has(t.to)) ctx.addIssue({ code: "custom", path: ["transitions", i], message: "Transition points to a missing state", input: t });
      });
      if (doc.startId !== null && !states.has(doc.startId)) ctx.addIssue({ code: "custom", path: ["startId"], message: "Start state does not exist", input: doc.startId });
    }),
  );

export type ParseResult = { ok: true; doc: Doc } | { ok: false; error: string };

function describeIssue(issue: z.core.$ZodIssue): string {
  switch (issue.code) {
    case "custom":
      return issue.message;
    case "invalid_type":
      return `expected ${issue.expected}`;
    case "invalid_value":
      return `expected ${issue.values.map((v) => JSON.stringify(v)).join(" or ")}`;
    case "too_big":
      return issue.origin === "number" ? `must be at most ${issue.maximum}` : `is too long (max ${issue.maximum})`;
    case "too_small":
      return issue.origin === "number" ? `must be at least ${issue.minimum}` : `is too short (min ${issue.minimum})`;
    default:
      return "is invalid";
  }
}

export function parseDoc(input: unknown): ParseResult {
  const r = DocSchema.safeParse(input);
  if (r.success) {
    const doc = r.data as Doc;
    if (doc.startAngle === undefined) delete doc.startAngle;
    for (const t of doc.transitions) if (t.labelOffset === undefined) delete t.labelOffset;
    return { ok: true, doc };
  }
  const issue = r.error.issues[0];
  const where = issue.path.length ? `${issue.path.join(".")}: ` : "";
  return { ok: false, error: `${where}${describeIssue(issue)}` };
}

export function parseDocJSON(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file is not valid JSON." };
  }
  if (!data || typeof data !== "object" || (data as { version?: unknown }).version !== 1) {
    return { ok: false, error: "This is not an FSM Designer file (missing \"version\": 1)." };
  }
  return parseDoc(data);
}

/** Stable, pretty JSON with keys in model order. */
export function toJSON(doc: Doc): string {
  const clean: Doc = {
    version: 1,
    name: doc.name,
    states: doc.states.map(({ id, x, y, label, accepting }) => ({ id, x: round(x), y: round(y), label, accepting })),
    transitions: doc.transitions.map(({ id, from, to, label, bend, labelOffset }) => ({
      id,
      from,
      to,
      label,
      bend: round(bend, 4),
      ...(labelOffset !== undefined ? { labelOffset: round(labelOffset) } : {}),
    })),
    startId: doc.startId,
    ...(doc.startAngle !== undefined ? { startAngle: round(doc.startAngle, 4) } : {}),
  };
  return JSON.stringify(clean, null, 2) + "\n";
}

function round(n: number, digits = 1) {
  const k = 10 ** digits;
  return Math.round(n * k) / k;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const MAX_SHARE_CHARS = 200_000;

/** Document JSON → deflate → base64url, for the `#d=` URL hash. */
export function encodeShare(doc: Doc): string {
  return toBase64Url(deflateSync(strToU8(JSON.stringify(JSON.parse(toJSON(doc)))), { level: 9 }));
}

export function decodeShare(token: string): ParseResult {
  if (!token || token.length > MAX_SHARE_CHARS || !/^[A-Za-z0-9_-]+$/.test(token)) return { ok: false, error: "This share link is malformed." };
  let text: string;
  try {
    text = strFromU8(inflateSync(fromBase64Url(token)));
  } catch {
    return { ok: false, error: "This share link is damaged or incomplete." };
  }
  return parseDocJSON(text);
}

export function shareHash(doc: Doc): string {
  return `#d=${encodeShare(doc)}`;
}

export function readShareHash(hash: string): string | null {
  const m = /^#d=([A-Za-z0-9_-]+)$/.exec(hash);
  return m ? m[1] : null;
}
