import type { Activity, DailyCount, Job, Payment, PaymentInfo } from "@/types";

export const STATES = ["active", "expiring", "expired", "unpaid", "suspended"] as const;
export type State = (typeof STATES)[number];
export const JOB_GROUPS = ["active", "attention", "failed", "success"] as const;

export interface CustomerRow {
  id: string;
  name: string;
  createdAt: string;
  endsAt: string | null;
  planCode: string | null;
  state: State;
  ownerName: string;
  ownerEmail: string;
  isAdmin: boolean;
  properties: number;
  listings: number;
  jobsThisMonth: number;
}

export interface CustomerDetail extends CustomerRow {
  members: { id: string; role: string; name: string; email: string }[];
  accounts: { id: string; websiteKey: string; label: string; status: string; lastError?: string | null; lastCheckedAt?: string | null }[];
  activity: Activity[];
  plans: { code: string; name: string }[];
}

export interface OverviewData {
  attention: { payments: number; expiring: number; failedJobs: number; verification: number; accounts: number };
  kpis: { customers: number; paying: number; newCustomers: number; revenue: number; revenueBefore: number; listings: number; activeJobs: number };
  revenue: { month: string; amountThb: number }[];
  daily: DailyCount[];
  latest: CustomerRow[];
}

export type AdminPayment = Payment & { organizationId: string; organizationName: string; slipUrl: string; coupon?: string | null; days: number; reviewedAt: string | null };
export type AdminJob = Job & { organizationId: string; organizationName: string };

export const OUTCOMES = ["failed", "unsure", "success", "waiting", "cancelled"] as const;
export type Outcome = (typeof OUTCOMES)[number];
export interface Usage {
  date: string;
  total: number;
  websites: number;
  properties: number;
  counts: Record<Outcome, number>;
  items: (Job & { outcome: Outcome; usedAt: string })[];
}

export interface WebsiteStats {
  key: string;
  name: string;
  success: number;
  failed: number;
  avgMs: number | null;
  lastAt: string | null;
  lastError: string;
  connected: number;
  broken: number;
  listings: number;
}

export interface Package { months: number; days: number; priceThb: number }
export interface Coupon { id: string; code: string; monthlyPriceThb: number; expiresAt: string | null; active: boolean; used: number }
export interface PricingData { options: Package[]; /** Approved payments by number of months. */ sold: Record<string, number>; coupons: Coupon[]; paymentInfo: Partial<PaymentInfo> }
