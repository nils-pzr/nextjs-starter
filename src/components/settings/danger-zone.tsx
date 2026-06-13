"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { authClient } from "@/lib/auth/auth-client";
import {
  deleteAccountSchema,
  type DeleteAccountValues,
} from "@/lib/validations/settings";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingButton } from "@/components/loading-button";

type DangerZoneProps = {
  user: {
    email: string;
  };
};

export function DangerZone({ user }: DangerZoneProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const schema = deleteAccountSchema(user.email);
  const form = useForm<DeleteAccountValues>({
    resolver: zodResolver(schema),
    defaultValues: { confirmEmail: "" },
  });

  const isSubmitting = form.formState.isSubmitting;

  async function onSubmit() {
    const { error } = await authClient.deleteUser({
      callbackURL: "/",
    });

    if (error) {
      toast.error(
        error.message ?? "Could not delete your account. Please try again.",
      );
      return;
    }

    toast.success("Account deletion requested. Check your email to confirm.");
    setOpen(false);
    router.push("/login");
    router.refresh();
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      form.reset();
    }
  }

  return (
    <Card className="border-destructive/40 ring-destructive/20">
      <CardHeader>
        <CardTitle className="text-destructive">Delete account</CardTitle>
        <CardDescription>
          Permanently delete your account and all associated data. This action
          cannot be undone.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-muted-foreground">
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-destructive"
            aria-hidden="true"
          />
          <p>
            Deleting your account removes your profile, settings, and cancels
            any active subscription. We&apos;ll email you to confirm before
            anything is removed.
          </p>
        </div>
      </CardContent>
      <CardFooter className="justify-end border-destructive/20">
        <Dialog open={open} onOpenChange={handleOpenChange}>
          <DialogTrigger asChild>
            <Button variant="destructive">Delete account</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete your account?</DialogTitle>
              <DialogDescription>
                This permanently deletes your account. To confirm, type your
                email{" "}
                <span className="font-medium text-foreground">
                  {user.email}
                </span>{" "}
                below.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                noValidate
                className="grid gap-4"
              >
                <FormField
                  control={form.control}
                  name="confirmEmail"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Confirm email</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          autoComplete="off"
                          placeholder={user.email}
                          disabled={isSubmitting}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <DialogFooter>
                  <DialogClose asChild>
                    <Button type="button" variant="outline">
                      Cancel
                    </Button>
                  </DialogClose>
                  <LoadingButton
                    type="submit"
                    variant="destructive"
                    loading={isSubmitting}
                    loadingText="Deleting…"
                  >
                    Delete account
                  </LoadingButton>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </CardFooter>
    </Card>
  );
}
