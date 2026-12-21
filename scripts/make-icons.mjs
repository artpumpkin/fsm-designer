// Generates the PWA icons and the 1200×630 social image into public/.
// Run with `pnpm icons` after changing the logo or the examples.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { createServer } from "vite";

const ACCENT = "#6c4fb3";

// librsvg finds fonts through fontconfig: point it at the self-hosted Plus Jakarta Sans.
const fontDir = path.resolve("node_modules/@fontsource-variable/plus-jakarta-sans/files");
const fcFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "fsm-fc-")), "fonts.conf");
fs.writeFileSync(fcFile, `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><dir>${fontDir}</dir><include ignore_missing="yes">/etc/fonts/fonts.conf</include></fontconfig>`);
process.env.FONTCONFIG_FILE = fcFile;

// The logo on a 32-unit grid: a state, an arrow and an accepting state.
const glyph = (stroke) => `
  <circle cx="8.6" cy="16" r="4.2" fill="none" stroke="${stroke}" stroke-width="1.8"/>
  <circle cx="23.4" cy="16" r="4.2" fill="none" stroke="${stroke}" stroke-width="1.8"/>
  <circle cx="23.4" cy="16" r="1.9" fill="none" stroke="${stroke}" stroke-width="1.5"/>
  <path d="M12.8 16H17.1" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M15.8 14.5L17.4 16L15.8 17.5" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;

const icon = ({ rounded, scale }) => {
  const s = (512 / 32) * scale;
  const offset = (512 - 32 * s) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
    <rect width="512" height="512" ${rounded ? 'rx="144"' : ""} fill="${ACCENT}"/>
    <g transform="translate(${offset} ${offset}) scale(${s})">${glyph("#fff")}</g>
  </svg>`;
};

fs.mkdirSync("public/icons", { recursive: true });
const icons = [
  [icon({ rounded: true, scale: 0.84 }), 192, "public/icons/icon-192.png"],
  [icon({ rounded: true, scale: 0.84 }), 512, "public/icons/icon-512.png"],
  [icon({ rounded: false, scale: 0.78 }), 512, "public/icons/icon-maskable-512.png"],
  [icon({ rounded: false, scale: 0.92 }), 180, "public/icons/apple-touch-icon.png"],
];
for (const [svg, size, file] of icons) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(file);
  console.log("wrote", file);
}

// Social image: headline on the left, a real example rendered by the core exporter on the right.
const vite = await createServer({ logLevel: "silent", server: { middlewareMode: true }, appType: "custom" });
try {
  const { exportSVG } = await vite.ssrLoadModule("/src/core/export/svg.ts");
  const { EXAMPLES } = await vite.ssrLoadModule("/src/core/examples.ts");
  const example = EXAMPLES.find((e) => e.id === "ends-ab");
  const diagram = exportSVG(example.doc, { background: null, padding: 16 });

  const W = 1200;
  const H = 630;
  const card = { x: 620, y: 95, w: 520, h: 440 };
  const fit = Math.min((card.w - 64) / diagram.width, (card.h - 64) / diagram.height);
  const dw = Math.round(diagram.width * fit);
  const dh = Math.round(diagram.height * fit);
  const font = "Plus Jakarta Sans Variable, Plus Jakarta Sans, Helvetica, Arial, sans-serif";

  const base = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs>
      <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.5" fill="#ddd6e8"/></pattern>
      <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#28145a" flood-opacity="0.16"/></filter>
    </defs>
    <rect width="${W}" height="${H}" fill="#f6f4f9"/>
    <rect width="${W}" height="${H}" fill="url(#dots)" opacity="0.7"/>
    <g transform="translate(72 92)">
      <rect width="64" height="64" rx="18" fill="${ACCENT}"/>
      <g transform="scale(2)">${glyph("#fff")}</g>
      <text x="84" y="43" font-family="${font}" font-size="30" font-weight="700" fill="#1d1a2e">FSM Designer</text>
    </g>
    <text font-family="${font}" font-size="58" font-weight="800" fill="#1d1a2e" letter-spacing="-1.5">
      <tspan x="72" y="265">Draw and simulate</tspan>
      <tspan x="72" y="335">finite state</tspan>
      <tspan x="72" y="405">machines</tspan>
    </text>
    <text x="72" y="470" font-family="${font}" font-size="25" font-weight="500" fill="#4b4560">DFA, NFA and ε-NFA · step-by-step simulation</text>
    <text x="72" y="508" font-family="${font}" font-size="25" font-weight="500" fill="#4b4560">Export to PNG, SVG and LaTeX</text>
    <text x="72" y="566" font-family="${font}" font-size="22" font-weight="700" fill="${ACCENT}">Free · no sign-up · fsm.lachkar.me</text>
    <rect x="${card.x}" y="${card.y}" width="${card.w}" height="${card.h}" rx="28" fill="#fff" stroke="#e7e2ef" stroke-width="1.5" filter="url(#shadow)"/>
  </svg>`;

  const art = await sharp(Buffer.from(diagram.svg), { density: 72 * fit * 2 }).resize(dw, dh).png().toBuffer();
  await sharp(Buffer.from(base))
    .composite([{ input: art, left: Math.round(card.x + (card.w - dw) / 2), top: Math.round(card.y + (card.h - dh) / 2) }])
    .png({ compressionLevel: 9 })
    .toFile("public/og-image.png");
  console.log("wrote public/og-image.png");
} finally {
  await vite.close();
}
