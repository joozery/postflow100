"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
import { bahtText } from "@/lib/baht-text";
import { choices, type Addresses } from "./address";
import { FacebookPost } from "./facebook-post";
import type { Property } from "@/types";
import { FacilityPicker } from "./facility-picker";
import { uploadAll } from "./image-upload";
import { MapLink } from "./map-link";
import { NewImages } from "./new-images";
import { LISTING_TYPES, PROPERTY_TYPES } from "./constants";
import { SavedContact, useSavedContact } from "./saved-contact";
import { propertySchema, toPayload, toValues, type PropertyValues } from "./form-values";

/** Connects the dropdown to react-hook-form; other props come from `Field`. */
function ControlledSelect({ name, control, ...props }: { name: keyof PropertyValues; control: Control<PropertyValues>; options: Option[] }) {
  const { field } = useController({ name, control });
  return <Select {...props} value={field.value} onChange={field.onChange} onBlur={field.onBlur} />;
}

const loadAddresses = async (): Promise<Addresses> => {
  const response = await fetch("/thai-addresses.json");
  if (!response.ok) throw new Error("addresses");
  return response.json();
};

/** A value typed by hand before there were lists stays selectable. */
const withCurrent = (names: string[], current: string) =>
  (current && !names.includes(current) ? [current, ...names] : names).map((v) => ({ value: v, label: v }));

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
  const [photos, setPhotos] = useState<File[]>([]); // of a property that is not saved yet
  const [uploaded, setUploaded] = useState<number | null>(null);
  const addresses = useQuery({ queryKey: ["thai-addresses"], queryFn: loadAddresses, staleTime: Infinity, gcTime: Infinity });
  const autosave = !!property && property.status === "draft" && can.edit;

  const form = useForm<PropertyValues>({ resolver: zodResolver(propertySchema), defaultValues: toValues(property), mode: "onBlur" });
  const { register, handleSubmit, formState, watch, setError, setValue } = form;

  const contact = useSavedContact(form, !property);

  const persist = useCallback(
    async (values: PropertyValues, status?: string) => {
      const body = { ...toPayload(values), ...(status ? { status } : {}) };
      const saved = property
        ? await api<Property>(`/properties/${property.id}`, { method: "PATCH", body })
        : await api<Property>("/properties", { method: "POST", body });
      await client.invalidateQueries({ predicate: (q) => /^\/(properties|dashboard)/.test(String(q.queryKey[0])) });
      // A code that is already in use comes back with a number behind it.
      if (values.code.trim() && saved.code !== values.code.trim()) {
        if (form.getValues("code") === values.code) form.setValue("code", saved.code);
        toast(t("property.codeChanged", { from: values.code.trim(), to: saved.code }));
      }
      return saved;
    },
    [client, property, form, t],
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
      if (!contact.check()) return;
      setBusy(true);
      try {
        await contact.saveTypedId();
        await queue.current;
        const saved = await persist(values, status);
        if (!property && photos.length) await uploadAll(saved.id, photos, setUploaded);
        toast(t("common.saved"));
        if (!property) router.replace(`/properties/${saved.id}`);
      } catch (error) {
        if (error instanceof ApiError && error.code === "INCOMPLETE_PROPERTY")
          for (const d of error.details ?? []) setError(d.field as FieldPath<PropertyValues>, { message: "validation.required" });
        toastError(error);
      } finally {
        setBusy(false);
        setUploaded(null);
      }
    }, () => toast(t("property.checkFields"), "error"))();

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
  const [deal, type, province, district, subdistrict, latitude, longitude, facilities, salePrice, rentalPrice, building] =
    watch(["listingType", "propertyType", "province", "district", "subdistrict", "latitude", "longitude", "facilities", "salePrice", "rentalPrice", "building"]);
  const watchPlace = { province, district, subdistrict };
  const places = choices(addresses.data ?? [], province, district);
  const change = (name: keyof PropertyValues, value: string) => setValue(name, value, { shouldDirty: true, shouldValidate: true });
  const placeSelect = (name: "province" | "district" | "subdistrict", names: string[], onPick: (value: string) => void) => (
    <Field label={t(`property.${name}`)} error={err(name)}>
      <Select value={watchPlace[name]} disabled={!can.edit || !names.length} onChange={onPick} options={[{ value: "", label: "—" }, ...withCurrent(names, watchPlace[name])]} />
    </Field>
  );
  const clearBelow = (...names: (keyof PropertyValues)[]) => names.forEach((n) => change(n, ""));
  const price = (name: "salePrice" | "rentalPrice", label: string, value: string) => (
    <div>
      {input(name, label, { inputMode: "decimal" })}
      <p className="mt-1 min-h-4 text-xs text-success" lang="th">{bahtText(value)}</p>
    </div>
  );
  // A price that no longer fits the kind of listing is only hidden once it is empty.
  const showSale = deal !== "rent" || salePrice !== "";
  const showRent = deal !== "sale" || rentalPrice !== "";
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
              {select("listingType", "property.listingType", LISTING_TYPES.map((v) => ({ value: v, label: t(`listing.${v}`) })))}
              {select("propertyType", "property.sellType", PROPERTY_TYPES.map((v) => ({ value: v, label: t(`type.${v}`) })))}
              {select("categoryId", "property.category", categories.map((c) => ({ value: c.id, label: c.name })))}
              {input("projectName", "property.projectName", { className: "sm:col-span-2" })}
              {(type === "condominium" || building !== "") && input("building", "property.building")}
              {showSale && price("salePrice", deal === "lease_transfer" ? "property.leasePrice" : "property.salePrice", salePrice)}
              {showRent && price("rentalPrice", "property.rentalPrice", rentalPrice)}
              {me?.role === "owner" && select("assignedAgentId", "property.agent", team.filter((m) => m.role === "agent").map((m) => ({ value: m.userId, label: m.name })))}
              <Field label={t("property.description")} error={err("description")} className="sm:col-span-2 lg:col-span-3">
                <Textarea rows={5} {...register("description")} />
              </Field>
              <p className="-mt-2 text-xs text-muted sm:col-span-2 lg:col-span-3">{t("property.addedToText")}</p>
            </div>
          </Card>
          <Card title={t("property.location")}>
            <div className={grid}>
              {addresses.isError ? (["province", "district", "subdistrict"] as const).map((n) => <div key={n}>{input(n, `property.${n}`)}</div>) : (
                <>
                  {placeSelect("province", places.provinces, (v) => { if (v !== province) { change("province", v); clearBelow("district", "subdistrict", "postalCode"); } })}
                  {placeSelect("district", places.districts, (v) => { if (v !== district) { change("district", v); clearBelow("subdistrict", "postalCode"); } })}
                  {placeSelect("subdistrict", places.subdistricts.map(([n]) => n), (v) => {
                    change("subdistrict", v);
                    change("postalCode", places.subdistricts.find(([n]) => n === v)?.[1] ?? "");
                  })}
                </>
              )}
              {input("postalCode", "property.postalCode", { inputMode: "numeric" })}
              {input("address", "property.address", { className: "sm:col-span-2" })}
              <MapLink className="sm:col-span-2 lg:col-span-3" latitude={latitude} longitude={longitude} onChange={(lat, lng) => { change("latitude", lat); change("longitude", lng); }} />
              <Field label={t("property.nearby")} className="sm:col-span-2 lg:col-span-3"><Textarea rows={3} placeholder={t("property.nearbyHint")} {...register("nearby")} /></Field>
            </div>
          </Card>
          <Card title={t("property.specifications")}>
            <div className={grid}>
              {(["bedrooms", "bathrooms", "parkingSpaces", "landArea", "usableArea", "floorNumber"] as const).map((n) => <div key={n}>{number(n)}</div>)}
              <div className="sm:col-span-2 lg:col-span-3"><FacilityPicker value={facilities} onChange={(v) => change("facilities", v)} /></div>
            </div>
          </Card>
          <Card title={t("property.contact")} actions={can.edit && <SavedContact.Button contact={contact} />}>
            <div className={grid}>
              {input("contactName", "property.contactName")}
              {input("contactPhone", "property.contactPhone")}
              {input("contactEmail", "property.contactEmail")}
              {input("contactLine", "property.lineId")}
              {can.edit && <SavedContact.NationalId contact={contact} />}
            </div>
          </Card>
        </fieldset>
        <button type="submit" hidden aria-hidden />
      </form>
      {property ? (
        <ImageManager propertyId={property.id} images={property.images ?? []} editable={can.edit} />
      ) : (
        <NewImages files={photos} onChange={setPhotos} disabled={busy || !can.edit} />
      )}
      {can.edit && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
          {uploaded !== null && <span role="status" className="mr-auto text-muted tabular-nums">{t("property.uploadingCount", { done: uploaded + 1, count: photos.length })}</span>}
          {property?.status === "active" ? (
            <Button variant="primary" loading={busy} onClick={() => void save()}>{t("common.save")}</Button>
          ) : (
            <>
              <Button loading={busy} onClick={() => void save(property ? "draft" : undefined)}>{t("property.saveDraft")}</Button>
              <Button variant="primary" loading={busy} onClick={() => void save("active")}>{t("property.activate")}</Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
