"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";

export interface CheckoutResultToastProps {
  result: "success" | "cancelled";
}

/**
 * Fires a one-shot toast for the `?checkout=` result returned from Stripe, then
 * strips the query param so a refresh doesn't re-toast. Renders nothing.
 */
export function CheckoutResultToast({ result }: CheckoutResultToastProps) {
  const router = useRouter();
  const pathname = usePathname();
  const shown = useRef(false);

  useEffect(() => {
    if (shown.current) return;
    shown.current = true;

    if (result === "success") {
      toast.success("You're all set", {
        description:
          "Your subscription is active. It may take a moment to reflect here.",
      });
    } else {
      toast("Checkout cancelled", {
        description: "No charge was made. You can upgrade any time.",
      });
    }

    // Clean the URL so refreshes / shares don't replay the toast.
    router.replace(pathname);
  }, [result, router, pathname]);

  return null;
}
