import { expect, test } from "@playwright/test";

/**
 * Smoke tests for the auth surface. We assert the login and register forms
 * render their core fields — not the full auth flow (which would require a real
 * session/email/OAuth round-trip). Selectors are role/label based so they stay
 * stable across cosmetic markup changes.
 */

test.describe("login page", () => {
  test("renders email + password fields and a submit control", async ({
    page,
  }) => {
    await page.goto("/login");

    const email = page.getByLabel(/email/i);
    await expect(email.first()).toBeVisible();
    await expect(email.first()).toHaveAttribute("type", "email");

    await expect(page.getByLabel(/password/i).first()).toBeVisible();

    await expect(
      page.getByRole("button", { name: /sign in|log in|continue/i }).first(),
    ).toBeVisible();
  });

  test("offers a path to register", async ({ page }) => {
    await page.goto("/login");
    await expect(
      page.getByRole("link", { name: /sign up|register|create/i }).first(),
    ).toBeVisible();
  });
});

test.describe("register page", () => {
  test("renders the sign-up form fields", async ({ page }) => {
    await page.goto("/register");

    await expect(page.getByLabel(/email/i).first()).toBeVisible();
    await expect(page.getByLabel(/password/i).first()).toBeVisible();

    await expect(
      page
        .getByRole("button", {
          name: /sign up|create account|register|continue/i,
        })
        .first(),
    ).toBeVisible();
  });
});
