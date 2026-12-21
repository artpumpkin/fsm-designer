import { toast } from "sonner";
import { parseDocJSON } from "@core/serialize";
import { importDocument } from "./editor";

export function slug(name: string): string {
  return (
    name
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/[\s_]+/g, "-")
      .toLowerCase()
      .slice(0, 60) || "diagram"
  );
}

export function download(data: Blob | string, filename: string, type = "text/plain") {
  const blob = typeof data === "string" ? new Blob([data], { type }) : data;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

export async function importText(text: string) {
  const r = parseDocJSON(text);
  if (!r.ok) {
    toast.error("Could not import this file", { description: r.error });
    return false;
  }
  importDocument(r.doc);
  toast.success(`Imported “${r.doc.name}”`);
  return true;
}

export async function importFile(file: File) {
  if (file.size > MAX_IMPORT_BYTES) {
    toast.error("Could not import this file", { description: "It is larger than 2 MB." });
    return;
  }
  await importText(await file.text());
}

export function importFromFile() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.onchange = () => {
    const f = input.files?.[0];
    if (f) void importFile(f);
  };
  input.click();
}
