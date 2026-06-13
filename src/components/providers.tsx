"use client";

import type * as React from "react";

import { ThemeProvider } from "@/components/theme-provider";

/**
 * Client-side provider tree mounted once in the root layout. This is where
 * additional context providers (React Query, analytics, etc.) would be added.
 * It renders children passthrough, so Server Components below still work.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </ThemeProvider>
  );
}
