import { z } from "zod";
import type { Property } from "@/types";
import { bareName, fullProvince } from "./address";

/** Inputs hold strings; `toPayload` converts them to the API's types. */
const numeric = z.string().refine((v) => v === "" || Number.isFinite(Number(v)), "validation.number");
const positive = numeric.refine((v) => v === "" || Number(v) >= 0, "validation.number");
const integer = positive.refine((v) => v === "" || Number.isInteger(Number(v)), "validation.integer");

export const propertySchema = z.object({
  code: z.string().max(40),
  title: z.string().max(200),
  description: z.string().max(10_000),
  propertyType: z.string(),
  listingType: z.string(),
  salePrice: positive,
  rentalPrice: positive,
  province: z.string().max(100),
  district: z.string().max(100),
  subdistrict: z.string().max(100),
  postalCode: z.string().regex(/^(\d{5})?$/, "validation.postalCode"),
  address: z.string().max(500),
  projectName: z.string().max(150),
  building: z.string().max(60),
  latitude: numeric.refine((v) => v === "" || Math.abs(Number(v)) <= 90, "validation.number"),
  longitude: numeric.refine((v) => v === "" || Math.abs(Number(v)) <= 180, "validation.number"),
  bedrooms: integer,
  bathrooms: integer,
  parkingSpaces: integer,
  landArea: positive,
  usableArea: positive,
  floorNumber: numeric.refine((v) => v === "" || Number.isInteger(Number(v)), "validation.integer"),
  facilities: z.string(),
  nearby: z.string(),
  contactName: z.string().max(100),
  contactPhone: z.string().max(40),
  contactEmail: z.string().max(120),
  contactLine: z.string().max(60),
  categoryId: z.string(),
  assignedAgentId: z.string(),
});
export type PropertyValues = z.infer<typeof propertySchema>;

const NUMBERS = ["salePrice", "rentalPrice", "latitude", "longitude", "bedrooms", "bathrooms", "parkingSpaces", "landArea", "usableArea", "floorNumber"] as const;
const TEXTS = ["code", "title", "description", "province", "district", "subdistrict", "postalCode", "address", "projectName", "building"] as const;

export function toValues(property?: Property): PropertyValues {
  const text = (v: unknown) => (v === null || v === undefined ? "" : String(v));
  const values = Object.fromEntries(Object.keys(propertySchema.shape).map((k) => [k, ""])) as PropertyValues;
  if (!property) return values;
  for (const key of [...TEXTS, ...NUMBERS, "propertyType", "listingType", "categoryId", "assignedAgentId"] as const) values[key] = text(property[key]);
  values.province = fullProvince(values.province);
  values.district = bareName(values.district);
  values.subdistrict = bareName(values.subdistrict);
  values.facilities = (property.facilities ?? []).join(", ");
  values.nearby = (property.nearbyLocations ?? []).map((n) => (n.distanceKm === null || n.distanceKm === undefined ? n.name : `${n.name} | ${n.distanceKm}`)).join("\n");
  values.contactName = property.contact?.name ?? "";
  values.contactPhone = property.contact?.phone ?? "";
  values.contactEmail = property.contact?.email ?? "";
  values.contactLine = property.contact?.lineId ?? "";
  return values;
}

export function toPayload(values: PropertyValues): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const key of TEXTS) payload[key] = values[key].trim();
  for (const key of NUMBERS) payload[key] = values[key] === "" ? null : Number(values[key]);
  for (const key of ["propertyType", "listingType", "categoryId", "assignedAgentId"] as const) payload[key] = values[key] || null;
  payload.facilities = values.facilities.split(",").map((f) => f.trim()).filter(Boolean);
  payload.nearbyLocations = values.nearby.split("\n").map((line) => {
    const [name = "", distance = ""] = line.split("|").map((p) => p.trim());
    const km = Number(distance);
    return { name, distanceKm: distance && Number.isFinite(km) ? km : null };
  }).filter((n) => n.name);
  payload.contact = { name: values.contactName, phone: values.contactPhone, email: values.contactEmail, lineId: values.contactLine };
  return payload;
}
