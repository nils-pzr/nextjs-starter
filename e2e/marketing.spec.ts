import { expect, test } from "@playwright/test";

/**
 * Smoke tests for the marketing landing page: a hero with a primary heading +
 * call-to-action, and a pricing section exposing the plan names. Resilient
 * text/role selectors — no dependency on exact copy beyond the brand and plan
 * names, which are load-bearing product facts.
 */

test.describe("landing page", () => {
  test("renders a hero with a heading and a primary call-to-action", async ({
    page,
  }) => {
    await page.goto("/");

    // Top-level page heading (the hero headline).
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();

    // A primary CTA into the product.
    await expect(
      page
        .getByRole("link", { name: /get started|sign up|start|try|get acme/i })
        .first(),
    ).toBeVisible();
  });

  test("surfaces the pricing plans", async ({ page }) => {
    await page.goto("/");

    // The three plan tiers are the product's pricing facts.
    await expect(page.getByText(/free/i).first()).toBeVisible();
    await expect(page.getByText(/\bpro\b/i).first()).toBeVisible();
    await expect(page.getByText(/enterprise/i).first()).toBeVisible();
  });
});
