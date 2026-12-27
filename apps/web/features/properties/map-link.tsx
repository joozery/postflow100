"use client";

import { MapPin } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { api, ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

/** People paste a map link; the server turns it into coordinates. */
export function MapLink({ latitude, longitude, onChange, className }: {
  latitude: string; longitude: string; onChange: (latitude: string, longitude: string) => void; className?: string;
}) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [state, setState] = useState<{ busy?: boolean; error?: string }>({});

  // Wait until typing or pasting has stopped; an answer to older text is ignored.
  useEffect(() => {
    if (text.trim().length < 3) return;
    let current = true;
    const timer = setTimeout(async () => {
      setState({ busy: true });
      try {
        const found = await api<{ latitude: number; longitude: number }>("/properties/map-location", { method: "POST", body: { text } });
        if (!current) return;
        onChange(String(found.latitude), String(found.longitude));
        setState({});
        setText("");
      } catch (error) {
        if (!current) return;
        const code = error instanceof ApiError ? error.code : "";
        setState({ error: t(["INVALID_MAP_LINK", "NO_COORDINATES"].includes(code) ? `error.${code}` : "error.MAP_UNAVAILABLE") });
      }
    }, 600);
    return () => {
      current = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only new text starts a search
  }, [text]);

  const placed = latitude !== "" && longitude !== "";
  return (
    <div className={className}>
      <Field label={t("property.mapLink")} error={state.error}>
        <Input value={text} maxLength={2000} placeholder="https://maps.app.goo.gl/…" onChange={(e) => { setText(e.target.value); setState({}); }} />
      </Field>
      <div role="status" className="mt-1.5 flex min-h-7 flex-wrap items-center gap-2 text-xs text-muted">
        {state.busy ? t("property.mapSearching") : placed ? (
          <>
            <MapPin className="size-3.5 text-success" aria-hidden />
            <span className="tabular-nums">{t("property.coordinates", { latitude, longitude })}</span>
            <a className="text-primary underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${encodeURIComponent(`${latitude},${longitude}`)}`}>{t("property.viewMap")}</a>
            <Button size="sm" variant="ghost" onClick={() => onChange("", "")}>{t("property.clearMap")}</Button>
          </>
        ) : t("property.mapHint")}
      </div>
    </div>
  );
}
