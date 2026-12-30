"use client";

import { Copy, Eye, Share2 } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n";
import type { Shortlist } from "@/types";
import { facebookShare, lineShare, shareUrl } from "./share";

/** Copy, LINE, Facebook, and the page as the customer sees it. */
export function LinkActions({ item, size }: { item: Pick<Shortlist, "token" | "title">; size?: "sm" }) {
  const { t } = useI18n();
  const url = shareUrl(item.token);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast(t("shortlist.copied"));
    } catch {
      toast(t("shortlist.copyFailed"), "error");
    }
  };
  const link = buttonClass({ size });
  const blank = { target: "_blank", rel: "noreferrer" };
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="primary" size={size} onClick={() => void copy()}><Copy className="size-4" aria-hidden />{t("shortlist.copy")}</Button>
      <a className={link} href={lineShare(url, item.title)} {...blank}><span className="rounded bg-[#06c755] px-1 text-[10px] font-bold text-white" aria-hidden>LINE</span>{t("shortlist.line")}</a>
      <a className={link} href={facebookShare(url)} {...blank}><Share2 className="size-4" aria-hidden />{t("shortlist.facebook")}</a>
      <a className={link} href={url} {...blank}><Eye className="size-4" aria-hidden />{t("shortlist.preview")}</a>
    </div>
  );
}

export function Opens({ item }: { item: Shortlist }) {
  const { t } = useI18n();
  if (!item.people) return <span className="text-muted">{t("shortlist.notOpened")}</span>;
  return (
    <span className="inline-flex items-center gap-1.5 font-medium text-primary tabular-nums">
      <Eye className="size-4" aria-hidden />{t("shortlist.opens", { count: item.opens })} · {t("shortlist.people", { count: item.people })}
    </span>
  );
}
