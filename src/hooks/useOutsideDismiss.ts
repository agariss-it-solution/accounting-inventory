"use client";

import { useEffect, type RefObject } from "react";

/** Closes custom menus when their trigger and popup no longer contain the pointer target. */
export function useOutsideDismiss<T extends HTMLElement>(
  ref: RefObject<T | null>,
  dismiss: () => void,
  enabled = true,
) {
  useEffect(() => {
    if (!enabled) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) dismiss();
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [dismiss, enabled, ref]);
}
