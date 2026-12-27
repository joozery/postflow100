"use client";

import clsx from "clsx";
import { Check, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { useI18n } from "@/lib/i18n";
import { FACILITIES } from "./constants";

const split = (text: string) => text.split(",").map((f) => f.trim()).filter(Boolean);

/** The value stays one comma-separated text, as the form and the Excel file use it. */
export function FacilityPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useI18n();
  const [other, setOther] = useState("");
  const chosen = split(value);
  const all = [...FACILITIES, ...chosen.filter((f) => !(FACILITIES as readonly string[]).includes(f))];
  const add = () => {
    onChange([...new Set([...chosen, ...split(other)])].join(", "));
    setOther("");
  };
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-medium text-slate-700">{t("property.facilities")}</legend>
      <div className="flex flex-wrap gap-2">
        {all.map((name) => {
          const on = chosen.includes(name);
          return (
            <button
              key={name} type="button" aria-pressed={on}
              onClick={() => onChange((on ? chosen.filter((f) => f !== name) : [...chosen, name]).join(", "))}
              className={clsx("inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border px-3 text-sm disabled:cursor-default", on ? "border-primary bg-primary text-white" : "border-line bg-surface hover:border-slate-300")}
            >
              {on && <Check className="size-3.5" aria-hidden />}{name}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex max-w-md gap-2">
        <Input
          value={other} aria-label={t("property.otherFacility")} placeholder={t("property.otherFacility")}
          onChange={(e) => setOther(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
        />
        <Button onClick={add} disabled={!other.trim()}><Plus className="size-4" />{t("common.add")}</Button>
      </div>
    </fieldset>
  );
}
