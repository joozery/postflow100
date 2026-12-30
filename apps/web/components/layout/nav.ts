import {
  Activity, AlertCircle, BarChart3, Bell, BookOpen, Building2, Cable, CalendarClock, CheckCircle2, CreditCard,
  FilePen, FileSpreadsheet, FolderTree, Gauge, Globe, History, LayoutDashboard, LineChart, ListOrdered,
  Link2, type LucideIcon, PlusSquare, Send, Settings, ShieldCheck, Wifi,
} from "lucide-react";

export interface NavItem {
  href: string;
  key: string;
  icon: LucideIcon;
  superAdmin?: boolean;
}

export const NAV: { group: string; items: NavItem[] }[] = [
  { group: "nav.overview", items: [
    { href: "/dashboard", key: "nav.dashboard", icon: LayoutDashboard },
    { href: "/how-to", key: "nav.howTo", icon: BookOpen },
  ] },
  {
    group: "nav.propertyManagement",
    items: [
      { href: "/properties", key: "nav.allProperties", icon: Building2 },
      { href: "/shortlists", key: "nav.shortlists", icon: Link2 },
      { href: "/properties/new", key: "nav.createProperty", icon: PlusSquare },
      { href: "/properties/drafts", key: "nav.drafts", icon: FilePen },
      { href: "/properties/categories", key: "nav.categories", icon: FolderTree },
      { href: "/properties/import", key: "nav.import", icon: FileSpreadsheet },
    ],
  },
  {
    group: "nav.publishing",
    items: [
      { href: "/publishing/new", key: "nav.newCampaign", icon: Send },
      { href: "/publishing/queue", key: "nav.queue", icon: ListOrdered },
      { href: "/publishing/scheduled", key: "nav.scheduled", icon: CalendarClock },
      { href: "/publishing/published", key: "nav.published", icon: CheckCircle2 },
      { href: "/publishing/failed", key: "nav.failed", icon: AlertCircle },
      { href: "/publishing/history", key: "nav.history", icon: History },
    ],
  },
  {
    group: "nav.integrations",
    items: [
      { href: "/integrations/websites", key: "nav.websites", icon: Globe },
      { href: "/integrations/accounts", key: "nav.accounts", icon: Cable },
      { href: "/integrations/status", key: "nav.connectionStatus", icon: Wifi },
    ],
  },
  {
    group: "nav.analytics",
    items: [
      { href: "/analytics/publishing", key: "nav.reports", icon: BarChart3 },
      { href: "/analytics/websites", key: "nav.websitePerformance", icon: Gauge },
      { href: "/analytics/properties", key: "nav.propertyPerformance", icon: LineChart },
    ],
  },
  {
    group: "nav.management",
    items: [
      { href: "/subscription", key: "nav.subscription", icon: CreditCard },
      { href: "/notifications", key: "nav.notifications", icon: Bell },
      { href: "/activity", key: "nav.activity", icon: Activity },
      { href: "/settings", key: "nav.settings", icon: Settings },
      { href: "/admin", key: "nav.admin", icon: ShieldCheck, superAdmin: true },
    ],
  },
];

export const findNavItem = (path: string) => NAV.flatMap((g) => g.items.map((item) => ({ group: g.group, item }))).find((e) => e.item.href === path);
