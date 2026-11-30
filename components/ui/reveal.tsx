"use client";

import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Fade-and-rise once the element scrolls into view. CSS transition + IntersectionObserver,
 * so below-the-fold sections don't need framer-motion.
 */
export function Reveal({
  as: Tag = "div",
  children,
  className,
  amount = 0.35,
  delay = 0,
  duration = 0.55,
  y = 12,
  scale,
}: {
  as?: ElementType;
  children: ReactNode;
  className?: string;
  /** Share of the element that must be visible, like framer's `viewport.amount`. */
  amount?: number;
  /** Seconds. */
  delay?: number;
  /** Seconds. */
  duration?: number;
  /** Starting offset in px. */
  y?: number;
  /** Starting scale; when set, the element scales in instead of rising. */
  scale?: number;
}) {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: amount },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [amount]);

  const style: CSSProperties = {
    transitionProperty: "opacity, transform",
    transitionDuration: `${duration}s`,
    transitionDelay: `${delay}s`,
    transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
    opacity: shown ? 1 : 0,
    transform: shown ? "none" : scale !== undefined ? `scale(${scale})` : `translateY(${y}px)`,
  };

  return (
    <Tag ref={ref} style={style} className={cn("motion-reduce:!transform-none motion-reduce:!opacity-100", className)}>
      {children}
    </Tag>
  );
}
