"use client";

import { ArrowLeft, ArrowRight, Trash2 } from "lucide-react";
import { useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/misc";
import { useI18n } from "@/lib/i18n";
import { AddImages, ImageLimits } from "./add-images";
import { acceptable } from "./image-upload";

/** Photos of a property that is not saved yet: they wait here and go up with the first save. */
export function NewImages({ files, onChange, disabled }: { files: File[]; onChange: (files: File[]) => void; disabled: boolean }) {
  const { t } = useI18n();
  const previews = useMemo(() => files.map((file) => ({ file, url: URL.createObjectURL(file) })), [files]);
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews]);

  const add = (more: File[]) => onChange([...files, ...acceptable(more, files.length, t)]);
  const swap = (a: number, b: number) => {
    const next = [...files];
    [next[a], next[b]] = [next[b]!, next[a]!];
    onChange(next);
  };
  return (
    <Card title={t("property.gallery")} actions={<AddImages count={files.length} disabled={disabled} onAdd={add} />}>
      <ImageLimits count={files.length} />
      <div
        className="min-h-32"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!disabled) add(Array.from(e.dataTransfer.files));
        }}
      >
        {!files.length ? <p className="p-8 text-center text-muted">{t("property.dropImages")}</p> : (
          <ul className="grid grid-cols-2 gap-3 p-4 lg:grid-cols-3 xl:grid-cols-4">
            {previews.map(({ file, url }, index) => (
              <li key={url} className="overflow-hidden rounded-md border border-line">
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a local file */}
                  <img src={url} alt={file.name} className="aspect-[4/3] w-full object-cover" />
                  {index === 0 && <span className="absolute top-2 left-2 rounded bg-primary px-1.5 py-0.5 text-xs text-white">{t("property.cover")}</span>}
                </div>
                <div className="flex items-center justify-between p-1">
                  <div className="flex">
                    <Button size="sm" variant="ghost" disabled={disabled || index === 0} onClick={() => swap(index, index - 1)} aria-label={t("property.moveLeft")}><ArrowLeft className="size-3.5" /></Button>
                    <Button size="sm" variant="ghost" disabled={disabled || index === files.length - 1} onClick={() => swap(index, index + 1)} aria-label={t("property.moveRight")}><ArrowRight className="size-3.5" /></Button>
                  </div>
                  <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onChange(files.filter((f) => f !== file))} aria-label={t("common.delete")}><Trash2 className="size-3.5 text-error" /></Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
