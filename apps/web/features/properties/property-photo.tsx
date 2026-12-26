"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";

export function PropertyPhoto({ src, alt, className }: {
  src?: string | null;
  alt: string;
  className: string;
}) {
  const { t } = useI18n();
  const [failed, setFailed] = useState<string>();
  if (src && failed !== src) {
    // Signed URLs expire and should bypass the image optimizer.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={className} onError={() => setFailed(src)} />;
  }

  const label = src ? t("property.photoUnavailable") : t("property.noPhoto");
  return (
    <svg viewBox="0 0 112 80" role="img" aria-label={label} className={className} preserveAspectRatio="xMidYMid slice">
      <title>{alt ? `${alt} — ${label}` : label}</title>
      <path fill="#eaf3ff" d="M0 0h112v80H0z" />
      <circle cx="84" cy="19" r="9" fill="#ffcf78" />
      <path fill="#bed9fd" d="M0 47Q29 33 60 50T112 40v40H0z" />
      <path fill="#91baf5" d="M0 61Q43 70 81 52T112 50v30H0z" />
      <path fill="white" d="M29 40l24-20 24 20v23H29z" />
      <path fill="none" stroke="#4269b0" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" d="M23 44l30-25 30 25" />
      <path fill="#6394df" d="M39 44h11v19H39zm18 0h11v10H57z" />
      <path stroke="#4269b0" strokeWidth="4" strokeLinecap="round" d="M22 64h63" />
    </svg>
  );
}
