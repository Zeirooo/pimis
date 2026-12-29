import { expect, type Page } from "@playwright/test";

export async function signIn(page: Page, role: "Manajer" | "Staf" | "Admin") {
  await page.goto("/");
  await page.getByRole("button", { name: role, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Selamat/ })).toBeVisible();
}

/** Tanggal YYYY-MM-DD sekian hari dari sekarang, untuk isian kedaluwarsa. */
export const daysAhead = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
