"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useDeferredValue, useState, type FormEvent } from "react";
import { Button, LinkButton } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Card, Checkbox, Empty, ErrorState, PageHeader, Pagination, Skeleton } from "@/components/ui/misc";
import { toast } from "@/components/ui/toast";
import { PropertyPhoto } from "@/features/properties/property-photo";
import { useCan, useGet, useMe } from "@/hooks/use-api";
import { api, query } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { Page, Property, ShortlistContact, ShortlistDetail } from "@/types";
import { LinkActions, Opens } from "./link-actions";
import { MAX_PROPERTIES, place, prices, shareUrl } from "./share";

function Summary({ property: p }: { property: Property }) {
  const { t, lang } = useI18n();
  return (
    <>
      <PropertyPhoto src={p.coverUrl} alt="" className="h-12 w-16 shrink-0 rounded-md object-cover" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{p.title || "—"}</span>
        <span className="block truncate text-xs text-muted"><span className="font-mono">{p.code}</span>{place(p) && ` · ${place(p)}`}</span>
        <span className="block truncate text-xs text-primary tabular-nums">{prices(p, t, lang).map((x) => `${x.deal} ${x.text}`).join(" · ")}</span>
      </span>
    </>
  );
}

function Picker({ picked, onPick }: { picked: Property[]; onPick: (property: Property, on: boolean) => void }) {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const search = useDeferredValue(q.trim());
  const list = useGet<Page<Property>>(`/properties${query({ q: search, status: "active", page, pageSize: 20 })}`);
  return (
    <Card title={t("shortlist.pick")}>
      <div className="border-b border-line p-3">
        <Input type="search" maxLength={100} value={q} placeholder={t("property.search")} aria-label={t("property.search")} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
      </div>
      {list.isError ? <ErrorState error={list.error} retry={() => void list.refetch()} /> : !list.data ? <Skeleton /> : !list.data.items.length ? <Empty title={t("property.none")} /> : (
        <>
          <ul className="max-h-[32rem] overflow-y-auto">
            {list.data.items.map((p) => (
              <li key={p.id} className="border-b border-line last:border-0">
                <label className="flex cursor-pointer items-center gap-3 px-4 py-2 hover:bg-slate-50">
                  <Checkbox label={`${p.code} ${p.title ?? ""}`} checked={picked.some((x) => x.id === p.id)} onChange={(on) => onPick(p, on)} />
                  <Summary property={p} />
                </label>
              </li>
            ))}
          </ul>
          <Pagination page={page} pageSize={list.data.pageSize} total={list.data.total} onPage={setPage} />
        </>
      )}
    </Card>
  );
}

function Editor({ saved, initial, initialContact }: { saved?: ShortlistDetail; initial: Property[]; initialContact: ShortlistContact }) {
  const { t } = useI18n();
  const can = useCan();
  const router = useRouter();
  const client = useQueryClient();
  const [picked, setPicked] = useState(initial);
  const [title, setTitle] = useState(saved?.title ?? t("shortlist.defaultTitle"));
  const [message, setMessage] = useState(saved?.message ?? "");
  const [contact, setContact] = useState(initialContact);
  const [showLocation, setShowLocation] = useState(saved?.showLocation ?? false);
  const [active, setActive] = useState(saved?.active ?? true);

  const save = useMutation({
    mutationFn: () => api<ShortlistDetail>(saved ? `/shortlists/${saved.id}` : "/shortlists", {
      method: saved ? "PUT" : "POST",
      body: { title: title.trim(), message, contact, showLocation, active, propertyIds: picked.map((p) => p.id) },
    }),
    onSuccess: (result) => {
      client.setQueryData([`/shortlists/${result.id}`], result);
      void client.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/shortlists?") || q.queryKey[0] === "/shortlists" });
      toast(t("common.saved"));
      if (!saved) router.replace(`/shortlists/${result.id}`);
    },
  });
  const pick = (property: Property, on: boolean) => {
    if (on && picked.length >= MAX_PROPERTIES) return toast(t("shortlist.max", { max: MAX_PROPERTIES }), "error");
    setPicked((list) => (on ? [...list, property] : list.filter((p) => p.id !== property.id)));
  };
  const move = (from: number, to: number) => setPicked((list) => {
    const next = [...list];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };
  const contactField = (key: keyof ShortlistContact, label: string, maxLength: number, type = "text") => (
    <Field label={t(label)}><Input type={type} maxLength={maxLength} value={contact[key]} onChange={(e) => setContact({ ...contact, [key]: e.target.value })} /></Field>
  );
  const toggle = (label: string, checked: boolean, set: (value: boolean) => void, hint?: string) => (
    <label className="flex cursor-pointer items-start gap-2.5">
      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={checked} onChange={(e) => set(e.target.checked)} />
      <span>{label}{hint && <span className="block text-xs text-muted">{hint}</span>}</span>
    </label>
  );
  const icon = "size-8 px-0 text-muted";

  return (
    <form onSubmit={submit}>
      <PageHeader title={t(saved ? "shortlist.edit" : "shortlist.create")} actions={<LinkButton href="/shortlists">{t("nav.shortlists")}</LinkButton>} />
      {saved && (
        <Card className="mb-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{t("shortlist.link")}</h2>
            {saved.active ? <Opens item={saved} /> : <span className="font-medium text-amber-800">{t("shortlist.closed")}</span>}
          </div>
          {saved.active && (
            <>
              <Input readOnly className="my-3 font-mono" value={shareUrl(saved.token)} aria-label={t("shortlist.link")} onFocus={(e) => e.target.select()} />
              <LinkActions item={saved} />
              <p className="mt-3 text-xs text-muted">{t("shortlist.linkHint")}</p>
            </>
          )}
        </Card>
      )}
      {/* `disabled` keeps viewers to reading; the API refuses their changes anyway. */}
      <fieldset disabled={!can.edit} className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
        {can.edit && <Picker picked={picked} onPick={pick} />}
        <div className="min-w-0 space-y-4">
          <Card title={t("shortlist.picked", { count: picked.length })}>
            {!picked.length ? <p className="px-4 py-6 text-center text-muted">{t("shortlist.pickedNone")}</p> : (
              <ol className="max-h-96 overflow-y-auto">
                {picked.map((p, i) => (
                  <li key={p.id} className="flex items-center gap-3 border-b border-line px-4 py-2 last:border-0">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-3"><Summary property={p} /></div>
                      {p.status === "archived" && <p className="mt-1 text-xs text-amber-800">{t("shortlist.archivedNote")}</p>}
                      {!!saved?.propertyPeople[p.id] && <p className="mt-1 text-xs text-muted">{t("shortlist.seenBy", { count: saved.propertyPeople[p.id] })}</p>}
                    </div>
                    {can.edit && (
                      <div className="flex shrink-0">
                        <Button size="sm" variant="ghost" className={icon} disabled={!i} aria-label={t("shortlist.moveUp", { code: p.code })} onClick={() => move(i, i - 1)}><ArrowUp className="size-4" /></Button>
                        <Button size="sm" variant="ghost" className={icon} disabled={i === picked.length - 1} aria-label={t("shortlist.moveDown", { code: p.code })} onClick={() => move(i, i + 1)}><ArrowDown className="size-4" /></Button>
                        <Button size="sm" variant="ghost" className={icon} aria-label={t("shortlist.remove", { code: p.code })} onClick={() => pick(p, false)}><X className="size-4" /></Button>
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </Card>
          <Card title={t("shortlist.text")}>
            <div className="space-y-3 p-4">
              <Field label={t("shortlist.title")} required><Input required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
              <Field label={t("shortlist.message")}><Textarea rows={3} maxLength={1000} value={message} placeholder={t("shortlist.messageHint")} onChange={(e) => setMessage(e.target.value)} /></Field>
              {toggle(t("shortlist.showLocation"), showLocation, setShowLocation, t("shortlist.showLocationHint"))}
              {saved && toggle(t("shortlist.active"), active, setActive)}
            </div>
          </Card>
          <Card title={t("shortlist.contact")}>
            <div className="p-4">
              <div className="grid gap-3 sm:grid-cols-3">
                {contactField("name", "property.contactName", 100)}
                {contactField("phone", "property.contactPhone", 40, "tel")}
                {contactField("lineId", "property.lineId", 60)}
              </div>
              <p className="mt-2 text-xs text-muted">{t("shortlist.contactHint")}</p>
            </div>
          </Card>
          {can.edit && (
            <Button type="submit" variant="primary" className="w-full" loading={save.isPending} disabled={!picked.length || !title.trim()}>
              {t(saved ? "shortlist.save" : "shortlist.createLink")}
            </Button>
          )}
        </div>
      </fieldset>
    </form>
  );
}

export function NewShortlist({ propertyIds }: { propertyIds: string[] }) {
  const can = useCan();
  const me = useMe().data;
  const ids = propertyIds.slice(0, MAX_PROPERTIES);
  const picked = useGet<Page<Property>>(`/properties?pageSize=100${ids.map((id) => `&ids=${encodeURIComponent(id)}`).join("")}`, { enabled: ids.length > 0 });
  const contact = useGet<{ contact: ShortlistContact | null }>("/contact", { enabled: can.edit });
  const error = picked.error ?? contact.error;
  if (error) return <ErrorState error={error} />;
  if (!me || (can.edit && !contact.data) || (ids.length > 0 && !picked.data)) return <Skeleton rows={8} />;
  const own = contact.data?.contact;
  const found = picked.data?.items ?? [];
  return (
    <Editor
      initial={ids.flatMap((id) => found.find((p) => p.id === id) ?? [])}
      initialContact={{ name: own?.name || me.name, phone: own?.phone ?? "", lineId: own?.lineId ?? "" }}
    />
  );
}

export function EditShortlist({ id }: { id: string }) {
  const item = useGet<ShortlistDetail>(`/shortlists/${id}`);
  if (item.isError) return <ErrorState error={item.error} />;
  // `placeholderData` may still hold the previous link while navigating.
  if (!item.data || item.data.id !== id) return <Skeleton rows={8} />;
  return <Editor key={id} saved={item.data} initial={item.data.properties} initialContact={item.data.contact} />;
}
