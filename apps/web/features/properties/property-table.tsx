"use client";

import { PropertyPhoto } from "./property-photo";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  flexRender, getCoreRowModel, useReactTable,
  type ColumnDef, type RowSelectionState, type SortingState,
} from "@tanstack/react-table";
import { Archive, ArrowDown, ArrowUp, Copy, Pencil, Plus, Send, Share2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useState } from "react";
import { LinkButton, Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Input } from "@/components/ui/form";
import { Select } from "@/components/ui/select";
import { Card, Checkbox, Empty, ErrorState, Pagination, Progress, Skeleton, StatusBadge, table } from "@/components/ui/misc";
import { toast } from "@/components/ui/toast";
import { useCan, useGet } from "@/hooks/use-api";
import { api, query } from "@/lib/api";
import { formatDate, formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Page, Property } from "@/types";
import { LISTING_TYPES, PROPERTY_STATUSES, PROPERTY_TYPES } from "./constants";

export function PropertyTable({ fixedStatus, initialQuery = "", compact }: { fixedStatus?: string; initialQuery?: string; compact?: boolean }) {
  const { t, lang } = useI18n();
  const can = useCan();
  const router = useRouter();
  const client = useQueryClient();
  const [q, setQ] = useState(initialQuery);
  const [filters, setFilters] = useState({ propertyType: "", listingType: "", status: "" });
  const [sorting, setSorting] = useState<SortingState>([{ id: "updatedAt", desc: true }]);
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState<RowSelectionState>({});
  const search = useDeferredValue(q);

  const path = `/properties${query({
    q: search, ...filters, status: fixedStatus ?? filters.status, page,
    pageSize: compact ? 8 : 20, sort: sorting[0]?.id, order: sorting[0]?.desc ? "desc" : "asc",
  })}`;
  const list = useGet<Page<Property>>(path);
  const selected = Object.keys(selection).filter((id) => selection[id]);

  const reset = () => {
    setSelection({});
    void client.invalidateQueries();
  };
  const bulk = useMutation({
    mutationFn: (body: { ids: string[]; action: string }) =>
      api<{ done: number; errors: { message: string }[] }>("/properties/bulk", { method: "POST", body }),
    onSuccess: (result) => {
      toast([t("property.bulkDone", { count: result.done }), ...result.errors.slice(0, 3).map((e) => e.message)].join("\n"));
      reset();
    },
  });
  const duplicate = useMutation({
    mutationFn: (id: string) => api<Property>(`/properties/${id}/duplicate`, { method: "POST" }),
    onSuccess: (copy) => router.push(`/properties/${copy.id}`),
  });

  const columns: ColumnDef<Property>[] = [
    {
      id: "select",
      enableSorting: false,
      header: ({ table: grid }) => (
        <Checkbox
          label={t("common.selectAll")}
          checked={grid.getIsAllRowsSelected() ? true : grid.getIsSomeRowsSelected() ? "indeterminate" : false}
          onChange={(v) => grid.toggleAllRowsSelected(v)}
        />
      ),
      cell: ({ row }) => <Checkbox label={row.original.code} checked={row.getIsSelected()} onChange={(v) => row.toggleSelected(v)} />,
    },
    {
      id: "image",
      enableSorting: false,
      header: t("property.image"),
      cell: ({ row }) =>
        <PropertyPhoto src={row.original.coverUrl} alt="" className="h-16 w-[88px] max-w-none rounded-lg object-cover" />,
    },
    { id: "code", header: t("property.code"), cell: ({ row }) => <span className="font-mono text-xs whitespace-nowrap">{row.original.code}</span> },
    {
      id: "title",
      header: t("property.title"),
      cell: ({ row }) => <Link href={`/properties/${row.original.id}`} className="line-clamp-2 min-w-32 font-medium hover:text-primary" title={row.original.title}>{row.original.title || "—"}</Link>,
    },
    { id: "propertyType", enableSorting: false, header: t("property.propertyType"), cell: ({ row }) => (row.original.propertyType ? t(`type.${row.original.propertyType}`) : "—") },
    { id: "province", header: t("property.location"), cell: ({ row }) => [row.original.district, row.original.province].filter(Boolean).join(", ") || "—" },
    {
      id: "salePrice",
      header: t("property.price"),
      cell: ({ row }) => {
        const rent = row.original.listingType === "rent";
        return (
          <span className="whitespace-nowrap tabular-nums">
            {formatPrice(rent ? row.original.rentalPrice : row.original.salePrice, lang)}
            {rent && <span className="text-muted"> {t("property.perMonth")}</span>}
          </span>
        );
      },
    },
    {
      id: "progress",
      enableSorting: false,
      header: t("property.progress"),
      cell: ({ row }) => {
        const { success, total } = row.original.publishing ?? { success: 0, total: 0 };
        return total ? (
          <div className="w-24">
            <Progress value={(success / total) * 100} label={t("property.progress")} />
            <span className="text-xs text-muted">{success}/{total}</span>
          </div>
        ) : <span className="text-muted">—</span>;
      },
    },
    { id: "status", enableSorting: false, header: t("common.status"), cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    { id: "updatedAt", header: t("common.updated"), cell: ({ row }) => <span className="whitespace-nowrap text-muted">{formatDate(row.original.updatedAt, lang, false)}</span> },
    {
      id: "actions",
      enableSorting: false,
      header: t("common.actions"),
      cell: ({ row }) => (
        <div className="flex [&>*]:w-7 [&>*]:px-0">
          <LinkButton size="sm" variant="ghost" href={`/properties/${row.original.id}`} aria-label={t("common.edit")}><Pencil className="size-4" /></LinkButton>
          {can.edit && (
            <>
              <LinkButton size="sm" variant="ghost" href={`/publishing/new?property=${row.original.id}`} aria-label={t("property.publish")}><Send className="size-4" /></LinkButton>
              <LinkButton size="sm" variant="ghost" href={`/shortlists/new?property=${row.original.id}`} aria-label={t("shortlist.share")} title={t("shortlist.share")}><Share2 className="size-4" /></LinkButton>
              <Button size="sm" variant="ghost" onClick={() => duplicate.mutate(row.original.id)} aria-label={t("common.duplicate")}><Copy className="size-4" /></Button>
              <Confirm title={t("property.deleteConfirm", { code: row.original.code })} onConfirm={() => bulk.mutate({ ids: [row.original.id], action: "delete" })}>
                <Button size="sm" variant="ghost" aria-label={t("common.delete")}><Trash2 className="size-4 text-error" /></Button>
              </Confirm>
            </>
          )}
        </div>
      ),
    },
  ];

  // TanStack Table manages its own memoisation; React Compiler is not enabled here.
  // eslint-disable-next-line react-hooks/incompatible-library
  const grid = useReactTable({
    data: list.data?.items ?? [],
    columns: can.edit ? columns : columns.slice(1),
    state: { sorting, rowSelection: selection },
    getRowId: (row) => row.id,
    manualSorting: true,
    manualPagination: true,
    onSortingChange: (value) => {
      setSorting(value);
      setPage(1);
    },
    onRowSelectionChange: setSelection,
    getCoreRowModel: getCoreRowModel(),
  });

  const filter = (key: keyof typeof filters, options: readonly string[], prefix: string, label: string) => (
    <Select
      aria-label={label}
      className="w-auto"
      value={filters[key]}
      options={[
        { value: "", label: `${label}: ${t("common.all")}` },
        ...options.map((o) => ({ value: o, label: t(`${prefix}.${o}`) })),
      ]}
      onChange={(next) => {
        setFilters((f) => ({ ...f, [key]: next }));
        setPage(1);
        setSelection({});
      }}
    />
  );

  return (
    <Card title={compact ? t("dashboard.recentProperties") : undefined}>
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <Input
          type="search" className="max-w-60" value={q} placeholder={t("property.search")} aria-label={t("property.search")}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
            setSelection({});
          }}
        />
        {filter("propertyType", PROPERTY_TYPES, "type", t("property.propertyType"))}
        {filter("listingType", LISTING_TYPES, "listing", t("property.listingType"))}
        {!fixedStatus && filter("status", PROPERTY_STATUSES, "status", t("common.status"))}
        {selected.length > 0 && (
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs text-muted">{t("common.selected", { count: selected.length })}</span>
            <LinkButton size="sm" href={`/publishing/new${query({ property: selected.join(",") })}`}><Send className="size-3.5" />{t("property.publish")}</LinkButton>
            <LinkButton size="sm" variant="primary" href={`/shortlists/new${query({ property: selected.join(",") })}`}><Share2 className="size-3.5" />{t("shortlist.share")}</LinkButton>
            <Button size="sm" onClick={() => bulk.mutate({ ids: selected, action: "archive" })}><Archive className="size-3.5" />{t("common.archive")}</Button>
            <Confirm title={t("property.bulkDeleteConfirm", { count: selected.length })} onConfirm={() => bulk.mutate({ ids: selected, action: "delete" })}>
              <Button size="sm" variant="danger"><Trash2 className="size-3.5" />{t("common.delete")}</Button>
            </Confirm>
          </div>
        )}
      </div>
      {list.isError ? (
        <ErrorState error={list.error} retry={() => void list.refetch()} />
      ) : !list.data ? (
        <Skeleton rows={6} />
      ) : !list.data.items.length ? (
        <Empty
          title={t("property.none")}
          action={can.edit && <LinkButton variant="primary" href="/properties/new"><Plus className="size-4" />{t("nav.createProperty")}</LinkButton>}
        />
      ) : (
        <>
          <div className={table.wrap}>
            <table className={table.table}>
              <thead>
                {grid.getHeaderGroups().map((group) => (
                  <tr key={group.id}>
                    {group.headers.map((header) => {
                      const sorted = header.column.getIsSorted();
                      const content = flexRender(header.column.columnDef.header, header.getContext());
                      return (
                        <th key={header.id} className={table.th} aria-sort={sorted ? (sorted === "asc" ? "ascending" : "descending") : undefined}>
                          {header.column.getCanSort() ? (
                            <button className="inline-flex items-center gap-1" onClick={header.column.getToggleSortingHandler()}>
                              {content}
                              {sorted === "asc" && <ArrowUp className="size-3" />}
                              {sorted === "desc" && <ArrowDown className="size-3" />}
                            </button>
                          ) : content}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody>
                {grid.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    {row.getVisibleCells().map((cell) => <td key={cell.id} className={table.td}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pageSize={list.data.pageSize} total={list.data.total} onPage={(p) => { setPage(p); setSelection({}); }} />
        </>
      )}
    </Card>
  );
}
