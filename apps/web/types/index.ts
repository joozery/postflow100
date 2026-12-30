export type Role = "owner" | "agent" | "viewer";

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Me {
  id: string;
  name: string;
  email: string;
  role: Role;
  isSuperAdmin: boolean;
  organization: { id: string; name: string; logoUrl?: string | null };
  plan: string;
  subscriptionActive: boolean;
}

export interface PaymentInfo {
  accountName: string;
  promptpayId: string;
  bankCode: string;
  accountNumber: string;
}

export interface Payment {
  id: string;
  amountThb: number;
  months?: number;
  slipCheck?: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

export interface Billing {
  coupon: string | null;
  active: boolean;
  suspended: boolean;
  expiresAt: string | null;
  options: { months: number; days: number; priceThb: number; fullPriceThb?: number }[];
  paymentInfo: Partial<PaymentInfo>;
  payments: Payment[];
}

export interface PropertyImage {
  id: string;
  url: string;
  filename: string;
  order: number;
  isCover: boolean;
  size: number;
  /** Keys of websites that must not receive this photo. */
  skipWebsites: string[];
}

export interface Property {
  id: string;
  code: string;
  status: "draft" | "active" | "archived";
  title?: string;
  description?: string;
  propertyType?: string;
  listingType?: "sale" | "rent" | "sale_rent" | "lease_transfer";
  salePrice?: number | null;
  rentalPrice?: number | null;
  province?: string;
  district?: string;
  subdistrict?: string;
  postalCode?: string;
  address?: string;
  projectName?: string;
  building?: string;
  latitude?: number | null;
  longitude?: number | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  parkingSpaces?: number | null;
  landArea?: number | null;
  usableArea?: number | null;
  floorNumber?: number | null;
  facilities?: string[];
  nearbyLocations?: { name: string; distanceKm?: number | null }[];
  contact?: { name: string; phone: string; email: string; lineId: string } | null;
  categoryId?: string | null;
  assignedAgentId?: string | null;
  updatedAt: string;
  coverUrl?: string | null;
  publishing?: { success: number; total: number };
  images?: PropertyImage[];
  missingForPublish?: string[];
}

export type JobStatus =
  | "draft" | "scheduled" | "queued" | "processing" | "authenticating" | "uploading_images"
  | "publishing" | "verification_required" | "success" | "failed" | "cancelled";

export interface Job {
  id: string;
  campaignId: string;
  propertyId: string;
  propertyCode: string;
  propertyTitle: string;
  accountLabel: string;
  websiteName: string;
  websiteKey: string;
  action: "publish" | "update" | "renew" | "delete";
  status: JobStatus;
  progress: number;
  attempts: number;
  message: string;
  errorCode: string | null;
  mustCheckByHand?: boolean;
  awaitsApproval?: boolean;
  publishedUrl?: string;
  scheduledAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  cancelRequested: boolean;
  challenge?: { image: string; expiresAt: string };
}

export type SiteStage = "ready" | "testing" | "waiting" | "unavailable";

export interface CatalogSite {
  domain: string;
  note: string;
  /** The integration, when there is one. */
  key: string | null;
  stage: SiteStage;
  canTrial: boolean;
  reason: { th: string; en: string } | null;
  maxImages: number;
}

export interface JobList extends Page<Job> {
  summary: Partial<Record<JobStatus, number>>;
}

export interface Listing {
  id: string;
  propertyCode: string;
  propertyTitle: string;
  websiteName: string;
  accountLabel: string;
  url: string;
  externalId: string;
  publishedAt: string;
  renewedAt: string | null;
  autoRenew?: boolean;
  shownUrl: string;
  actions: ("update" | "renew" | "delete")[];
}

/** One property with every website it is live on. */
export interface PublishedProperty {
  propertyId: string;
  code: string;
  title: string;
  listingType: string | null;
  price: number | null;
  district: string | null;
  province: string | null;
  coverUrl: string | null;
  listings: Listing[];
}

export interface PublishedSummary {
  listings: number;
  properties: number;
  autoRenew: number;
  renewable: number;
  websites: { key: string; name: string; count: number }[];
}

export interface FieldSpec {
  name: string;
  label: string;
  kind: "text" | "password" | "select";
  required: boolean;
  options: string[];
}

export interface Website {
  key: string;
  name: string;
  method: string;
  isDemo: boolean;
  isTrial: boolean;
  requiresAnswer: boolean;
  /** Each listing costs the connected account credits. */
  usesCredits: boolean;
  capabilities: string[];
  rateLimitPerMinute: number;
  credentialFields: FieldSpec[];
  settingFields: FieldSpec[];
  customFields: FieldSpec[];
}

export interface Account {
  id: string;
  websiteKey: string;
  label: string;
  status: "pending" | "connected" | "error" | "verification_required";
  lastCheckedAt: string | null;
  lastError: string | null;
  createdAt: string;
}

export interface Member {
  id: string;
  userId: string;
  role: Role;
  name: string;
  email: string;
}

export interface Notification {
  id: string;
  kind: JobStatus;
  title: string;
  message: string;
  link: string;
  readAt: string | null;
  createdAt: string;
}

export interface Activity {
  id: string;
  userName: string;
  action: string;
  target: string;
  createdAt: string;
}

export interface DailyCount {
  date: string;
  success: number;
  failed: number;
}

export interface Dashboard {
  kpis: {
    properties: number;
    publishedProperties: number;
    activeJobs: number;
    successful: number;
    failed: number;
    connectedWebsites: number;
  };
  recentProperties: Property[];
  activeJobs: Job[];
  accounts: Account[];
  chart: DailyCount[];
  activity: Activity[];
  upcoming: Job[];
}

export interface ShortlistContact {
  name: string;
  phone: string;
  lineId: string;
}

/** Properties picked for one customer, behind a public link. */
export interface Shortlist {
  id: string;
  token: string;
  title: string;
  message: string;
  propertyIds: string[];
  contact: ShortlistContact;
  showLocation: boolean;
  active: boolean;
  createdAt: string;
  count: number;
  covers: string[];
  opens: number;
  people: number;
  lastOpenedAt: string | null;
}

export interface ShortlistDetail extends Shortlist {
  properties: Property[];
  propertyPeople: Record<string, number>;
}

type Nullable<T> = { [K in keyof T]?: T[K] | null };

/** A property as customers see it: no owner, no status, and no exact place unless it is shared. */
export type SharedProperty = { id: string } & Nullable<Pick<Property,
  | "code" | "title" | "description" | "propertyType" | "listingType" | "salePrice" | "rentalPrice" | "province"
  | "district" | "subdistrict" | "projectName" | "building" | "bedrooms" | "bathrooms" | "parkingSpaces" | "landArea"
  | "usableArea" | "floorNumber" | "facilities" | "nearbyLocations" | "address" | "latitude" | "longitude">>;

export interface SharedHeader {
  title: string;
  message: string;
  contact: ShortlistContact;
  organization: { name: string; logoUrl: string | null };
}

export interface SharedList extends SharedHeader {
  properties: (SharedProperty & { coverUrl: string | null })[];
}

export interface SharedDetail extends SharedHeader {
  property: SharedProperty & { images: string[] };
  position: number;
  total: number;
  previousId: string | null;
  nextId: string | null;
}
