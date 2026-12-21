import { X } from "lucide-react";
import { Dialog as RDialog, DropdownMenu, Switch as RSwitch, Tooltip as RTooltip } from "radix-ui";
import { forwardRef, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "soft";
type Size = "sm" | "md" | "icon" | "icon-sm";

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; active?: boolean }>(
  function Button({ className, variant = "primary", size = "md", active, type = "button", children, ...props }, ref) {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "relative inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-xl font-semibold transition-[background,color,box-shadow,transform] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45",
          size === "sm" && "h-8 px-3 text-[13px]",
          size === "md" && "h-9 px-3.5 text-[13.5px]",
          size === "icon" && "size-9",
          size === "icon-sm" && "size-8 rounded-lg",
          variant === "primary" && "bg-accent text-accent-fg shadow-[0_1px_0_rgb(255_255_255/0.18)_inset,0_6px_16px_-8px_var(--accent)] hover:bg-accent-hover",
          variant === "secondary" && "border border-line bg-card text-fg shadow-card hover:bg-card-hover",
          variant === "ghost" && "text-fg-2 hover:bg-sunken hover:text-fg",
          variant === "soft" && "bg-accent-soft text-accent hover:brightness-110",
          variant === "danger" && "bg-bad text-white hover:brightness-110",
          active && variant === "ghost" && "bg-accent-soft text-accent hover:bg-accent-soft hover:text-accent",
          className,
        )}
        {...props}
      >
        {children}
      </button>
    );
  },
);

export function Tooltip({ label, shortcut, children, side = "bottom" }: { label: ReactNode; shortcut?: string; children: ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <RTooltip.Root>
      <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
      <RTooltip.Portal>
        <RTooltip.Content
          side={side}
          sideOffset={6}
          className="z-[60] flex items-center gap-2 rounded-lg bg-fg px-2 py-1 text-[12px] font-semibold text-bg shadow-pop data-[state=delayed-open]:animate-[fadeIn_.12s_ease]"
        >
          {label}
          {shortcut && <span className="rounded bg-bg/15 px-1 text-[11px] font-bold opacity-80">{shortcut}</span>}
        </RTooltip.Content>
      </RTooltip.Portal>
    </RTooltip.Root>
  );
}

export const IconButton = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { label: string; shortcut?: string; active?: boolean; side?: "top" | "bottom" | "left" | "right"; size?: "icon" | "icon-sm" }
>(function IconButton({ label, shortcut, active, side, size = "icon-sm", className, children, ...props }, ref) {
  return (
    <Tooltip label={label} shortcut={shortcut} side={side}>
      <Button ref={ref} variant="ghost" size={size} active={active} aria-label={label} aria-pressed={active} className={className} {...props}>
        {children}
      </Button>
    </Tooltip>
  );
});

const fieldBase =
  "w-full rounded-xl border border-line bg-elev text-[14px] text-fg outline-none transition placeholder:text-fg-3 focus:border-accent focus:ring-4 focus:ring-accent-soft disabled:opacity-60";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(fieldBase, "h-9 px-3", className)} {...props} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn(fieldBase, "min-h-24 px-3 py-2 leading-relaxed", className)} {...props} />;
});

export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: (id: string) => ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-[12px] font-semibold text-fg-2">
        {label}
      </label>
      {children(id)}
      {hint ? <p className="text-[11.5px] leading-snug text-fg-3">{hint}</p> : null}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; title?: string }[];
  className?: string;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex rounded-xl bg-sunken p-0.5", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          title={o.title}
          onClick={() => onChange(o.value)}
          className={cn(
            "relative h-7 flex-1 whitespace-nowrap rounded-[10px] px-2.5 text-[12.5px] font-semibold transition",
            value === o.value ? "bg-card text-fg shadow-card" : "text-fg-3 hover:text-fg-2",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onCheckedChange, label, id }: { checked: boolean; onCheckedChange: (v: boolean) => void; label?: string; id?: string }) {
  return (
    <RSwitch.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      aria-label={label}
      className="relative h-5 w-9 shrink-0 rounded-full bg-line-strong transition-colors data-[state=checked]:bg-accent"
    >
      <RSwitch.Thumb className="block size-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
    </RSwitch.Root>
  );
}

export function SwitchRow({ label, checked, onCheckedChange, hint }: { label: ReactNode; checked: boolean; onCheckedChange: (v: boolean) => void; hint?: string }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <label htmlFor={id} className="min-w-0 text-[13px] font-medium text-fg-2">
        {label}
        {hint && <span className="block text-[11.5px] font-normal text-fg-3">{hint}</span>}
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

/** Centred dialog on desktop, bottom sheet on small screens. */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  wide,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <RDialog.Root open={open} onOpenChange={onOpenChange}>
      <RDialog.Portal>
        <RDialog.Overlay className="fixed inset-0 z-50 bg-[rgb(14_10_30/0.4)] backdrop-blur-[2px] data-[state=open]:animate-[fadeIn_.16s_ease]" />
        <RDialog.Content
          className={cn(
            "fixed z-50 flex max-h-[90dvh] flex-col border border-line bg-elev shadow-pop outline-none",
            "inset-x-0 bottom-0 rounded-t-3xl pb-safe data-[state=open]:animate-[sheetUp_.24s_cubic-bezier(.2,.9,.3,1)]",
            "sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-[min(92vw,30rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:pb-0 sm:data-[state=open]:animate-[popIn_.18s_cubic-bezier(.2,.9,.3,1)]",
            wide && "sm:w-[min(94vw,46rem)]",
          )}
        >
          <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-line-strong sm:hidden" />
          <div className="flex items-start justify-between gap-4 px-5 pb-1 pt-4 sm:px-6 sm:pt-5">
            <div className="min-w-0">
              <RDialog.Title className="text-[17px] font-bold tracking-tight text-fg">{title}</RDialog.Title>
              {description ? (
                <RDialog.Description className="mt-0.5 text-[13px] text-fg-3">{description}</RDialog.Description>
              ) : (
                <RDialog.Description className="sr-only">{title}</RDialog.Description>
              )}
            </div>
            <RDialog.Close className="-mr-2 -mt-1 grid size-8 shrink-0 place-items-center rounded-full text-fg-3 transition hover:bg-sunken hover:text-fg" aria-label="Close">
              <X className="size-[18px]" />
            </RDialog.Close>
          </div>
          <div className="overflow-y-auto px-5 pb-5 pt-2 sm:px-6 sm:pb-6">{children}</div>
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  );
}

export function Badge({ tone = "neutral", children, className }: { tone?: "neutral" | "good" | "warn" | "bad" | "accent"; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-semibold",
        tone === "neutral" && "bg-sunken text-fg-2",
        tone === "good" && "bg-good-soft text-good",
        tone === "warn" && "bg-warn-soft text-warn",
        tone === "bad" && "bg-bad-soft text-bad",
        tone === "accent" && "bg-accent-soft text-accent",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return <kbd className={cn("inline-grid h-5 min-w-5 place-items-center rounded-md border border-line bg-sunken px-1.5 font-sans text-[11px] font-semibold text-fg-3", className)}>{children}</kbd>;
}

export const Menu = DropdownMenu.Root;
export const MenuTrigger = DropdownMenu.Trigger;

export function MenuContent({ children, align = "end", className }: { children: ReactNode; align?: "start" | "end" | "center"; className?: string }) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        align={align}
        sideOffset={6}
        className={cn("z-50 min-w-48 rounded-2xl border border-line bg-elev p-1.5 shadow-pop outline-none data-[state=open]:animate-[menuIn_.14s_ease]", className)}
      >
        {children}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  );
}

export function MenuItem({ children, onSelect, shortcut, icon, danger, disabled }: { children: ReactNode; onSelect: () => void; shortcut?: string; icon?: ReactNode; danger?: boolean; disabled?: boolean }) {
  return (
    <DropdownMenu.Item
      disabled={disabled}
      onSelect={onSelect}
      className={cn(
        "flex h-8 cursor-pointer select-none items-center gap-2.5 rounded-lg px-2 text-[13px] font-medium text-fg-2 outline-none data-[disabled]:pointer-events-none data-[highlighted]:bg-sunken data-[highlighted]:text-fg data-[disabled]:opacity-45",
        danger && "text-bad data-[highlighted]:text-bad",
      )}
    >
      {icon && <span className="grid size-4 place-items-center text-fg-3 [&_svg]:size-4">{icon}</span>}
      <span className="flex-1">{children}</span>
      {shortcut && <span className="text-[11.5px] font-semibold text-fg-3">{shortcut}</span>}
    </DropdownMenu.Item>
  );
}

export function MenuCheck({ children, checked, onCheckedChange, shortcut }: { children: ReactNode; checked: boolean; onCheckedChange: (v: boolean) => void; shortcut?: string }) {
  return (
    <DropdownMenu.CheckboxItem
      checked={checked}
      onCheckedChange={onCheckedChange}
      onSelect={(e) => e.preventDefault()}
      className="flex h-8 cursor-pointer select-none items-center gap-2.5 rounded-lg px-2 text-[13px] font-medium text-fg-2 outline-none data-[highlighted]:bg-sunken data-[highlighted]:text-fg"
    >
      <span className={cn("grid size-4 place-items-center rounded border border-line-strong text-[10px]", checked && "border-accent bg-accent text-accent-fg")}>{checked ? "✓" : ""}</span>
      <span className="flex-1">{children}</span>
      {shortcut && <span className="text-[11.5px] font-semibold text-fg-3">{shortcut}</span>}
    </DropdownMenu.CheckboxItem>
  );
}

export function MenuSeparator() {
  return <DropdownMenu.Separator className="my-1 h-px bg-line" />;
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <DropdownMenu.Label className="px-2 pb-1 pt-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-fg-3">{children}</DropdownMenu.Label>;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <h3 className="text-[11px] font-bold uppercase tracking-[0.07em] text-fg-3">{children}</h3>
      {action}
    </div>
  );
}
