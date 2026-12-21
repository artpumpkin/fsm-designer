import { Tooltip } from "radix-ui";
import { lazy, Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Canvas } from "./components/Canvas";
import { DiagramsPanel } from "./components/DiagramsPanel";
import { HintOverlay } from "./components/HintOverlay";
import { prefetchPanelTabs, RightPanel } from "./components/RightPanel";
import { StatusBar } from "./components/StatusBar";
import { ToolRail, FloatingToolbar } from "./components/ToolRail";
import { TopBar } from "./components/TopBar";
import { flushSave, initDocument, useEditor, type DialogName } from "./lib/editor";
import { useShortcuts } from "./lib/shortcuts";

// Dialogs, the exporters and the PNG rasterizer stay out of the startup bundle: they load
// on first use, and are prefetched once the browser is idle so they still open instantly.
const loadDialogs = () => import("./components/Dialogs");
const loadExport = () => import("./components/ExportDialog");
const CommandPalette = lazy(() => loadDialogs().then((m) => ({ default: m.CommandPalette })));
const ShortcutsDialog = lazy(() => loadDialogs().then((m) => ({ default: m.ShortcutsDialog })));
const ShareDialog = lazy(() => loadDialogs().then((m) => ({ default: m.ShareDialog })));
const AboutDialog = lazy(() => loadDialogs().then((m) => ({ default: m.AboutDialog })));
const MobileSheets = lazy(() => loadDialogs().then((m) => ({ default: m.MobileSheets })));
const ExportDialog = lazy(() => loadExport().then((m) => ({ default: m.ExportDialog })));

function prefetchOnIdle() {
  const run = () => {
    void loadDialogs();
    void loadExport();
    prefetchPanelTabs();
  };
  if ("requestIdleCallback" in window) requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 2000);
}

/** Mounts a lazy dialog the first time one of `names` opens, then keeps it for its close animation. */
function OnDemand({ names, children }: { names: DialogName[]; children: ReactNode }) {
  const open = useEditor((s) => names.includes(s.dialog));
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (open) setSeen(true);
  }, [open]);
  return open || seen ? <Suspense fallback={null}>{children}</Suspense> : null;
}

function useMedia(query: string): boolean {
  const [mq] = useState(() => window.matchMedia(query));
  return useSyncExternalStore(
    (cb) => {
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => mq.matches,
  );
}

export function App() {
  const mobile = useMedia("(max-width: 767px)");
  const coarse = useMedia("(pointer: coarse)");
  const leftOpen = useEditor((s) => s.prefs.leftOpen);
  const rightOpen = useEditor((s) => s.prefs.rightOpen);
  useShortcuts();

  useEffect(() => {
    initDocument();
    document.documentElement.classList.add("app-ready");
    prefetchOnIdle();
    const onHide = () => flushSave();
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);

  return (
    <Tooltip.Provider delayDuration={400} skipDelayDuration={200}>
      <div className="flex h-dvh flex-col">
        <TopBar mobile={mobile} />
        <div className="flex min-h-0 flex-1">
          {!mobile && <ToolRail />}
          {!mobile && leftOpen && <DiagramsPanel />}
          <main className="relative min-w-0 flex-1" aria-label="Diagram editor">
            <h1 className="sr-only">FSM Designer</h1>
            <Canvas />
            <HintOverlay touch={coarse} />
            {mobile && <FloatingToolbar />}
          </main>
          {!mobile && rightOpen && <RightPanel />}
        </div>
        {!mobile && <StatusBar />}
      </div>
      <OnDemand names={["palette"]}>
        <CommandPalette />
      </OnDemand>
      <OnDemand names={["shortcuts"]}>
        <ShortcutsDialog />
      </OnDemand>
      <OnDemand names={["export"]}>
        <ExportDialog />
      </OnDemand>
      <OnDemand names={["share"]}>
        <ShareDialog />
      </OnDemand>
      <OnDemand names={["about"]}>
        <AboutDialog />
      </OnDemand>
      {mobile && (
        <OnDemand names={["panel", "diagrams"]}>
          <MobileSheets />
        </OnDemand>
      )}
    </Tooltip.Provider>
  );
}
