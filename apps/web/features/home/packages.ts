export interface Packages {
  options: { months: number; days: number; priceThb: number }[];
  limits: { properties: number; monthlyJobs: number; members: number };
}

/** The first values of `subscription_plans` (services/api/app/services/plans.py), for when the API does not answer. */
const USUAL: Packages = {
  options: [{ months: 1, days: 30, priceThb: 1200 }, { months: 6, days: 180, priceThb: 7200 }, { months: 12, days: 365, priceThb: 10_000 }],
  limits: { properties: 2000, monthlyJobs: 20_000, members: 1 },
};

/** Server only. Prices are edited in the admin pages, so they are read from the API and kept for five minutes. */
export async function getPackages(): Promise<Packages> {
  try {
    const response = await fetch(`${process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8100"}/api/v1/billing/packages`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(2000),
    });
    return response.ok ? ((await response.json()) as Packages) : USUAL;
  } catch {
    return USUAL;
  }
}
