"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Loader } from "@/components/ui/data";
import { Card, Empty, PageHeader, Pagination } from "@/components/ui/misc";
import { PropertyPhoto } from "@/features/properties/property-photo";
import { useAction } from "@/hooks/use-action";
import { useCan } from "@/hooks/use-api";
import { api, query } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Page, Shortlist } from "@/types";
import { LinkActions, Opens } from "./link-actions";

function Row({ item }: { item: Shortlist }) {
  const { t, lang } = useI18n();
  const can = useCan();
  const remove = useAction(() => api(`/shortlists/${item.id}`, { method: "DELETE" }));
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line p-4 first:border-t-0">
      <span className="grid h-16 w-[88px] shrink-0 grid-cols-2 gap-0.5 overflow-hidden rounded-lg">
        {(item.covers.length ? item.covers : [null]).map((src, i, all) => (
          <PropertyPhoto key={i} src={src} alt="" className={`h-full min-h-0 w-full object-cover ${all.length === 1 ? "col-span-2" : all.length === 3 && i === 0 ? "row-span-2" : ""}`} />
        ))}
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <Link href={`/shortlists/${item.id}`} className="line-clamp-2 font-semibold hover:text-primary">{item.title}</Link>
        <p className="mt-0.5 text-xs text-muted">{t("shortlist.count", { count: item.count })} · {formatDate(item.createdAt, lang)}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs">
          {item.active ? <Opens item={item} /> : <span className="font-medium text-amber-800">{t("shortlist.closed")}</span>}
          {item.lastOpenedAt && <span className="text-muted">· {t("shortlist.lastOpened", { date: formatDate(item.lastOpenedAt, lang) })}</span>}
        </p>
      </div>
      {item.active && <LinkActions item={item} size="sm" />}
      {can.edit && (
        <div className="flex">
          <LinkButton size="sm" variant="ghost" href={`/shortlists/${item.id}`} aria-label={`${t("common.edit")} ${item.title}`} title={t("common.edit")}><Pencil className="size-4" /></LinkButton>
          <Confirm title={t("shortlist.deleteTitle", { title: item.title })} description={t("shortlist.deleteHint")} onConfirm={() => remove.mutate(undefined)}>
            <Button size="sm" variant="ghost" disabled={remove.isPending} aria-label={`${t("common.delete")} ${item.title}`} title={t("common.delete")}><Trash2 className="size-4 text-error" /></Button>
          </Confirm>
        </div>
      )}
    </li>
  );
}

export function Shortlists() {
  const { t } = useI18n();
  const can = useCan();
  const [page, setPage] = useState(1);
  const create = can.edit && <LinkButton variant="primary" href="/shortlists/new"><Plus className="size-4" aria-hidden />{t("shortlist.create")}</LinkButton>;
  return (
    <>
      <PageHeader title={t("nav.shortlists")} description={t("shortlist.description")} actions={create} />
      <Card>
        <Loader<Page<Shortlist>> path={`/shortlists${query({ page })}`}>
          {(data) => !data.items.length && page === 1 ? <Empty title={t("shortlist.none")} action={create} /> : (
            <>
              <ul>{data.items.map((item) => <Row key={item.id} item={item} />)}</ul>
              <Pagination page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
            </>
          )}
        </Loader>
      </Card>
    </>
  );
}
