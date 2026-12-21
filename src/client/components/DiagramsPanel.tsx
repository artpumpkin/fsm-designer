import { Copy, FileUp, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EXAMPLES } from "@core/examples";
import { cn } from "@/lib/cn";
import { duplicateDiagram, newDiagram, openDiagram, openExample, removeDiagram, renameDiagram, useEditor } from "@/lib/editor";
import { importFromFile } from "@/lib/files";
import { IconButton, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger, SectionTitle } from "./ui";

function ago(ts: number): string {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d < 30 ? `${d} d ago` : new Date(ts).toLocaleDateString();
}

export function DiagramsList({ onPick }: { onPick?: () => void }) {
  const diagrams = useEditor((s) => s.diagrams);
  const docId = useEditor((s) => s.docId);
  const origin = useEditor((s) => s.origin);
  const docName = useEditor((s) => s.doc.name);
  const [renaming, setRenaming] = useState<string | null>(null);

  const remove = (id: string, name: string) => {
    if (!confirm(`Delete “${name}”? This cannot be undone.`)) return;
    removeDiagram(id);
    toast(`Deleted “${name}”`);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-3 pb-2 pt-3">
        <SectionTitle
          action={
            <div className="flex gap-0.5">
              <IconButton label="Import JSON" onClick={importFromFile}>
                <FileUp className="size-4" />
              </IconButton>
              <IconButton
                label="New diagram"
                onClick={() => {
                  newDiagram();
                  onPick?.();
                }}
              >
                <Plus className="size-4" />
              </IconButton>
            </div>
          }
        >
          My diagrams
        </SectionTitle>
      </div>
      <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-2" aria-label="My diagrams">
        {origin !== "saved" && (
          <li>
            <div aria-current="true" className="flex items-center gap-2 rounded-xl bg-accent-soft px-2.5 py-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold text-accent">{docName}</div>
                <div className="text-[11.5px] text-fg-2">{origin === "new" ? "Not saved yet" : "Saved on first edit"}</div>
              </div>
            </div>
          </li>
        )}
        {diagrams.map((d) => (
          <li key={d.id} className="group relative">
            {renaming === d.id ? (
              <input
                autoFocus
                defaultValue={d.name}
                aria-label="Rename diagram"
                maxLength={120}
                className="h-12 w-full rounded-xl border border-accent bg-elev px-2.5 text-[13px] font-semibold text-fg outline-none ring-4 ring-accent-soft"
                onBlur={(e) => {
                  renameDiagram(d.id, e.target.value);
                  setRenaming(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                  if (e.key === "Escape") setRenaming(null);
                }}
              />
            ) : (
              <>
                <button
                  type="button"
                  aria-current={d.id === docId ? "true" : undefined}
                  onClick={() => {
                    if (d.id !== docId) openDiagram(d.id);
                    onPick?.();
                  }}
                  onDoubleClick={() => setRenaming(d.id)}
                  className={cn("flex w-full flex-col items-start rounded-xl px-2.5 py-2 pr-9 text-left transition", d.id === docId ? "bg-accent-soft" : "hover:bg-sunken")}
                >
                  <span className={cn("w-full truncate text-[13px] font-semibold", d.id === docId ? "text-accent" : "text-fg")}>{d.id === docId ? docName : d.name}</span>
                  <span className={cn("text-[11.5px]", d.id === docId ? "text-fg-2" : "text-fg-3")}>{ago(d.updatedAt)}</span>
                </button>
                <div className="absolute right-1 top-1/2 -translate-y-1/2 opacity-100 transition group-focus-within:opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                  <Menu>
                    <MenuTrigger asChild>
                      <button type="button" aria-label={`Options for ${d.name}`} className="grid size-7 place-items-center rounded-lg text-fg-3 hover:bg-card hover:text-fg">
                        <MoreHorizontal className="size-4" />
                      </button>
                    </MenuTrigger>
                    <MenuContent>
                      <MenuItem icon={<Pencil />} onSelect={() => setRenaming(d.id)}>
                        Rename
                      </MenuItem>
                      <MenuItem icon={<Copy />} onSelect={() => duplicateDiagram(d.id)}>
                        Duplicate
                      </MenuItem>
                      <MenuSeparator />
                      <MenuItem icon={<Trash2 />} danger onSelect={() => remove(d.id, d.name)}>
                        Delete
                      </MenuItem>
                    </MenuContent>
                  </Menu>
                </div>
              </>
            )}
          </li>
        ))}
        {!diagrams.length && origin === "saved" && <li className="px-2.5 py-3 text-[12.5px] text-fg-3">No diagrams yet.</li>}
      </ul>
      <div className="border-t border-line px-3 pb-3 pt-3">
        <SectionTitle>Examples</SectionTitle>
        <ul className="space-y-0.5">
          {EXAMPLES.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => {
                  openExample(e.id);
                  onPick?.();
                }}
                aria-description={e.description}
                className="w-full truncate rounded-lg px-2 py-1.5 text-left text-[12.5px] font-medium text-fg-2 transition hover:bg-sunken hover:text-fg"
              >
                {e.title}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function DiagramsPanel() {
  return (
    <aside aria-label="My diagrams" className="flex w-60 shrink-0 flex-col border-r border-line bg-elev">
      <DiagramsList />
    </aside>
  );
}
