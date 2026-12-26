import Image from "next/image";

export function Brand({ dark = false, collapsed = false, organization }: {
  dark?: boolean;
  collapsed?: boolean;
  organization?: string;
}) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Image src="/icon.svg" alt={collapsed ? "POST100" : ""} width={36} height={36} unoptimized className="shrink-0" />
      {!collapsed && (
        <span className="min-w-0 leading-tight">
          <span className={`block text-xl font-extrabold tracking-[-0.045em] ${dark ? "text-white" : "text-sidebar"}`}>
            POST<span className={dark ? "text-blue-300" : "text-primary"}>100</span>
          </span>
          {organization && <span className="block truncate text-xs text-slate-400">{organization}</span>}
        </span>
      )}
    </span>
  );
}
