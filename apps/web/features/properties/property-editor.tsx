"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Archive, Check, Send } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useController, useForm, type Control, type FieldPath } from "react-hook-form";
import { Button, LinkButton } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Select, type Option } from "@/components/ui/select";
import { Card, PageHeader, Skeleton, StatusBadge } from "@/components/ui/misc";
import { toast, toastError } from "@/components/ui/toast";
import { useCan, useGet, useMe, useTeam } from "@/hooks/use-api";
import { api, ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { FacebookPost } from "./facebook-post";
import type { Property } from "@/types";
import { LISTING_TYPES, PROPERTY_TYPES } from "./constants";
import { propertySchema, toPayload, toValues, type PropertyValues } from "./form-values";

/** Connects the dropdown to react-hook-form; other props come from `Field`. */
function ControlledSelect({ name, control, ...props }: { name: keyof PropertyValues; control: Control<PropertyValues>; options: Option[] }) {
  const { field } = useController({ name, control });
  return <Select {...props} value={field.value} onChange={field.onChange} onBlur={field.onBlur} />;
}

// Only needed once a property exists.
const ImageManager = dynamic(() => import("./image-manager").then((m) => m.ImageManager), { loading: () => <Skeleton /> });

export function PropertyEditor({ property }: { property?: Property }) {
  const { t } = useI18n();
  const router = useRouter();
  const client = useQueryClient();
  const can = useCan();
  const me = useMe().data;
  const team = useTeam().data?.items ?? [];
  const categories = useGet<{ items: { id: string; name: string }[] }>("/categories").data?.items ?? [];
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [busy, setBusy] = useState(false);
  const autosave = !!property && property.status === "draft" && can.edit;

  const form = useForm<PropertyValues>({ resolver: zodResolver(propertySchema), defaultValues: toValues(property), mode: "onBlur" });
  const { register, handleSubmit, formState, watch, setError } = form;

  const persist = useCallback(
    async (values: PropertyValues, status?: string) => {
      const body = { ...toPayload(values), ...(status ? { status } : {}) };
      const saved = property
        ? await api<Property>(`/properties/${property.id}`, { method: "PATCH", body })
        : await api<Property>("/properties", { method: "POST", body });
      await client.invalidateQueries({ predicate: (q) => /^\/(properties|dashboard)/.test(String(q.queryKey[0])) });
      return saved;
    },
    [client, property],
  );

  // Draft autosave: debounce typing and never run two saves at once.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    if (!autosave) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const subscription = watch(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const parsed = propertySchema.safeParse(form.getValues());
        if (!parsed.success) return;
        setSaveState("saving");
        queue.current = queue.current.then(() =>
          persist(parsed.data).then(() => setSaveState("saved"), () => setSaveState("failed")),
        );
      }, 1200);
    });
    return () => {
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [autosave, watch, form, persist]);

  const save = (status?: string) =>
    handleSubmit(async (values) => {
      setBusy(true);
      try {
        await queue.current;
        const saved = await persist(values, status);
        toast(t("common.saved"));
        if (!property) router.replace(`/properties/${saved.id}`);
      } catch (error) {
        if (error instanceof ApiError && error.code === "INCOMPLETE_PROPERTY")
          for (const d of error.details ?? []) setError(d.field as FieldPath<PropertyValues>, { message: "validation.required" });
        toastError(error);
      } finally {
        setBusy(false);
      }
    })();

  const err = (name: keyof PropertyValues) => {
    const message = formState.errors[name]?.message;
    return message ? t(message) : undefined;
  };
  const input = (name: keyof PropertyValues, label: string, extra: { className?: string; inputMode?: "decimal" | "numeric" } = {}) => (
    <Field label={t(label)} error={err(name)} className={extra.className}>
      <Input inputMode={extra.inputMode} {...register(name)} />
    </Field>
  );
  const number = (name: keyof PropertyValues) => input(name, `property.${name}`, { inputMode: "decimal" });
  const select = (name: keyof PropertyValues, label: string, options: { value: string; label: string }[]) => (
    <Field label={t(label)} error={err(name)}>
      <ControlledSelect name={name} control={form.control} options={[{ value: "", label: "—" }, ...options]} />
    </Field>
  );
  const grid = "grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3";

  return (
    <div className="space-y-4">
      <PageHeader
        title={property ? property.title || property.code : t("nav.createProperty")}
        description={property?.code}
        actions={
          <>
            {property && <StatusBadge status={property.status} />}
            {property && <FacebookPost property={property} />}
            {autosave && (
              <span role="status" className="flex items-center gap-1 text-xs text-muted">
                {saveState === "saved" && <Check className="size-3.5 text-success" />}
                {t(`autosave.${saveState}`)}
              </span>
            )}
            {can.edit && (
              <>
                {property && property.status !== "archived" && (
                  <Button onClick={() => void save("archived")} disabled={busy}><Archive className="size-4" />{t("common.archive")}</Button>
                )}
                {property?.status === "active" && (
                  <>
                    <LinkButton href={`/publishing/new?property=${property.id}`}><Send className="size-4" />{t("property.publish")}</LinkButton>
                    <Button variant="primary" loading={busy} onClick={() => void save()}>{t("common.save")}</Button>
                  </>
                )}
                {property?.status !== "active" && (
                  <>
                    <Button loading={busy} onClick={() => void save(property ? "draft" : undefined)}>{t("property.saveDraft")}</Button>
                    <Button variant="primary" loading={busy} onClick={() => void save("active")}>{t("property.activate")}</Button>
                  </>
                )}
              </>
            )}
          </>
        }
      />
      <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <fieldset disabled={!can.edit} className="space-y-4">
          <Card title={t("property.general")}>
            <div className={grid}>
              {input("code", "property.code")}
              {input("title", "property.title", { className: "sm:col-span-2" })}
              {select("propertyType", "property.propertyType", PROPERTY_TYPES.map((v) => ({ value: v, label: t(`type.${v}`) })))}
              {select("listingType", "property.listingType", LISTING_TYPES.map((v) => ({ value: v, label: t(`listing.${v}`) })))}
              {select("categoryId", "property.category", categories.map((c) => ({ value: c.id, label: c.name })))}
              {number("salePrice")}
              {number("rentalPrice")}
              {me?.role === "owner" && select("assignedAgentId", "property.agent", team.filter((m) => m.role === "agent").map((m) => ({ value: m.userId, label: m.name })))}
              <Field label={t("property.description")} error={err("description")} className="sm:col-span-2 lg:col-span-3">
                <Textarea rows={5} {...register("description")} />
              </Field>
            </div>
          </Card>
          <Card title={t("property.location")}>
            <div className={grid}>
              {(["province", "district", "subdistrict", "postalCode"] as const).map((n) => <div key={n}>{input(n, `property.${n}`)}</div>)}
              {input("address", "property.address", { className: "sm:col-span-2" })}
              {number("latitude")}
              {number("longitude")}
              <Field label={t("property.nearby")} className="sm:col-span-2 lg:col-span-3"><Textarea rows={3} {...register("nearby")} /></Field>
            </div>
          </Card>
          <Card title={t("property.specifications")}>
            <div className={grid}>
              {(["bedrooms", "bathrooms", "parkingSpaces", "landArea", "usableArea", "floorNumber"] as const).map((n) => <div key={n}>{number(n)}</div>)}
              {input("facilities", "property.facilities", { className: "sm:col-span-2 lg:col-span-3" })}
            </div>
          </Card>
          <Card title={t("property.contact")}>
            <div className={grid}>
              {input("contactName", "property.contactName")}
              {input("contactPhone", "property.contactPhone")}
              {input("contactEmail", "property.contactEmail")}
              {input("contactLine", "property.lineId")}
            </div>
          </Card>
        </fieldset>
        <button type="submit" hidden aria-hidden />
      </form>
      {property ? (
        <ImageManager propertyId={property.id} images={property.images ?? []} editable={can.edit} />
      ) : (
        <p className="text-muted">{t("property.saveFirst")}</p>
      )}
    </div>
  );
}
