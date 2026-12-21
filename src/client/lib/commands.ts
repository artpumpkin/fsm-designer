import { EXAMPLES } from "@core/examples";
import {
  copySelection,
  deleteSelection,
  duplicate,
  getState,
  newDiagram,
  openDialog,
  openExample,
  paste,
  redo,
  selectAll,
  setPrefs,
  setTool,
  undo,
  zoomBy,
  zoomTo,
  zoomToFit,
} from "./editor";
import { importFromFile } from "./files";
import { setTheme } from "./theme";

export const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
export const MOD = isMac ? "⌘" : "Ctrl+";
export const SHIFT = isMac ? "⇧" : "Shift+";

export type Command = { id: string; title: string; group: string; keys?: string; run: () => void; keywords?: string };

export function commands(): Command[] {
  const s = getState();
  return [
    { id: "tool.select", title: "Select tool", group: "Tools", keys: "V", run: () => setTool("select") },
    { id: "tool.state", title: "State tool", group: "Tools", keys: "S", run: () => setTool("state"), keywords: "add node circle" },
    { id: "tool.transition", title: "Transition tool", group: "Tools", keys: "T", run: () => setTool("transition"), keywords: "arrow edge connect" },
    { id: "tool.pan", title: "Pan tool", group: "Tools", keys: "H", run: () => setTool("pan"), keywords: "hand move view" },
    { id: "edit.undo", title: "Undo", group: "Edit", keys: `${MOD}Z`, run: undo },
    { id: "edit.redo", title: "Redo", group: "Edit", keys: `${SHIFT}${MOD}Z`, run: redo },
    { id: "edit.copy", title: "Copy", group: "Edit", keys: `${MOD}C`, run: () => copySelection() },
    { id: "edit.paste", title: "Paste", group: "Edit", keys: `${MOD}V`, run: paste },
    { id: "edit.duplicate", title: "Duplicate", group: "Edit", keys: `${MOD}D`, run: duplicate },
    { id: "edit.selectAll", title: "Select all", group: "Edit", keys: `${MOD}A`, run: selectAll },
    { id: "edit.delete", title: "Delete selection", group: "Edit", keys: "⌫", run: deleteSelection },
    { id: "view.fit", title: "Zoom to fit", group: "View", keys: `${SHIFT}1`, run: () => zoomToFit() },
    { id: "view.100", title: "Zoom to 100%", group: "View", keys: `${MOD}0`, run: () => zoomTo(1) },
    { id: "view.in", title: "Zoom in", group: "View", keys: `${MOD}+`, run: () => zoomBy(1.25) },
    { id: "view.out", title: "Zoom out", group: "View", keys: `${MOD}−`, run: () => zoomBy(0.8) },
    { id: "view.grid", title: s.prefs.grid ? "Hide dot grid" : "Show dot grid", group: "View", run: () => setPrefs({ grid: !getState().prefs.grid }) },
    { id: "view.snap", title: s.prefs.snap ? "Turn off snap to grid" : "Turn on snap to grid", group: "View", run: () => setPrefs({ snap: !getState().prefs.snap }) },
    { id: "view.guides", title: s.prefs.guides ? "Turn off alignment guides" : "Turn on alignment guides", group: "View", run: () => setPrefs({ guides: !getState().prefs.guides }) },
    { id: "view.panel", title: s.prefs.rightOpen ? "Hide side panel" : "Show side panel", group: "View", keys: `${MOD}\\`, run: () => setPrefs({ rightOpen: !getState().prefs.rightOpen }) },
    { id: "view.diagrams", title: s.prefs.leftOpen ? "Hide My diagrams" : "Show My diagrams", group: "View", run: () => setPrefs({ leftOpen: !getState().prefs.leftOpen }) },
    { id: "panel.simulate", title: "Simulate input", group: "Automaton", run: () => setPrefs({ tab: "simulate", rightOpen: true }), keywords: "run test string" },
    { id: "panel.table", title: "Show transition table", group: "Automaton", run: () => setPrefs({ tab: "table", rightOpen: true }) },
    { id: "file.new", title: "New diagram", group: "File", run: newDiagram },
    { id: "file.export", title: "Export…", group: "File", keys: `${MOD}E`, run: () => openDialog("export"), keywords: "png svg latex tikz json download" },
    { id: "file.share", title: "Share link…", group: "File", run: () => openDialog("share") },
    { id: "file.import", title: "Import JSON…", group: "File", keys: `${MOD}O`, run: importFromFile, keywords: "open load file" },
    ...EXAMPLES.map((e) => ({ id: `example.${e.id}`, title: `Example: ${e.title}`, group: "Examples", run: () => openExample(e.id) })),
    { id: "theme.light", title: "Theme: light", group: "Preferences", run: () => setTheme("light") },
    { id: "theme.dark", title: "Theme: dark", group: "Preferences", run: () => setTheme("dark") },
    { id: "theme.system", title: "Theme: follow system", group: "Preferences", run: () => setTheme("system") },
    { id: "help.shortcuts", title: "Keyboard shortcuts", group: "Help", keys: "?", run: () => openDialog("shortcuts") },
    { id: "help.about", title: "About FSM Designer", group: "Help", run: () => openDialog("about") },
  ];
}
