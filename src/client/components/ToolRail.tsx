import { Circle, FolderOpen, Hand, MousePointer2, MoveUpRight, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/cn";
import { openDialog, setPrefs, setTool, useEditor, type Tool } from "@/lib/editor";
import { IconButton } from "./ui";

export const TOOLS: { id: Tool; label: string; key: string; icon: typeof Circle; hint: string }[] = [
  { id: "select", label: "Select", key: "V", icon: MousePointer2, hint: "Select and move" },
  { id: "state", label: "State", key: "S", icon: Circle, hint: "Click to add a state" },
  { id: "transition", label: "Transition", key: "T", icon: MoveUpRight, hint: "Drag between states" },
  { id: "pan", label: "Pan", key: "H", icon: Hand, hint: "Drag to move the view" },
];

export function ToolRail() {
  const tool = useEditor((s) => s.tool);
  const leftOpen = useEditor((s) => s.prefs.leftOpen);
  return (
    <nav aria-label="Tools" className="flex w-12 shrink-0 flex-col items-center gap-1 border-r border-line bg-elev py-2">
      <div role="toolbar" aria-orientation="vertical" aria-label="Drawing tools" className="flex flex-col gap-1">
        {TOOLS.map((t) => (
          <IconButton key={t.id} label={`${t.label} tool – ${t.hint}`} shortcut={t.key} side="right" size="icon" active={tool === t.id} onClick={() => setTool(t.id)}>
            <t.icon className="size-[18px]" strokeWidth={t.id === "state" ? 2 : 1.9} />
          </IconButton>
        ))}
      </div>
      <div className="flex-1" />
      <IconButton label={leftOpen ? "Hide My diagrams" : "Show My diagrams"} side="right" size="icon" active={leftOpen} onClick={() => setPrefs({ leftOpen: !leftOpen })}>
        <FolderOpen className="size-[18px]" />
      </IconButton>
    </nav>
  );
}

export function FloatingToolbar() {
  const tool = useEditor((s) => s.tool);
  return (
    <div className="pb-safe pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center px-3">
      <div role="toolbar" aria-label="Drawing tools" className="glass pointer-events-auto flex items-center gap-1 rounded-2xl border border-line p-1 shadow-pop">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-label={`${t.label} tool`}
            aria-pressed={tool === t.id}
            onClick={() => setTool(t.id)}
            className={cn("grid size-11 place-items-center rounded-xl text-fg-2 transition", tool === t.id ? "bg-accent text-accent-fg" : "active:bg-sunken")}
          >
            <t.icon className="size-5" />
          </button>
        ))}
        <div className="mx-0.5 h-6 w-px bg-line" />
        <button type="button" aria-label="Open panel: properties, simulate, table" onClick={() => openDialog("panel")} className="grid size-11 place-items-center rounded-xl text-fg-2 active:bg-sunken">
          <SlidersHorizontal className="size-5" />
        </button>
      </div>
    </div>
  );
}
