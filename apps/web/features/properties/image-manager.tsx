"use client";

import { PropertyPhoto } from "./property-photo";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Card, Empty } from "@/components/ui/misc";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { PropertyImage } from "@/types";
import { AddImages, ImageLimits } from "./add-images";
import { acceptable, uploadAll } from "./image-upload";
import { SkipWebsites } from "./skip-websites";

export function ImageManager({ propertyId, images, editable }: { propertyId: string; images: PropertyImage[]; editable: boolean }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const base = `/properties/${propertyId}/images`;
  const [dragged, setDragged] = useState<string | null>(null);
  const refresh = () => client.invalidateQueries({ queryKey: [`/properties/${propertyId}`] });

  const add = useMutation({
    mutationFn: (files: File[]) => uploadAll(propertyId, acceptable(files, images.length, t)),
    onSettled: refresh,
  });
  const order = useMutation({
    mutationFn: (body: { imageIds: string[]; coverId?: string }) => api(`${base}/order`, { method: "PUT", body }),
    onSettled: refresh,
  });
  const remove = useMutation({ mutationFn: (id: string) => api(`${base}/${id}`, { method: "DELETE" }), onSettled: refresh });

  const ids = images.map((i) => i.id);
  const move = (id: string, to: number) => {
    const next = ids.filter((i) => i !== id);
    next.splice(Math.max(0, Math.min(to, next.length)), 0, id);
    order.mutate({ imageIds: next });
  };

  return (
    <Card
      title={t("property.gallery")}
      actions={editable && <AddImages count={images.length} busy={add.isPending} onAdd={(files) => add.mutate(files)} />}
    >
      <ImageLimits count={images.length} />
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (editable && !add.isPending && e.dataTransfer.files.length) add.mutate(Array.from(e.dataTransfer.files));
        }}
      >
        {!images.length ? (
          <Empty title={t("property.dropImages")} />
        ) : (
          <ul className={images.length === 1 ? "max-w-xl p-4" : "grid grid-cols-2 gap-3 p-4 lg:grid-cols-3 xl:grid-cols-4"}>
            {images.map((image, index) => (
              <li
                key={image.id}
                draggable={editable}
                onDragStart={() => setDragged(image.id)}
                onDragEnd={() => setDragged(null)}
                onDrop={(e) => {
                  if (!dragged) return;
                  e.preventDefault();
                  e.stopPropagation();
                  move(dragged, index);
                  setDragged(null);
                }}
                className={clsx("overflow-hidden rounded-md border border-line", image.isCover && "border-primary ring-1 ring-primary")}
              >
                <PropertyPhoto src={image.url} alt={image.filename} className="aspect-[4/3] w-full object-cover" />
                {editable && (
                  <div className="flex items-center justify-between p-1">
                    <div className="flex">
                      <Button size="sm" variant="ghost" disabled={index === 0} onClick={() => move(image.id, index - 1)} aria-label={t("property.moveLeft")}><ArrowLeft className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" disabled={index === images.length - 1} onClick={() => move(image.id, index + 1)} aria-label={t("property.moveRight")}><ArrowRight className="size-3.5" /></Button>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => order.mutate({ imageIds: ids, coverId: image.id })} aria-label={t("property.setCover")} aria-pressed={image.isCover}>
                      <Star className={clsx("size-3.5", image.isCover && "fill-primary text-primary")} />
                    </Button>
                    <SkipWebsites propertyId={propertyId} image={image} />
                    <Confirm title={t("property.deleteImage")} onConfirm={() => remove.mutate(image.id)}>
                      <Button size="sm" variant="ghost" aria-label={t("common.delete")}><Trash2 className="size-3.5 text-error" /></Button>
                    </Confirm>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
