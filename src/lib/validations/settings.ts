import * as z from "zod";

/**
 * Client-side settings form schemas.
 *
 * Shared by the settings components (react-hook-form `zodResolver`) so each
 * field rule lives in exactly one place. Password rules mirror the server's
 * auth constraints (`minPasswordLength: 8`) — keep them in sync with the
 * Better Auth config if it changes.
 */

const password = z.string().min(8, "Password must be at least 8 characters.");

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters."),
  /**
   * Optional avatar URL. Empty string is allowed (clears the image); when
   * present it must be a valid http(s) URL.
   */
  image: z
    .union([z.literal(""), z.string().trim().url("Enter a valid image URL.")])
    .optional(),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: password,
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "New password must be different from your current password.",
    path: ["newPassword"],
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

/**
 * Delete-account confirmation. The typed `confirmEmail` must exactly match the
 * signed-in user's email — built per-render so the guard is bound to the real
 * account rather than trusting client input.
 */
export function deleteAccountSchema(email: string) {
  return z.object({
    confirmEmail: z
      .string()
      .trim()
      .min(1, "Enter your email to confirm.")
      .refine((value) => value === email, {
        message: "Email does not match your account.",
      }),
  });
}

export type ProfileValues = z.infer<typeof profileSchema>;
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
export type DeleteAccountValues = z.infer<
  ReturnType<typeof deleteAccountSchema>
>;
