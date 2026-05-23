import { test, expect } from "@playwright/test";

test("renders skillX split manager shell", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "skillX" })).toBeVisible();
  await expect(page.getByPlaceholder("Search name or path")).toBeVisible();
  await expect(page.getByText("Select one or two items.")).toBeVisible();
});
