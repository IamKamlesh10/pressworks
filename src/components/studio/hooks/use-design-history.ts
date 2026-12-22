"use client";
import { useCallback, useRef, useState } from "react";
import type { Design } from "@/core/types";

const LIMIT = 60;

/** The current design, with undo and redo. */
export function useDesignHistory(initial: Design) {
  const [design, setDesign] = useState(initial),
    past = useRef<Design[]>([]),
    future = useRef<Design[]>([]);
  const [, bump] = useState(0);

  /** Applies an edit as one undo step. */
  const commit = useCallback(
    (next: Design | ((d: Design) => Design)) =>
      setDesign((d) => {
        past.current = [...past.current.slice(-LIMIT), d];
        future.current = [];
        return typeof next === "function" ? next(d) : next;
      }),
    [],
  );
  /** Marks the start of a drag, so the whole drag undoes in one step. */
  const snapshot = () => {
    past.current = [...past.current.slice(-LIMIT), design];
    future.current = [];
  };
  const undo = () => {
    const d = past.current.pop();
    if (d) {
      future.current.push(design);
      setDesign(d);
      bump((n) => n + 1);
    }
  };
  const redo = () => {
    const d = future.current.pop();
    if (d) {
      past.current.push(design);
      setDesign(d);
      bump((n) => n + 1);
    }
  };

  return {
    design,
    /** Changes the design without adding an undo step. */
    setDesign,
    commit,
    snapshot,
    undo,
    redo,
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
  };
}
