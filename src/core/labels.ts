export const EPSILON = "ε";

const GREEK_NAMES = [
  "alpha", "beta", "gamma", "delta", "epsilon", "zeta", "eta", "theta", "iota", "kappa", "lambda", "mu",
  "nu", "xi", "omicron", "pi", "rho", "sigma", "tau", "upsilon", "phi", "chi", "psi", "omega",
] as const;
const GREEK_LOWER = "αβγδεζηθικλμνξοπρστυφχψω";
const GREEK_UPPER = "ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ";

export const GREEK: Record<string, string> = {};
GREEK_NAMES.forEach((name, i) => {
  GREEK[name] = GREEK_LOWER[i];
  GREEK[name[0].toUpperCase() + name.slice(1)] = GREEK_UPPER[i];
});
GREEK.varepsilon = "ε";
GREEK.varphi = "φ";

const GREEK_RE = /\\([A-Za-z]+)/g;

/** Replaces `\alpha` … `\Omega` with the Greek letter; unknown names are left as typed. */
export function greekify(text: string): string {
  return text.replace(GREEK_RE, (m, name: string) => GREEK[name] ?? m);
}

/** Inverse of greekify for LaTeX output: Greek letter → TeX command name. */
export function greekToTex(ch: string): string | null {
  const lower = GREEK_LOWER.indexOf(ch);
  if (lower >= 0) return GREEK_NAMES[lower] === "epsilon" ? "varepsilon" : GREEK_NAMES[lower];
  const upper = GREEK_UPPER.indexOf(ch);
  if (upper >= 0) {
    const n = GREEK_NAMES[upper];
    return n[0].toUpperCase() + n.slice(1);
  }
  return null;
}

export type LabelToken = { text: string; sub: boolean };

/**
 * Splits a label into display tokens: Greek shortcuts are replaced and `_` followed by digits
 * becomes a subscript (`q_0` → q, ₀). Adjacent tokens of the same kind are merged.
 */
export function renderTokens(label: string): LabelToken[] {
  const text = greekify(label);
  const tokens: LabelToken[] = [];
  const push = (t: string, sub: boolean) => {
    if (!t) return;
    const last = tokens[tokens.length - 1];
    if (last && last.sub === sub) last.text += t;
    else tokens.push({ text: t, sub });
  };
  const re = /_(\d+)/g;
  let i = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    push(text.slice(i, m.index), false);
    push(m[1], true);
    i = m.index + m[0].length;
  }
  push(text.slice(i), false);
  return tokens;
}

export function plainText(label: string): string {
  return renderTokens(label)
    .map((t) => t.text)
    .join("");
}

function normalizeSymbol(raw: string): string {
  const s = greekify(raw.trim());
  if (s === "" || s === EPSILON || s === "λ" || raw.trim() === "\\epsilon") return EPSILON;
  return s;
}

/** A transition label is a comma-separated symbol list; empty or `\epsilon` means an ε-move. */
export function parseSymbols(label: string): string[] {
  if (label.trim() === "") return [EPSILON];
  const out: string[] = [];
  for (const part of label.split(",")) {
    if (part.trim() === "") continue;
    const sym = normalizeSymbol(part);
    if (!out.includes(sym)) out.push(sym);
  }
  return out.length ? out : [EPSILON];
}

/**
 * Splits simulation input into symbols. With commas or whitespace the input is split on them;
 * otherwise the longest alphabet symbol is matched at each position (one character if none match).
 */
export function tokenizeInput(input: string, alphabet: string[]): string[] {
  const s = greekify(input);
  if (/[\s,]/.test(s.trim())) return s.split(/[\s,]+/).filter(Boolean);
  const syms = [...alphabet].sort((a, b) => b.length - a.length);
  const out: string[] = [];
  let i = 0;
  while (i < s.length) {
    const hit = syms.find((sym) => sym.length > 0 && s.startsWith(sym, i));
    if (hit) {
      out.push(hit);
      i += hit.length;
    } else {
      const ch = String.fromCodePoint(s.codePointAt(i)!);
      out.push(ch);
      i += ch.length;
    }
  }
  return out;
}

const NARROW = new Set("iljtf.,;:'|!()[]{} ");
const WIDE = new Set("mwMW");

/** Deterministic width estimate (px) used for label placement on screen and in exports. */
export function measureLabel(label: string, fontSize: number): { width: number; height: number } {
  let width = 0;
  for (const tok of renderTokens(label)) {
    const size = tok.sub ? fontSize * 0.72 : fontSize;
    for (const ch of tok.text) {
      let em = 0.56;
      if (NARROW.has(ch)) em = 0.3;
      else if (WIDE.has(ch)) em = 0.86;
      else if (/[A-Z0-9]/.test(ch)) em = 0.64;
      width += em * size;
    }
  }
  return { width, height: fontSize * 1.25 };
}
