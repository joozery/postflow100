"use client";

import { useI18n } from "@/lib/i18n";

/** A whole page saying why nothing is shown. */
export function SharedMessage({ failed, retry }: { failed?: boolean; retry?: () => void }) {
  const { t } = useI18n();
  return (
    <main className="grid min-h-screen place-items-center bg-[#f5f8fc] px-6 text-center text-base text-[#0f1f3d]">
      <div className="max-w-md">
        <h1 className="text-2xl font-semibold text-balance">{t(failed ? "shortlist.failedTitle" : "shortlist.closedTitle")}</h1>
        {!failed && <p className="mt-2 leading-[1.7] text-slate-600">{t("shortlist.closedHint")}</p>}
        {retry && <button type="button" onClick={retry} className="mt-5 h-11 rounded-xl bg-[#0f1f3d] px-6 font-semibold text-white hover:bg-[#1c3563]">{t("common.retry")}</button>}
      </div>
    </main>
  );
}
