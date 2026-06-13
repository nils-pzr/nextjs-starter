"use client";

import { type ComponentProps, type ReactNode, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { createPortalSession } from "@/lib/billing/portal";

export interface ManageBillingButtonProps {
  variant?: ComponentProps<typeof Button>["variant"];
  size?: ComponentProps<typeof Button>["size"];
  className?: string;
  children?: ReactNode;
}

/**
 * Opens the Stripe Billing Portal via the {@link createPortalSession} server
 * action. The action redirects to Stripe, so a successful click never returns;
 * only a genuine failure surfaces a toast.
 */
export function ManageBillingButton({
  variant = "outline",
  size = "default",
  className,
  children = "Manage billing",
}: ManageBillingButtonProps) {
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      try {
        await createPortalSession();
      } catch (error) {
        // Re-throw Next's redirect/notFound control-flow errors; toast the rest.
        unstable_rethrow(error);
        toast.error("Couldn't open the billing portal", {
          description:
            error instanceof Error
              ? error.message
              : "Please try again in a moment.",
        });
      }
    });
  }

  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      onClick={handleClick}
      disabled={isPending}
    >
      {isPending ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : null}
      {children}
    </Button>
  );
}
