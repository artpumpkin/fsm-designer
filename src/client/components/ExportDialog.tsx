import { Copy, Download } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { exportSVG } from "@core/export/svg";
import { exportTikZ } from "@core/export/tikz";
import { toJSON } from "@core/serialize";
import { openDialog, useEditor } from "@/lib/editor";
import { renderPNG, svgDataUrl } from "@/lib/exportImage";
import { copyText, download, slug } from "@/lib/files";
import { Button, Dialog, Segmented } from "./ui";

type Format = "png" | "svg" | "tex" | "json";

export function ExportDialog() {
  const open = useEditor((s) => s.dialog === "export");
  const doc = useEditor((s) => s.doc);
  const [format, setFormat] = useState<Format>("png");
  const [scale, setScale] = useState("2");
  const [bg, setBg] = useState<"white" | "transparent">("white");
  const [busy, setBusy] = useState(false);
  const empty = doc.states.length === 0;
  const background = bg === "white" ? "#ffffff" : null;

  const text = useMemo(() => {
    if (!open) return "";
    if (format === "tex") return exportTikZ(doc);
    if (format === "json") return toJSON(doc);
    if (format === "svg") return exportSVG(doc, { background }).svg;
    return "";
  }, [open, format, doc, background]);
  const preview = useMemo(() => (open && !empty ? exportSVG(doc, { background }) : null), [open, empty, doc, background]);

  const base = slug(doc.name);
  const save = async () => {
    try {
      setBusy(true);
      if (format === "png") download(await renderPNG(doc, Number(scale), background), `${base}${scale === "1" ? "" : `@${scale}x`}.png`);
      else if (format === "svg") download(text, `${base}.svg`, "image/svg+xml");
      else if (format === "tex") download(text, `${base}.tex`, "application/x-tex");
      else download(text, `${base}.json`, "application/json");
    } catch {
      toast.error("Export failed");
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    if (format === "png") {
      try {
        const blob = await renderPNG(doc, Number(scale), background);
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        toast.success("Image copied");
      } catch {
        toast.error("Your browser blocked copying the image. Use Download instead.");
      }
      return;
    }
    const ok = await copyText(text);
    if (ok) toast.success("Copied to clipboard");
    else toast.error("Copy failed");
  };

  const dims = preview ? `${Math.round(preview.width * (format === "png" ? Number(scale) : 1))} × ${Math.round(preview.height * (format === "png" ? Number(scale) : 1))} px` : "";

  return (
    <Dialog open={open} onOpenChange={(v) => openDialog(v ? "export" : null)} title="Export" description="Exports are cropped to the diagram and always use the light theme." wide>
      <div className="space-y-4">
        <Segmented
          label="Format"
          className="w-full"
          value={format}
          onChange={setFormat}
          options={[
            { value: "png", label: "PNG" },
            { value: "svg", label: "SVG" },
            { value: "tex", label: "LaTeX" },
            { value: "json", label: "JSON" },
          ]}
        />
        {(format === "png" || format === "svg") && (
          <div className="flex flex-wrap items-center gap-3">
            {format === "png" && (
              <Segmented
                label="Scale"
                value={scale}
                onChange={setScale}
                options={[
                  { value: "1", label: "1×" },
                  { value: "2", label: "2×" },
                  { value: "4", label: "4×" },
                ]}
              />
            )}
            <Segmented
              label="Background"
              value={bg}
              onChange={setBg}
              options={[
                { value: "white", label: "White" },
                { value: "transparent", label: "Transparent" },
              ]}
            />
            <span className="num text-[12px] text-fg-3">{dims}</span>
          </div>
        )}
        <div className="overflow-hidden rounded-2xl border border-line">
          {empty ? (
            <p className="p-8 text-center text-[13px] text-fg-3">Nothing to export yet. Add a state first.</p>
          ) : format === "png" || format === "svg" ? (
            <div
              className="grid max-h-[46vh] min-h-40 place-items-center overflow-auto p-4"
              style={{ background: bg === "transparent" ? "repeating-conic-gradient(#e9e6ef 0% 25%, #ffffff 0% 50%) 50% / 16px 16px" : "#ffffff" }}
            >
              {preview && <img src={svgDataUrl(preview.svg)} alt={`Preview of ${doc.name}`} className="max-h-[42vh] max-w-full" />}
            </div>
          ) : (
            <pre className="max-h-[46vh] overflow-auto bg-sunken p-4 font-mono text-[12px] leading-relaxed text-fg">{text}</pre>
          )}
        </div>
        {format === "tex" && (
          <p className="text-[12px] text-fg-3">
            Needs <code className="rounded bg-sunken px-1">\usetikzlibrary{"{automata, arrows.meta}"}</code> in your preamble. Coordinates are scaled 50 px = 1 cm.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={copy} disabled={empty || busy}>
            <Copy className="size-4" />
            Copy
          </Button>
          <Button onClick={save} disabled={empty || busy}>
            <Download className="size-4" />
            Download .{format}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
