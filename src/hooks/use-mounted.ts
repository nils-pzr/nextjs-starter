"use client";

import { useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

/**
 * Returns `false` during SSR and the first (hydration) client render, then
 * `true` thereafter — useful for deferring client-only UI (e.g. theme-dependent
 * markup) to avoid hydration mismatches.
 *
 * Implemented with `useSyncExternalStore` so there is NO `setState`-in-effect
 * (which the React lint rules flag and which causes an extra render).
 */
export function useMounted(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true, // client snapshot
    () => false, // server snapshot
  );
}
