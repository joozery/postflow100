"use client";

import clsx from "clsx";
import { ArrowRight, Pause, Play, SlidersHorizontal, Volume2, VolumeX } from "lucide-react";
import { Popover } from "radix-ui";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { LinkButton } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import type { Stage } from "./sculpture";
import type { Sound } from "./sound";

const BARS = 24;
const MODES = ["modeChrome", "modeWire", "modeVortex"] as const;
const SLIDERS = ["warp", "speed", "glow"] as const;
const round = "inline-flex size-11 items-center justify-center rounded-md hover:bg-white/10";

/**
 * The opening and the steps share one stage: a house drawn by the graphics card that stays in
 * view behind both, and takes a new form at every step.
 */
export function Opening({ sound, playing, failed, onSound, children }: {
  sound: RefObject<Sound | null>;
  playing: boolean;
  failed: boolean;
  onSound: () => void;
  children: ReactNode;
}) {
  const { t, lang } = useI18n();
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage>({ mode: 0, warp: 0.2, speed: 0.4, glow: 0.5, paused: false, travel: 0 });
  const picked = useRef(0);
  const [mode, setMode] = useState(0);
  const [paused, setPaused] = useState(false);
  const [flat, setFlat] = useState(false);
  const [look, setLook] = useState({ warp: 0.2, speed: 0.4, glow: 0.5 });

  useEffect(() => {
    let over = false;
    const undo: (() => void)[] = [];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const follow = () => {
      stage.current.paused = reduced.matches;
      setPaused(reduced.matches);
    };
    follow();
    reduced.addEventListener("change", follow);
    undo.push(() => reduced.removeEventListener("change", follow));

    const lines = [...root.current!.querySelectorAll<HTMLElement>("[data-line]")];
    const bars = [...root.current!.querySelectorAll<HTMLElement>("[data-bar]")];
    const heights = Array<number>(BARS).fill(0);
    void import("./sculpture").then(({ mount }) => {
      if (over) return;
      undo.push(mount(canvas.current!, stage.current, () => sound.current?.bands() ?? null, (heard) => {
        // Each line of the headline follows its own part of the music.
        [heard.bass, heard.mid, heard.high].forEach((value, i) => {
          const line = lines[i];
          if (!line) return;
          line.style.fontWeight = String(Math.round(80 - Math.min(1, value * 1.5) * 42) * 10);
          line.style.transform = `scaleX(${1 + value * 0.07})`;
        });
        if (sound.current) sound.current.spectrum(heights);
        else heights.fill(0);
        bars.forEach((bar, i) => { bar.style.transform = `scaleY(${Math.max(0.08, heights[i])})`; });
      }));
    }).catch(() => {
      // No WebGL: the page is complete without the house, so its controls go too.
      if (!over) setFlat(true);
    });

    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (over) return;
      gsap.registerPlugin(ScrollTrigger);
      const context = gsap.context(() => {
        const [first, second] = [...root.current!.children].slice(1);
        ScrollTrigger.create({
          trigger: second, start: "top bottom", end: "top 25%",
          onUpdate: (self) => { stage.current.travel = self.progress; },
        });
        const show = (next: number) => {
          stage.current.mode = next;
          setMode(next);
        };
        gsap.utils.toArray<HTMLElement>("[data-step]").forEach((step, i) => ScrollTrigger.create({
          trigger: step, start: "top 60%", end: "bottom 60%",
          onEnter: () => show(i), onEnterBack: () => show(i),
          onLeaveBack: () => { if (i === 0) show(picked.current); },
        }));
        // The headline comes apart as it is scrolled away.
        if (!reduced.matches) gsap.utils.toArray<HTMLElement>("[data-drift]").forEach((line, i) => gsap.to(line, {
          xPercent: [-14, 22, -8][i], ease: "none",
          scrollTrigger: { trigger: first, start: "top top", end: "bottom top", scrub: 0.4 },
        }));
      }, root);
      undo.push(() => context.revert());
    });
    return () => {
      over = true;
      undo.forEach((run) => run());
    };
  }, [sound]);

  return (
    <div ref={root} className="relative bg-sidebar text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="sticky top-0 h-svh"><canvas ref={canvas} className="size-full" /></div>
      </div>

      <section className="relative mx-auto flex min-h-svh w-full max-w-[1500px] flex-col px-5 pt-20 select-none sm:px-10">
        <h1 key={lang} className={clsx("mt-auto pt-[31svh] pb-6 leading-[1.17] font-extrabold whitespace-nowrap max-sm:pb-3 lg:my-auto lg:pt-6", lang === "th" ? "text-[min(14.2vw,11svh)] lg:text-[min(9.4vw,17svh)]" : "text-[min(12.8vw,11svh)] lg:text-[min(8.6vw,17svh)]")}>
          {["title1", "title2", "title3"].map((key, i) => (
            <span key={key} data-drift className="block">
              <span className="block animate-[home-in_900ms_cubic-bezier(.16,1,.3,1)_backwards] motion-reduce:animate-none" style={{ animationDelay: `${i * 90}ms` }}>
                <span data-line className="block origin-left [text-shadow:0_0_40px_rgb(11_18_32/0.55)]">{t(`home.${key}`)}</span>
              </span>
            </span>
          ))}
        </h1>

        <div className="flex flex-col gap-5 pb-5 lg:gap-6 lg:pb-7 lg:flex-row lg:items-end lg:justify-between">
          <p className="max-w-lg text-base leading-relaxed text-blue-50 sm:text-lg">{t("home.lead")}</p>
          <div className="flex shrink-0 flex-wrap gap-3">
            <LinkButton href="/register" variant="primary" className="h-12 px-6 text-base">{t("home.start")}<ArrowRight className="size-4" aria-hidden /></LinkButton>
            <a href="#how" className="inline-flex h-12 items-center rounded-md border border-blue-200/40 bg-sidebar/40 px-6 font-medium hover:bg-white/10">{t("home.seeHow")}</a>
          </div>
        </div>

        <div className="flex items-center gap-x-4 border-t border-white/20 py-2 sm:py-3 text-sm">
          <button type="button" onClick={onSound} aria-pressed={playing} className="-ml-3 inline-flex h-11 items-center gap-2.5 rounded-md px-3 font-semibold hover:bg-white/10">
            {playing ? <Volume2 className="size-5" aria-hidden /> : <VolumeX className="size-5" aria-hidden />}
            <span className={failed ? "" : "max-[430px]:sr-only"}>{t(failed ? "home.soundFail" : playing ? "home.soundOff" : "home.soundOn")}</span>
          </button>
          <span aria-hidden className={clsx("hidden h-8 flex-1 items-end gap-[3px]", !flat && "sm:flex")}>
            {Array.from({ length: BARS }, (_, i) => <i key={i} data-bar className="h-full max-w-2 flex-1 origin-bottom bg-sky-300" style={{ transform: "scaleY(0.08)" }} />)}
          </span>
          <div role="group" className={clsx("ml-auto items-center", flat ? "hidden" : "flex")}>
            {MODES.map((key, i) => (
              <button
                key={key} type="button" aria-pressed={mode === i}
                onClick={() => { picked.current = i; stage.current.mode = i; setMode(i); }}
                className={clsx("h-11 rounded-md px-2.5 font-medium sm:px-3.5", mode === i ? "text-white underline decoration-sky-300 decoration-2 underline-offset-8" : "text-blue-200/80 hover:text-white")}
              >{t(`home.${key}`)}</button>
            ))}
            <Popover.Root>
              <Popover.Trigger className={round} aria-label={t("home.adjust")} title={t("home.adjust")}><SlidersHorizontal className="size-5" aria-hidden /></Popover.Trigger>
              <Popover.Portal>
                <Popover.Content side="top" align="end" sideOffset={8} className="z-40 w-64 space-y-4 rounded-lg border border-white/15 bg-[#101a30] p-5 text-sm text-white shadow-2xl">
                  {SLIDERS.map((key) => (
                    <label key={key} className="block">
                      {t(`home.${key}`)}
                      <input
                        type="range" min={0} max={1} step={0.01} value={look[key]}
                        onChange={(e) => {
                          const value = Number(e.target.value);
                          stage.current[key] = value;
                          setLook((old) => ({ ...old, [key]: value }));
                        }}
                        className="mt-1 block w-full accent-sky-300"
                      />
                    </label>
                  ))}
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
            <button
              type="button" className={round} aria-label={t(paused ? "home.motionPlay" : "home.motionPause")} title={t(paused ? "home.motionPlay" : "home.motionPause")}
              onClick={() => { stage.current.paused = !paused; setPaused(!paused); }}
            >{paused ? <Play className="size-5" aria-hidden /> : <Pause className="size-5" aria-hidden />}</button>
          </div>
        </div>
      </section>

      {children}
    </div>
  );
}
