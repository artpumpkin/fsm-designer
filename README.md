# FSM Designer

Free finite state machine editor that runs entirely in the browser, live at **https://fsm.lachkar.me**. No account, no backend, no cookies: diagrams stay in `localStorage` and share links carry the diagram inside the URL. Inspired by Evan Wallace's [Finite State Machine Designer](https://madebyevan.com/fsm/), written from scratch.

- **Canvas**: double-click to add a state, shift-drag to connect, select and type to label (`q_0` subscripts, `\alpha` Greek letters, comma-separated symbols, empty or `\epsilon` for ε). Drag arrows to bend them, loops to move them around a state, and the start arrow to any 45° side. Box select, copy/paste/duplicate, undo/redo, infinite canvas with zoom, dot grid, snapping and alignment guides. Works with touch (tools, long-press menus, pinch zoom).
- **Panels**: Properties (state and transition editing, document checks), Simulate (run, step, play at three speeds, highlighted active set with ε-closure, batch tests with expected results), Table (live transition table, also the screen-reader view of the diagram).
- **Checks**: missing start state, unreachable states, missing DFA moves, nondeterminism, duplicate symbols, no accepting state. The status bar classifies the automaton as DFA, NFA or ε-NFA.
- **Files**: autosave, a "My diagrams" list, JSON import/export (validated), share links (`#d=` + deflate + base64url), and exports to PNG (1×/2×/4×, white or transparent, font embedded), SVG, LaTeX (TikZ `automata` library) and JSON. Exports always use the light theme and are cropped to the diagram.
- **App**: command palette (⌘K), shortcuts sheet (?), light/dark/system theme, six examples, installable PWA that works offline.

## Stack

Vite + React 19, Tailwind v4 (CSS-variable tokens), Radix, lucide, sonner, zod (mini), fflate · TypeScript strict, Vitest · static files behind Caddy.

`src/core` is framework-free and fully unit-tested: document model, geometry (arcs, loops, label placement), automaton semantics (ε-closure, NFA simulation, classification, validation), patch-based undo history, serialization and exporters. `src/client` is the React UI, one store with command-based undo, rendering SVG.

## Develop

Use Node.js 24 or newer and pnpm 10.

```bash
pnpm install
pnpm dev         # http://localhost:5175
pnpm test        # core: geometry, semantics, history, serialization, exporter snapshots
pnpm typecheck
pnpm build       # dist/, plus the service worker
pnpm preview     # serve dist/ on :4175
pnpm icons       # regenerate PWA icons and public/og-image.png after changing the logo
```

Startup JavaScript is about 170 KB gzipped; dialogs, exporters and the Simulate/Table tabs load on demand and are prefetched when the browser is idle.

## Hosting

Serve the contents of `dist/` at the root of a static HTTPS site. Configure your host to serve index.html for app routes. Replace the canonical URL and social metadata for your own deployment.

## License

MIT © Salah-Eddine Lachkar. Third-party dependencies and fonts retain their own licenses.
