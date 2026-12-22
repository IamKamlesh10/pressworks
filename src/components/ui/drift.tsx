"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

const PIXELS_PER_SECOND = 28;

/**
 * A row that drifts slowly and loops. It is a real scroll area, so it can still be swiped.
 * It waits while pointed at, touched or focused, has a pause button, and stays still for people who ask for less motion.
 */
export function Drift({ label, children }: { label: string; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null),
    first = useRef<HTMLUListElement>(null),
    held = useRef(false),
    [paused, setPaused] = useState(false);
  useEffect(() => {
    const el = row.current!;
    if (paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0,
      last = 0,
      x = el.scrollLeft;
    const step = (now: number) => {
      if (!first.current) return; // the page is closing
      const loop = first.current.offsetWidth;
      // Browsers may round scrollLeft, so the exact position is kept here unless someone scrolled.
      if (Math.abs(el.scrollLeft - x) > 2) x = el.scrollLeft;
      if (last && !held.current) x += (Math.min(now - last, 100) / 1000) * PIXELS_PER_SECOND;
      if (x >= loop) x -= loop;
      if (!held.current) el.scrollLeft = x;
      last = now;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [paused]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hold = () => {
      clearTimeout(timer.current);
      held.current = true;
    },
    release = (after = 0) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => (held.current = false), after);
    };
  return (
    <div>
      <div
        ref={row}
        role="region"
        aria-label={label}
        tabIndex={0}
        className="drift flex overflow-x-auto rounded-3xl"
        onPointerEnter={(e) => e.pointerType === "mouse" && hold()}
        onPointerLeave={(e) => e.pointerType === "mouse" && release()}
        onTouchStart={hold}
        onTouchEnd={() => release(1500)} // lets a swipe finish gliding
        onTouchCancel={() => release(1500)}
        onFocus={(e) => e.target.matches(":focus-visible") && hold()}
        onBlur={() => release()}
      >
        <ul ref={first} className="flex shrink-0 gap-5 pr-5">
          {children}
        </ul>
        <ul aria-hidden className="flex shrink-0 gap-5 pr-5 motion-reduce:hidden">
          {children}
        </ul>
      </div>
      <button
        type="button"
        className="btn btn-sm mt-5 motion-reduce:hidden"
        onClick={() => setPaused(!paused)}
      >
        {paused ? "Play" : "Pause"}
      </button>
    </div>
  );
}
