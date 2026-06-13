"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, MailCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { signIn } from "@/lib/auth/auth-client";
import { magicLinkSchema, type MagicLinkValues } from "@/lib/validations/auth";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";

export function MagicLinkForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);

  const form = useForm<MagicLinkValues>({
    resolver: zodResolver(magicLinkSchema),
    defaultValues: { email: "" },
  });

  const isSubmitting = form.formState.isSubmitting;

  async function onSubmit(values: MagicLinkValues) {
    const { error } = await signIn.magicLink({
      email: values.email,
      callbackURL: "/dashboard",
    });

    if (error) {
      toast.error(
        error.message ?? "Could not send the link. Please try again.",
      );
      return;
    }

    setSentTo(values.email);
    toast.success("Magic link sent — check your inbox.");
  }

  if (sentTo) {
    return (
      <div className="grid gap-4 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <MailCheck className="size-6" aria-hidden="true" />
        </div>
        <div className="grid gap-1.5">
          <h2 className="font-heading text-base font-medium text-foreground">
            Check your inbox
          </h2>
          <p className="text-sm text-muted-foreground">
            We sent a one-time sign-in link to{" "}
            <span className="font-medium text-foreground">{sentTo}</span>. The
            link expires in a few minutes.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="lg"
          className="w-full"
          onClick={() => {
            setSentTo(null);
            form.reset();
          }}
        >
          Use a different email
        </Button>
      </div>
    );
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="grid gap-4"
        noValidate
      >
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  autoComplete="email"
                  placeholder="you@acme.com"
                  disabled={isSubmitting}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting}
          className="w-full"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              Sending link…
            </>
          ) : (
            "Send magic link"
          )}
        </Button>
      </form>
    </Form>
  );
}
