import {
  LABEL_FONT,
  arrowPoints,
  docBounds,
  startArrowGeometry,
  stateFontSize,
  transitionGeometry,
  transitionLabelBox,
} from "../geometry";
import { renderTokens } from "../labels";
import { ACCEPT_INSET, STATE_RADIUS, type Doc } from "../model";

export const EXPORT_FONT = "'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', Helvetica, Arial, sans-serif";

export type SvgTheme = { ink: string; fill: string; background: string };
export const LIGHT_THEME: SvgTheme = { ink: "#1d1a2e", fill: "#ffffff", background: "#ffffff" };

export type SvgOptions = {
  /** Solid background colour, or null for transparent. */
  background?: string | null;
  padding?: number;
  theme?: SvgTheme;
  /** Optional @font-face CSS embedded in the SVG (used for PNG rendering). */
  fontCss?: string;
};

const f = (n: number) => +n.toFixed(2);

export function escapeXml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function labelTspans(label: string): string {
  return renderTokens(label)
    .map((t) => (t.sub ? `<tspan font-size="72%" dy="0.32em">${escapeXml(t.text)}</tspan><tspan dy="-0.32em">​</tspan>` : escapeXml(t.text)))
    .join("");
}

/** Standalone SVG of the diagram, cropped to its bounds, always in the light theme. */
export function exportSVG(doc: Doc, opts: SvgOptions = {}): { svg: string; width: number; height: number } {
  const theme = opts.theme ?? LIGHT_THEME;
  const pad = opts.padding ?? 24;
  const b = docBounds(doc) ?? { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  const x0 = Math.floor(b.minX - pad);
  const y0 = Math.floor(b.minY - pad);
  const width = Math.ceil(b.maxX + pad) - x0;
  const height = Math.ceil(b.maxY + pad) - y0;
  const parts: string[] = [];
  const bg = opts.background === undefined ? null : opts.background;

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x0} ${y0} ${width} ${height}" font-family="${EXPORT_FONT}">`,
  );
  if (opts.fontCss) parts.push(`<style>${opts.fontCss}</style>`);
  if (bg) parts.push(`<rect x="${x0}" y="${y0}" width="${width}" height="${height}" fill="${escapeXml(bg)}"/>`);

  const stroke = `fill="none" stroke="${theme.ink}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"`;
  const start = startArrowGeometry(doc);
  if (start) {
    parts.push(`<path d="${start.d}" ${stroke}/>`);
    parts.push(`<polygon points="${arrowPoints(start.tip, start.tipDir)}" fill="${theme.ink}"/>`);
  }

  for (const t of doc.transitions) {
    const g = transitionGeometry(doc, t);
    if (!g) continue;
    parts.push(`<path d="${g.d}" ${stroke}/>`);
    parts.push(`<polygon points="${arrowPoints(g.tip, g.tipDir)}" fill="${theme.ink}"/>`);
    if (t.label.trim()) {
      const box = transitionLabelBox(g, t.label, t.labelOffset);
      parts.push(
        `<text x="${f(box.cx)}" y="${f(box.cy)}" font-size="${LABEL_FONT}" text-anchor="middle" dominant-baseline="central" fill="${theme.ink}">${labelTspans(t.label)}</text>`,
      );
    }
  }

  for (const s of doc.states) {
    parts.push(`<circle cx="${f(s.x)}" cy="${f(s.y)}" r="${STATE_RADIUS}" fill="${theme.fill}" stroke="${theme.ink}" stroke-width="1.5"/>`);
    if (s.accepting) parts.push(`<circle cx="${f(s.x)}" cy="${f(s.y)}" r="${STATE_RADIUS - ACCEPT_INSET}" ${stroke}/>`);
    if (s.label.trim()) {
      parts.push(
        `<text x="${f(s.x)}" y="${f(s.y)}" font-size="${f(stateFontSize(s.label))}" text-anchor="middle" dominant-baseline="central" fill="${theme.ink}">${labelTspans(s.label)}</text>`,
      );
    }
  }
  parts.push("</svg>");
  return { svg: parts.join("\n"), width, height };
}
