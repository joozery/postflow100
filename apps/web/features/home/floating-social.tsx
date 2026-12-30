"use client";

import clsx from "clsx";
import * as m from "motion/react-m";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { SOCIAL } from "@/lib/social";

/** Stays in the corner while reading, and leaves when the footer, with its own LINE button, comes up. */
export function FloatingSocial() {
  const { t } = useI18n();
  const nav = useRef<HTMLElement>(null);
  const [away, setAway] = useState(false);

  useEffect(() => {
    const footer = nav.current?.parentElement?.querySelector("footer");
    if (!footer) return;
    const sight = new IntersectionObserver(([entry]) => setAway(entry.isIntersecting));
    sight.observe(footer);
    return () => sight.disconnect();
  }, []);

  return (
    <nav ref={nav} aria-label={t("home.social")} inert={away} className={clsx("fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 transition-[opacity,translate] duration-300 motion-reduce:transition-none sm:right-6 sm:bottom-6", away && "translate-y-4 opacity-0")}>
      <ul className="flex flex-col-reverse items-end gap-3">
        {SOCIAL.map(({ name, url, color, icon }, i) => (
          <m.li key={name} data-reveal initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} whileTap={{ scale: 0.92 }} transition={{ type: "spring", stiffness: 320, damping: 18, delay: 0.9 + i * 0.08 }}>
            <a href={url} target="_blank" rel="noopener noreferrer" aria-label={t("home.socialOpen", { name })} className="group flex items-center gap-3">
              <span className="rounded-lg bg-[#0f1f3d] px-3 py-1.5 text-sm font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:hidden" aria-hidden>{t("home.socialOpen", { name })}</span>
              <span className={clsx("grid size-14 place-items-center rounded-full text-white shadow-[0_10px_28px_-8px_#0f1f3d99] ring-2 ring-white transition-transform group-hover:scale-105 motion-reduce:transition-none", color)}>
                <svg viewBox="0 0 24 24" className="size-7" fill="currentColor" aria-hidden><path d={icon} /></svg>
              </span>
            </a>
          </m.li>
        ))}
      </ul>
    </nav>
  );
}
