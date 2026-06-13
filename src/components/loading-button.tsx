"use client";

import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type LoadingButtonProps = React.ComponentProps<typeof Button> & {
  /** When true, shows a spinner, disables the button, and (optionally) swaps the label. */
  loading?: boolean;
  /** Optional label rendered next to the spinner while loading. */
  loadingText?: string;
};

/**
 * A submit-style button that renders a spinner and disables itself while a
 * pending action runs. Keeps the original children as the resting label.
 */
export function LoadingButton({
  loading = false,
  loadingText,
  disabled,
  children,
  className,
  ...props
}: LoadingButtonProps) {
  return (
    <Button
      disabled={loading || disabled}
      aria-busy={loading}
      className={cn(className)}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 className="animate-spin" aria-hidden="true" />
          {loadingText ?? children}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
