"use client";

import { useParams } from "next/navigation";
import { ErrorState, Skeleton } from "@/components/ui/misc";
import { PropertyEditor } from "@/features/properties/property-editor";
import { useGet } from "@/hooks/use-api";
import type { Property } from "@/types";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const property = useGet<Property>(`/properties/${id}`);
  if (property.isError) return <ErrorState error={property.error} />;
  // `placeholderData` may still hold the previous property while navigating.
  if (!property.data || property.data.id !== id) return <Skeleton rows={8} />;
  return <PropertyEditor key={id} property={property.data} />;
}
