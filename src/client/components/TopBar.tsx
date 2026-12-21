import { ChevronDown, CircleHelp, Download, FilePlus2, FileUp, Info, Keyboard, Link2, Menu as MenuIcon, Monitor, Moon, PanelLeft, PanelRight, Redo2, Search, Share2, Sun, Undo2 } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { EXAMPLES } from "@core/examples";
import { MOD, SHIFT } from "@/lib/commands";
import { cn } from "@/lib/cn";
import { newDiagram, openDialog, openExample, redo, renameDiagram, setPrefs, undo, useEditor, zoomBy, zoomTo, zoomToFit, commit, getState } from "@/lib/editor";
import { importFromFile } from "@/lib/files";
import { useTheme } from "@/lib/theme";
import { Button, IconButton, Menu, MenuCheck, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "./ui";

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <circle cx="8.6" cy="16" r="4.2" fill="none" stroke="var(--accent-fg)" strokeWidth="1.8" />
      <circle cx="23.4" cy="16" r="4.2" fill="none" stroke="var(--accent-fg)" strokeWidth="1.8" />
      <circle cx="23.4" cy="16" r="1.9" fill="none" stroke="var(--accent-fg)" strokeWidth="1.5" />
      <path d="M12.8 16H17.1" fill="none" stroke="var(--accent-fg)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M15.8 14.5L17.4 16L15.8 17.5" fill="none" stroke="var(--accent-fg)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DocName() {
  const name = useEditor((s) => s.doc.name);
  const docId = useEditor((s) => s.docId);
  const origin = useEditor((s) => s.origin);
  const [value, setValue] = useState(name);
  const [focused, setFocused] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!focused) setValue(name);
  }, [name, focused]);
  const save = () => {
    const v = value.trim() || "Untitled";
    if (v === name) return;
    if (docId) renameDiagram(docId, v);
    else commit({ ...getState().doc, name: v }, "Rename");
  };
  const status = origin === "shared" ? "Shared copy · not saved" : origin === "example" ? "Example · not saved" : origin === "new" ? "New · not saved" : "Saved in this browser";
  return (
    <div className="flex min-w-0 items-center gap-2">
      <input
        ref={ref}
        value={value}
        aria-label="Diagram name"
        maxLength={120}
        onChange={(e) => setValue(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          save();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") ref.current?.blur();
          if (e.key === "Escape") {
            setValue(name);
            setTimeout(() => ref.current?.blur());
          }
        }}
        style={{ width: `${Math.min(28, Math.max(6, value.length + 1))}ch` }}
        className="h-8 min-w-0 truncate rounded-lg border border-transparent bg-transparent px-2 text-[14px] font-semibold text-fg outline-none transition hover:border-line focus:border-accent focus:bg-elev focus:ring-4 focus:ring-accent-soft"
      />
      <span className={cn("hidden whitespace-nowrap text-[12px] lg:inline", origin === "saved" ? "text-fg-3" : "text-warn")}>{status}</span>
    </div>
  );
}

function ThemeButton() {
  const { pref, setTheme } = useTheme();
  const next = pref === "system" ? "light" : pref === "light" ? "dark" : "system";
  const Icon = pref === "system" ? Monitor : pref === "light" ? Sun : Moon;
  return (
    <IconButton label={`Theme: ${pref === "system" ? "system" : pref} (switch to ${next})`} onClick={() => setTheme(next)}>
      <Icon className="size-[17px]" />
    </IconButton>
  );
}

function ZoomMenu() {
  const zoom = useEditor((s) => s.viewport.zoom);
  const prefs = useEditor((s) => s.prefs);
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="ghost" size="sm" className="num w-[74px] justify-between px-2 text-fg-2" aria-label={`Zoom ${Math.round(zoom * 100)}%, view options`}>
          {Math.round(zoom * 100)}%
          <ChevronDown className="size-3.5 opacity-60" />
        </Button>
      </MenuTrigger>
      <MenuContent>
        <MenuItem onSelect={() => zoomBy(1.25)} shortcut={`${MOD}+`}>
          Zoom in
        </MenuItem>
        <MenuItem onSelect={() => zoomBy(0.8)} shortcut={`${MOD}−`}>
          Zoom out
        </MenuItem>
        <MenuItem onSelect={() => zoomTo(1)} shortcut={`${MOD}0`}>
          Zoom to 100%
        </MenuItem>
        <MenuItem onSelect={() => zoomToFit()} shortcut={`${SHIFT}1`}>
          Zoom to fit
        </MenuItem>
        <MenuSeparator />
        <MenuLabel>View</MenuLabel>
        <MenuCheck checked={prefs.grid} onCheckedChange={(v) => setPrefs({ grid: v })}>
          Dot grid
        </MenuCheck>
        <MenuCheck checked={prefs.snap} onCheckedChange={(v) => setPrefs({ snap: v })}>
          Snap to grid
        </MenuCheck>
        <MenuCheck checked={prefs.guides} onCheckedChange={(v) => setPrefs({ guides: v })}>
          Alignment guides
        </MenuCheck>
      </MenuContent>
    </Menu>
  );
}

function MainMenu({ mobile }: { mobile: boolean }) {
  return (
    <Menu>
      <MenuTrigger asChild>
        <button type="button" aria-label="Main menu" className="flex items-center gap-1.5 rounded-xl p-1 pr-1.5 transition hover:bg-sunken">
          <Logo className="size-7" />
          <ChevronDown className="size-3.5 text-fg-3" />
        </button>
      </MenuTrigger>
      <MenuContent align="start" className="min-w-56">
        <MenuItem icon={<FilePlus2 />} onSelect={newDiagram}>
          New diagram
        </MenuItem>
        {mobile && (
          <MenuItem icon={<PanelLeft />} onSelect={() => openDialog("diagrams")}>
            My diagrams
          </MenuItem>
        )}
        <DropdownMenu.Sub>
          <DropdownMenu.SubTrigger className="flex h-8 cursor-pointer select-none items-center gap-2.5 rounded-lg px-2 text-[13px] font-medium text-fg-2 outline-none data-[highlighted]:bg-sunken data-[state=open]:bg-sunken">
            <span className="grid size-4 place-items-center text-fg-3">
              <Search className="size-4" />
            </span>
            <span className="flex-1">Examples</span>
            <ChevronDown className="size-3.5 -rotate-90 text-fg-3" />
          </DropdownMenu.SubTrigger>
          <DropdownMenu.Portal>
            <DropdownMenu.SubContent sideOffset={6} className="z-50 min-w-56 rounded-2xl border border-line bg-elev p-1.5 shadow-pop data-[state=open]:animate-[menuIn_.14s_ease]">
              {EXAMPLES.map((e) => (
                <MenuItem key={e.id} onSelect={() => openExample(e.id)}>
                  {e.title}
                </MenuItem>
              ))}
            </DropdownMenu.SubContent>
          </DropdownMenu.Portal>
        </DropdownMenu.Sub>
        <MenuItem icon={<FileUp />} onSelect={importFromFile} shortcut={`${MOD}O`}>
          Import JSON…
        </MenuItem>
        <MenuSeparator />
        <MenuItem icon={<Download />} onSelect={() => openDialog("export")} shortcut={`${MOD}E`}>
          Export…
        </MenuItem>
        <MenuItem icon={<Link2 />} onSelect={() => openDialog("share")}>
          Share link…
        </MenuItem>
        <MenuSeparator />
        <MenuItem icon={<Search />} onSelect={() => openDialog("palette")} shortcut={`${MOD}K`}>
          Command palette
        </MenuItem>
        <MenuItem icon={<Keyboard />} onSelect={() => openDialog("shortcuts")} shortcut="?">
          Keyboard shortcuts
        </MenuItem>
        <MenuItem icon={<Info />} onSelect={() => openDialog("about")}>
          About
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

export function TopBar({ mobile }: { mobile: boolean }) {
  const canUndo = useEditor((s) => s.canUndo);
  const canRedo = useEditor((s) => s.canRedo);
  const rightOpen = useEditor((s) => s.prefs.rightOpen);

  return (
    <header className="pt-safe relative z-20 flex h-12 shrink-0 items-center gap-1 border-b border-line bg-elev px-2 sm:gap-2 sm:px-3">
      <MainMenu mobile={mobile} />
      <div className="mx-1 h-5 w-px bg-line max-sm:hidden" />
      <DocName />
      <div className="flex-1" />
      <IconButton label="Undo" shortcut={`${MOD}Z`} onClick={undo} disabled={!canUndo}>
        <Undo2 className="size-[17px]" />
      </IconButton>
      <IconButton label="Redo" shortcut={`${SHIFT}${MOD}Z`} onClick={redo} disabled={!canRedo}>
        <Redo2 className="size-[17px]" />
      </IconButton>
      {!mobile && (
        <>
          <div className="mx-1 h-5 w-px bg-line" />
          <ZoomMenu />
          <div className="mx-1 h-5 w-px bg-line" />
          <Button variant="secondary" size="sm" onClick={() => openDialog("share")}>
            <Share2 className="size-[15px]" />
            Share
          </Button>
          <Button size="sm" onClick={() => openDialog("export")}>
            <Download className="size-[15px]" />
            Export
          </Button>
          <ThemeButton />
          <IconButton label="Keyboard shortcuts and help" shortcut="?" onClick={() => openDialog("shortcuts")}>
            <CircleHelp className="size-[17px]" />
          </IconButton>
          <IconButton label={rightOpen ? "Hide side panel" : "Show side panel"} shortcut={`${MOD}\\`} active={rightOpen} onClick={() => setPrefs({ rightOpen: !rightOpen })}>
            <PanelRight className="size-[17px]" />
          </IconButton>
        </>
      )}
      {mobile && (
        <Menu>
          <MenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="More">
              <MenuIcon className="size-[18px]" />
            </Button>
          </MenuTrigger>
          <MobileMoreMenu />
        </Menu>
      )}
    </header>
  );
}

function MobileMoreMenu() {
  const { pref, setTheme } = useTheme();
  return (
    <MenuContent>
      <MenuItem icon={<Share2 />} onSelect={() => openDialog("share")}>
        Share link
      </MenuItem>
      <MenuItem icon={<Download />} onSelect={() => openDialog("export")}>
        Export
      </MenuItem>
      <MenuItem onSelect={() => zoomToFit()}>Zoom to fit</MenuItem>
      <MenuSeparator />
      <MenuLabel>Theme</MenuLabel>
      {(["system", "light", "dark"] as const).map((t) => (
        <MenuCheck key={t} checked={pref === t} onCheckedChange={() => setTheme(t)}>
          {t === "system" ? "Follow system" : t === "light" ? "Light" : "Dark"}
        </MenuCheck>
      ))}
      <MenuSeparator />
      <MenuItem icon={<Info />} onSelect={() => openDialog("about")}>
        About
      </MenuItem>
    </MenuContent>
  );
}
