"use client";

import { LazyMotion, MotionConfig, domAnimation } from "motion/react";
import * as m from "motion/react-m";
import type { ReactNode } from "react";

/** Loads only the part of Motion used here, and drops all movement for people who ask for less. */
export function MotionRoot({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        {/* Without scripts nothing would ever come into view. */}
        <noscript><style>{"[data-reveal]{opacity:1!important;transform:none!important}"}</style></noscript>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}

const TAGS = { div: m.div, li: m.li };

/** Rises into place the first time it is scrolled to. `order` lets neighbours follow one another. */
export function Reveal({ children, className, as = "div", order = 0, from = 28 }: {
  children: ReactNode;
  className?: string;
  as?: keyof typeof TAGS;
  order?: number;
  from?: number;
}) {
  const Tag = TAGS[as];
  return (
    <Tag
      data-reveal
      className={className}
      initial={{ opacity: 0, y: from }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -60px" }}
      transition={{ duration: 0.6, delay: order * 0.09, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Tag>
  );
}
