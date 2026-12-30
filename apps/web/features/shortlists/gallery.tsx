"use client";

import clsx from "clsx";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { PropertyPhoto } from "@/features/properties/property-photo";
import { useI18n } from "@/lib/i18n";

/** Photos side by side: swipe on a phone, arrows with a mouse, arrow keys once focused. */
function Strip({ images, title, index, onIndex, onOpen }: {
  images: string[]; title: string; index: number; onIndex: (index: number) => void; onOpen?: () => void;
}) {
  const { t } = useI18n();
  const strip = useRef<HTMLDivElement>(null);
  const full = !onOpen;
  // Follow the index when it changes elsewhere: thumbnails, arrows, or the other strip.
  useEffect(() => {
    const el = strip.current;
    if (el && Math.round(el.scrollLeft / el.clientWidth) !== index) el.scrollTo({ left: index * el.clientWidth });
  }, [index]);
  const arrow = "absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#0f1f3d] shadow hover:bg-white disabled:hidden";
  return (
    <div className={clsx("relative", full && "h-full")}>
      <div
        ref={strip} tabIndex={0} role="group" aria-label={t("property.gallery")}
        className={clsx("flex snap-x snap-mandatory overflow-x-auto", full ? "h-full" : "aspect-[4/3] rounded-2xl bg-slate-200 sm:aspect-[16/10]")}
        onScroll={(e) => {
          const el = e.currentTarget;
          const at = el.scrollLeft / el.clientWidth;
          // Only settled positions count, so passing photos do not fight the arrows.
          if (Math.abs(at - Math.round(at)) < 0.02 && Math.round(at) !== index) onIndex(Math.round(at));
        }}
        onKeyDown={(e) => {
          const to = index + (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0);
          if (to === index) return;
          e.preventDefault();
          if (images[to]) onIndex(to);
        }}
      >
        {images.map((src, i) => {
          // Neighbours only: thirty full-size photos at once would be slow on a phone.
          const photo = Math.abs(i - index) <= 1 && <PropertyPhoto src={src} alt={`${title} ${t("shortlist.photo", { position: i + 1, total: images.length })}`} className={clsx("h-full w-full", full ? "object-contain" : "object-cover")} />;
          return onOpen
            ? <button key={src} type="button" tabIndex={-1} onClick={onOpen} aria-label={t("shortlist.photoOpen")} className="h-full w-full shrink-0 cursor-zoom-in snap-center">{photo}</button>
            : <div key={src} className="h-full w-full shrink-0 snap-center">{photo}</div>;
        })}
      </div>
      {images.length > 1 && (
        <>
          <button type="button" disabled={!index} onClick={() => onIndex(index - 1)} aria-label={t("shortlist.photoPrevious")} className={clsx(arrow, "left-3")}><ChevronLeft className="size-6" /></button>
          <button type="button" disabled={index === images.length - 1} onClick={() => onIndex(index + 1)} aria-label={t("shortlist.photoNext")} className={clsx(arrow, "right-3")}><ChevronRight className="size-6" /></button>
          <span className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-[#0f1f3dcc] px-3 py-1 text-sm text-white tabular-nums">{index + 1} / {images.length}</span>
        </>
      )}
    </div>
  );
}

export function Gallery({ images, title }: { images: string[]; title: string }) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  if (!images.length) return <PropertyPhoto alt={title} className="aspect-[4/3] w-full rounded-2xl object-cover sm:aspect-[16/10]" />;
  return (
    <div>
      <Strip images={images} title={title} index={index} onIndex={setIndex} onOpen={() => setOpen(true)} />
      {images.length > 1 && (
        <ul className="mt-3 flex gap-2 overflow-x-auto p-0.5">
          {images.map((src, i) => (
            <li key={src} className="shrink-0">
              <button type="button" onClick={() => setIndex(i)} aria-label={t("shortlist.photo", { position: i + 1, total: images.length })} aria-current={i === index || undefined} className={clsx("block h-14 w-20 overflow-hidden rounded-lg", i === index ? "ring-2 ring-[#2a5fb8]" : "opacity-75 hover:opacity-100")}>
                {/* eslint-disable-next-line @next/next/no-img-element -- signed URL */}
                <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black" />
          <Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-50">
            <Dialog.Title className="sr-only">{title}</Dialog.Title>
            <Strip images={images} title={title} index={index} onIndex={setIndex} />
            <Dialog.Close aria-label={t("shortlist.close")} className="absolute top-3 right-3 grid size-11 place-items-center rounded-full bg-white/90 text-[#0f1f3d] hover:bg-white"><X className="size-6" /></Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
