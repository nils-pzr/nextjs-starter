import * as z from "zod";

/**
 * Client-side auth form schemas.
 *
 * Shared between the auth components (react-hook-form `zodResolver`) so the
 * field rules live in exactly one place. These mirror the server's auth
 * constraints (e.g. `minPasswordLength: 8`) — keep them in sync if the
 * Better Auth config changes.
 */

// Trim first (handles pasted addresses with stray whitespace), then validate
// the email format — order matters, as `z.email()` checks before transforms.
const email = z.string().trim().pipe(z.email("Enter a valid email address."));

const password = z.string().min(8, "Password must be at least 8 characters.");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required."),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters."),
  email,
  password,
});

export const forgotPasswordSchema = z.object({
  email,
});

export const magicLinkSchema = z.object({
  email,
});

export const resetPasswordSchema = z
  .object({
    newPassword: password,
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;
export type MagicLinkValues = z.infer<typeof magicLinkSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
