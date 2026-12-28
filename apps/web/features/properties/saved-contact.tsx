"use client";

import { useQueryClient } from "@tanstack/react-query";
import { BookmarkCheck } from "lucide-react";
import { useEffect, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Button as PlainButton } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { toast, toastError } from "@/components/ui/toast";
import { useCan, useGet } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { PropertyValues } from "./form-values";
import { validNationalId } from "./national-id";

interface Contact { name: string; phone: string; email: string; lineId: string }
interface Saved { contact: Contact | null; nationalIdEnding: string }

/** The person's own contact details: filled in on a new property, and saved from the same place. */
export function useSavedContact(form: UseFormReturn<PropertyValues>, fill: boolean) {
  const client = useQueryClient();
  const can = useCan();
  const saved = useGet<Saved>("/contact", { enabled: can.edit }).data;
  const [nationalId, setNationalId] = useState("");
  const [wrong, setWrong] = useState(false);
  const [saving, setSaving] = useState(false);

  const contact = saved?.contact;
  const { getValues, setValue } = form;
  useEffect(() => {
    if (!fill || !contact) return;
    const values = { contactName: contact.name, contactPhone: contact.phone, contactEmail: contact.email, contactLine: contact.lineId };
    for (const name of Object.keys(values) as (keyof typeof values)[]) if (!getValues(name)) setValue(name, values[name]);
  }, [fill, contact, getValues, setValue]);

  const check = () => {
    const ok = !nationalId.trim() || validNationalId(nationalId);
    setWrong(!ok);
    return ok;
  };
  const patch = async (body: { contact?: Contact; nationalId?: string }) => {
    client.setQueryData(["/contact"], await api<Saved>("/contact", { method: "PATCH", body }));
    if (body.nationalId !== undefined) setNationalId("");
  };
  const typedId = () => (nationalId.trim() ? { nationalId } : {});
  const run = async (body: Parameters<typeof patch>[0], done: string) => {
    setSaving(true);
    try {
      await patch(body);
      toast(done);
    } catch (error) {
      toastError(error);
    } finally {
      setSaving(false);
    }
  };
  return {
    ending: saved?.nationalIdEnding ?? "", nationalId, wrong, saving, check,
    type: (value: string) => { setNationalId(value); setWrong(false); },
    /** Saving the property must not lose a number that was just typed. */
    saveTypedId: async () => { if (nationalId.trim()) await patch(typedId()); },
    remember: async (done: string) => {
      if (!check() || !(await form.trigger(["contactName", "contactPhone", "contactEmail", "contactLine"]))) return;
      const [name, phone, email, lineId] = getValues(["contactName", "contactPhone", "contactEmail", "contactLine"]);
      await run({ contact: { name, phone, email, lineId }, ...typedId() }, done);
    },
    removeId: (done: string) => run({ nationalId: "" }, done),
  };
}
type SavedState = ReturnType<typeof useSavedContact>;

function Button({ contact }: { contact: SavedState }) {
  const { t } = useI18n();
  return (
    <PlainButton loading={contact.saving} onClick={() => void contact.remember(t("property.contactRemembered"))}>
      <BookmarkCheck className="size-4" />{t("property.contactRemember")}
    </PlainButton>
  );
}

function NationalId({ contact }: { contact: SavedState }) {
  const { t } = useI18n();
  return (
    <div>
      <Field label={t("property.nationalId")} error={contact.wrong ? t("validation.nationalId") : undefined}>
        <Input inputMode="numeric" autoComplete="off" maxLength={17} value={contact.nationalId}
          placeholder={contact.ending && t("property.nationalIdSaved", { ending: contact.ending })}
          onChange={(e) => contact.type(e.target.value)} onBlur={contact.check} />
      </Field>
      <p className="mt-1 text-xs text-muted">
        {t("property.nationalIdHint")}
        {contact.ending && (
          <button type="button" disabled={contact.saving} className="ml-2 text-error underline" onClick={() => void contact.removeId(t("common.done"))}>
            {t("property.nationalIdRemove")}
          </button>
        )}
      </p>
    </div>
  );
}

export const SavedContact = { Button, NationalId };
