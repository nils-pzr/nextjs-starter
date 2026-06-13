"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Loader2, MailCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { sendVerificationEmail } from "@/lib/auth/auth-client";
import { magicLinkSchema, type MagicLinkValues } from "@/lib/validations/auth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

type VerifyStatus = "pending" | "error" | null;

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<VerifyEmailFallback />}>
      <VerifyEmailContent />
    </Suspense>
  );
}

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") ?? "";
  const status = normaliseStatus(searchParams.get("error"));

  return <VerifyEmailCard initialEmail={initialEmail} status={status} />;
}

function normaliseStatus(error: string | null): VerifyStatus {
  if (!error) {
    return "pending";
  }
  return "error";
}

function VerifyEmailCard({
  initialEmail,
  status,
}: {
  initialEmail: string;
  status: VerifyStatus;
}) {
  const [resent, setResent] = useState(false);

  const form = useForm<MagicLinkValues>({
    resolver: zodResolver(magicLinkSchema),
    defaultValues: { email: initialEmail },
  });

  const isSubmitting = form.formState.isSubmitting;

  async function onSubmit(values: MagicLinkValues) {
    const { error } = await sendVerificationEmail({
      email: values.email,
      callbackURL: "/dashboard",
    });

    if (error) {
      toast.error(
        error.message ?? "Could not send the email. Please try again shortly.",
      );
      return;
    }

    setResent(true);
    toast.success("Verification email sent.");
  }

  const isError = status === "error";

  return (
    <Card>
      <CardHeader className="text-center">
        <div
          className={
            isError
              ? "mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive"
              : "mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary"
          }
        >
          {isError ? (
            <AlertTriangle className="size-6" aria-hidden="true" />
          ) : (
            <MailCheck className="size-6" aria-hidden="true" />
          )}
        </div>
        <CardTitle className="text-lg" role="heading" aria-level={1}>
          {isError ? "Verification failed" : "Verify your email"}
        </CardTitle>
        <CardDescription>
          {isError
            ? "That verification link was invalid or has expired. Request a new one below."
            : "We've sent a verification link to your inbox. Click it to activate your account."}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6">
        {resent ? (
          <div className="grid gap-4 text-center">
            <p className="text-sm text-muted-foreground">
              A fresh verification link is on its way. It can take a minute to
              arrive — remember to check your spam folder.
            </p>
            <Button asChild variant="outline" size="lg" className="w-full">
              <Link href="/login">Back to sign in</Link>
            </Button>
          </div>
        ) : (
          <>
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
                      Sending…
                    </>
                  ) : (
                    "Resend verification email"
                  )}
                </Button>
              </form>
            </Form>
            <p className="text-center text-sm text-muted-foreground">
              Already verified?{" "}
              <Link
                href="/login"
                className="font-medium text-foreground underline-offset-4 hover:underline"
              >
                Sign in
              </Link>
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function VerifyEmailFallback() {
  return (
    <Card>
      <CardHeader className="text-center">
        <CardTitle className="text-lg" role="heading" aria-level={1}>
          Verify your email
        </CardTitle>
        <CardDescription>One moment…</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-9 w-full" />
      </CardContent>
    </Card>
  );
}
