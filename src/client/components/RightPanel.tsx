import { Tabs } from "radix-ui";
import { lazy, Suspense } from "react";
import { setPrefs, useEditor, type PanelTab } from "@/lib/editor";
import { PropertiesTab } from "./PropertiesTab";

// Properties is the default tab; the other two load on first open (or when the app is idle).
const loadSimulate = () => import("./SimulateTab");
const loadTable = () => import("./TableTab");
const SimulateTab = lazy(() => loadSimulate().then((m) => ({ default: m.SimulateTab })));
const TableTab = lazy(() => loadTable().then((m) => ({ default: m.TableTab })));

export function prefetchPanelTabs() {
  void loadSimulate();
  void loadTable();
}

const TABS: { id: PanelTab; label: string }[] = [
  { id: "properties", label: "Properties" },
  { id: "simulate", label: "Simulate" },
  { id: "table", label: "Table" },
];

export function PanelTabs({ className }: { className?: string }) {
  const tab = useEditor((s) => s.prefs.tab);
  return (
    <Tabs.Root value={tab} onValueChange={(v) => setPrefs({ tab: v as PanelTab })} className={className ?? "flex min-h-0 flex-1 flex-col"}>
      <Tabs.List aria-label="Panel" className="mx-3 mt-3 flex shrink-0 rounded-xl bg-sunken p-0.5">
        {TABS.map((t) => (
          <Tabs.Trigger
            key={t.id}
            value={t.id}
            className="h-7 flex-1 rounded-[10px] text-[12.5px] font-semibold text-fg-3 transition hover:text-fg-2 data-[state=active]:bg-card data-[state=active]:text-fg data-[state=active]:shadow-card"
          >
            {t.label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      <Tabs.Content value="properties" className="min-h-0 flex-1 overflow-y-auto p-4 outline-none">
        <PropertiesTab />
      </Tabs.Content>
      <Tabs.Content value="simulate" className="min-h-0 flex-1 overflow-y-auto p-4 outline-none">
        <Suspense fallback={null}>
          <SimulateTab />
        </Suspense>
      </Tabs.Content>
      <Tabs.Content value="table" className="min-h-0 flex-1 overflow-y-auto p-4 outline-none">
        <Suspense fallback={null}>
          <TableTab />
        </Suspense>
      </Tabs.Content>
    </Tabs.Root>
  );
}

export function RightPanel() {
  return (
    <aside aria-label="Side panel" className="flex w-[300px] shrink-0 flex-col border-l border-line bg-elev">
      <PanelTabs />
    </aside>
  );
}
