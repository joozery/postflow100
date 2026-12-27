"use client";

import clsx from "clsx";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** The model house; `children` takes its place where 3D is not available. */
export function HeroModel({ label, children }: { label: string; children: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "none">("loading");

  useEffect(() => {
    let over = false;
    let stop: (() => void) | undefined;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    void import("./model").then(({ mount }) => {
      if (over) return;
      stop = mount(canvas.current!, reduced.matches);
      setState("ready");
    }).catch(() => { if (!over) setState("none"); });
    return () => {
      over = true;
      stop?.();
    };
  }, []);

  if (state === "none") return children;
  return <canvas ref={canvas} role="img" aria-label={label} className={clsx("aspect-[1.4] w-full transition-opacity duration-700", state === "ready" ? "opacity-100" : "opacity-0")} />;
}
