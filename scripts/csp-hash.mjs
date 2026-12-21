// Prints the CSP source for each executable inline <script> in an HTML file, e.g.
//   node scripts/csp-hash.mjs dist/index.html   →   'sha256-…'
// With --check <caddyfile>, exits non-zero unless every hash appears in that file.
import { createHash } from "node:crypto";
import fs from "node:fs";

const [file = "dist/index.html", flag, caddyfile] = process.argv.slice(2);
const html = fs.readFileSync(file, "utf8");
const hashes = [...html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)]
  .filter(([, attrs = ""]) => !/\bsrc=/.test(attrs) && !/type="application\/ld\+json"/.test(attrs))
  .map(([, , body]) => `'sha256-${createHash("sha256").update(body).digest("base64")}'`);

if (flag === "--check") {
  const csp = fs.readFileSync(caddyfile, "utf8");
  const missing = hashes.filter((h) => !csp.includes(h));
  if (missing.length) {
    console.error(`Inline script hash missing from ${caddyfile}: ${missing.join(" ")}\nUpdate script-src there (run: node scripts/csp-hash.mjs ${file}).`);
    process.exit(1);
  }
  console.log(`CSP covers ${hashes.length} inline script(s).`);
} else console.log(hashes.join(" "));
