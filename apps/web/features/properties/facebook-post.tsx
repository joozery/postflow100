"use client";

import { Copy, ExternalLink, Share2 } from "lucide-react";
import { Dialog } from "radix-ui";
import { Button, buttonClass } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Property } from "@/types";

/** Websites whose rules, or a CAPTCHA on every listing, leave the posting to a person. */
const BY_HAND = [
  ["Facebook Marketplace", "https://www.facebook.com/marketplace/create"],
  ["livinginsider.com", "https://www.livinginsider.com"],
  ["propertyhub.in.th", "https://propertyhub.in.th"],
  ["renthub.in.th", "https://www.renthub.in.th"],
  ["ddproperty.com", "https://www.ddproperty.com"],
  ["hipflat.co.th", "https://www.hipflat.co.th"],
  ["thaihometown.com", "https://www.thaihometown.com"],
  ["meezub.com", "https://www.meezub.com"],
  ["tperty.com", "https://www.tperty.com"],
  ["9teedin.com", "https://www.9teedin.com/post_create.php"],
  ["prakardproperty.com", "https://prakardproperty.com/th/properties/create"],
  ["dealbaan.com", "https://www.dealbaan.com"],
  ["acnaraproperty.com", "https://www.acnaraproperty.com"],
  ["toptenestate.com", "https://www.toptenestate.com"],
] as const;

/** Prepares a post for websites that do not permit automation. The person posts it themselves. */
export function FacebookPost({ property: p }: { property: Property }) {
  const { t, lang } = useI18n();
  const rent = p.listingType === "rent";
  const both = p.listingType === "sale_rent";
  const price = rent ? p.rentalPrice : p.salePrice;
  const verb = rent ? "ให้เช่า" : p.listingType === "lease_transfer" ? "เซ้ง" : "ขาย";
  const place = [p.subdistrict, p.district, p.province].filter(Boolean).join(" ");
  // The post is written in Thai whatever the interface language: it is for buyers.
  const text = [
    p.title,
    price ? `${verb} ${formatNumber(price, "th")} บาท${rent ? "/เดือน" : ""}` : "",
    both && p.rentalPrice ? `ให้เช่า ${formatNumber(p.rentalPrice, "th")} บาท/เดือน` : "",
    [p.projectName && `โครงการ ${p.projectName}`, p.building && `อาคาร ${p.building}`].filter(Boolean).join(" "),
    place && `ทำเล: ${place}`,
    [p.bedrooms && `${p.bedrooms} ห้องนอน`, p.bathrooms && `${p.bathrooms} ห้องน้ำ`, p.usableArea && `พื้นที่ใช้สอย ${p.usableArea} ตร.ม.`].filter(Boolean).join(" · "),
    p.description,
    p.facilities?.length ? `สิ่งอำนวยความสะดวก: ${p.facilities.join(", ")}` : "",
    p.nearbyLocations?.length ? `สถานที่ใกล้เคียง: ${p.nearbyLocations.map((n) => (n.distanceKm ? `${n.name} (${n.distanceKm} กม.)` : n.name)).join(", ")}` : "",
    p.contact && ["ติดต่อ", p.contact.name, p.contact.phone, p.contact.lineId && `LINE: ${p.contact.lineId}`].filter(Boolean).join(" "),
    `รหัสทรัพย์: ${p.code}`,
  ].filter(Boolean).join("\n");

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    toast(t("facebook.copied"));
  };

  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <Button><Share2 className="size-4" />{t("facebook.prepare")}</Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-900/40" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-[min(92vw,32rem)] -translate-x-1/2 -translate-y-1/2 space-y-3 overflow-y-auto rounded-lg border border-line bg-surface p-5 shadow-lg">
          <Dialog.Title className="font-semibold">{t("facebook.prepare")}</Dialog.Title>
          <Dialog.Description className="text-muted">{t("facebook.hint")}</Dialog.Description>
          <pre lang={lang} className="max-h-64 overflow-y-auto rounded-md border border-line bg-bg p-3 font-sans text-sm whitespace-pre-wrap">{text}</pre>
          {!!p.images?.length && (
            <ul className="flex flex-wrap gap-2">
              {p.images.map((image) => (
                <li key={image.id}>
                  <a href={image.url} target="_blank" rel="noreferrer" title={t("facebook.openImage")}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
                    <img src={image.url} alt={image.filename} className="size-16 max-w-none rounded-md border border-line object-cover" />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Dialog.Close asChild><Button variant="ghost">{t("common.cancel")}</Button></Dialog.Close>
            <Button variant="primary" onClick={() => void copy()}><Copy className="size-4" />{t("facebook.copy")}</Button>
          </div>
          <div className="space-y-2 border-t border-line pt-3">
            <p className="text-sm font-medium">{t("facebook.open")}</p>
            <ul className="flex flex-wrap gap-2">
              {BY_HAND.map(([name, url]) => (
                <li key={name}>
                  <a className={buttonClass({ size: "sm" })} href={url} target="_blank" rel="noreferrer">
                    <ExternalLink className="size-3.5" />{name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
