"use client";

import clsx from "clsx";
import { ImageUp, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

export function SlipUpload({ file, onChange }: { file: File | null; onChange: (file: File | null) => void }) {
  const { t } = useI18n();
  const [over, setOver] = useState(false);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  // A file dropped just outside the box would otherwise replace the whole page.
  useEffect(() => {
    const block = (e: DragEvent) => e.preventDefault();
    window.addEventListener("dragover", block);
    window.addEventListener("drop", block);
    return () => {
      window.removeEventListener("dragover", block);
      window.removeEventListener("drop", block);
    };
  }, []);

  const take = (next?: File) => {
    if (!next) return;
    if (!TYPES.includes(next.type) || next.size > MAX_BYTES) return toast(t("billing.badFile"));
    onChange(next);
  };

  if (file) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-line p-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
        <img src={preview} alt={t("billing.slip")} className="h-24 w-16 rounded object-cover" />
        <p className="min-w-0 flex-1 truncate">{file.name}</p>
        <button type="button" className="rounded-md p-2 hover:bg-slate-100" aria-label={t("billing.removeSlip")} onClick={() => onChange(null)}>
          <X className="size-4" />
        </button>
      </div>
    );
  }
  return (
    <label
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]); }}
      className={clsx(
        "flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed px-4 py-7 text-center in-data-keyboard:focus-within:border-primary",
        over ? "border-primary bg-blue-50" : "border-line hover:border-slate-300 hover:bg-slate-50",
      )}
    >
      <ImageUp className="size-7 text-primary" aria-hidden />
      <span className="font-medium">{t("billing.drop")}</span>
      <span className="text-xs text-muted">{t("billing.dropHint")}</span>
      <input type="file" className="sr-only" accept={TYPES.join(",")} aria-label={t("billing.slip")} onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
    </label>
  );
}
