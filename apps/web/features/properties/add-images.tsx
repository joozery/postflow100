"use client";

import clsx from "clsx";
import { Upload } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { IMAGE_TYPES, MAX_IMAGE_MB, MAX_IMAGES } from "./constants";

export function AddImages({ count, disabled, busy, onAdd }: { count: number; disabled?: boolean; busy?: boolean; onAdd: (files: File[]) => void }) {
  const { t } = useI18n();
  const off = disabled || busy || count >= MAX_IMAGES;
  return (
    <label className={clsx("inline-flex h-7 items-center gap-1.5 rounded-md border border-line px-2 text-xs font-medium in-data-keyboard:focus-within:outline-2 in-data-keyboard:focus-within:outline-primary", off ? "opacity-50" : "cursor-pointer")}>
      <Upload className="size-3.5" />
      {t(busy ? "common.uploading" : "property.addImages")}
      <input
        type="file" multiple accept={IMAGE_TYPES.join(",")} className="sr-only" disabled={off}
        onChange={(e) => {
          onAdd(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
    </label>
  );
}

export function ImageLimits({ count }: { count: number }) {
  const { t } = useI18n();
  return (
    <div className="border-b border-line px-4 py-2.5 text-xs text-muted">
      <p className="font-medium text-slate-700 tabular-nums">{t("property.imageCount", { count, max: MAX_IMAGES })}</p>
      <p>{t("property.imageLimits", { max: MAX_IMAGES, mb: MAX_IMAGE_MB })}</p>
      <p>{t("property.imageSites")}</p>
    </div>
  );
}
