"use client";

import { Plus } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { useCan } from "@/hooks/use-api";
import { useI18n } from "@/lib/i18n";
import { PropertyTable } from "./property-table";

export function PropertiesPage({ query, drafts }: { query?: string; drafts?: boolean }) {
  const { t } = useI18n();
  const can = useCan();
  return (
    <>
      <PageHeader
        title={t(drafts ? "nav.drafts" : "nav.allProperties")}
        actions={can.edit && <LinkButton variant="primary" href="/properties/new"><Plus className="size-4" />{t("nav.createProperty")}</LinkButton>}
      />
      <PropertyTable initialQuery={query} fixedStatus={drafts ? "draft" : undefined} />
    </>
  );
}
