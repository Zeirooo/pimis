import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./helpers";

const pages = {
  Manajer: [
    "/",
    "/inventori",
    "/inventori/med-4412",
    "/inventori/tambah",
    "/inventori/unggah",
    "/catat-stok",
    "/catat-stok?jenis=masuk",
    "/catat-stok/riwayat",
    "/batch",
    "/purchase-order",
    "/purchase-order?tab=draf",
    "/purchase-order?tab=riwayat",
    "/purchase-order/buat",
    "/purchase-order/po-2026-0149",
    "/purchase-order/po-2026-0149/ubah",
    "/purchase-order/po-2026-0148/terima",
    "/supplier",
    "/supplier/kimia-farma",
    "/supplier/tambah",
    "/laporan",
    "/laporan?tab=prediksi",
    "/laporan?tab=keuangan",
    "/pengaturan",
    "/pengaturan?tab=notifikasi",
    "/pengaturan?tab=keamanan",
    "/pengaturan?tab=tampilan",
    "/bantuan",
    "/tidak-ada",
  ],
  Staf: ["/", "/purchase-order", "/hitung-stok/b", "/laporan"],
  Admin: ["/", "/pengguna", "/pengguna/dimas-arya", "/pengguna/hak-akses", "/pengguna?undang=true"],
} as const;

async function check(page: Page, path: string) {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.goto(path);
  await expect(page.locator("h1").first()).toBeVisible();
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const width = page.viewportSize()!.width;
  expect.soft(problems, "galat JavaScript").toEqual([]);
  expect
    .soft(
      violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
      "aksesibilitas",
    )
    .toEqual([]);
  expect
    .soft(await page.evaluate(() => document.documentElement.scrollWidth), "lebar halaman")
    .toBeLessThanOrEqual(width);
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(scheme === "light" ? "terang" : "gelap", () => {
    test.use({ colorScheme: scheme, contextOptions: { reducedMotion: "reduce" } });
    for (const [role, paths] of Object.entries(pages)) {
      // Dibagi supaya tiap tes selesai jauh sebelum batas waktu.
      for (let i = 0; i < paths.length; i += 7) {
        test(`${role} halaman ${i + 1}-${Math.min(i + 7, paths.length)}`, async ({ page }) => {
          await signIn(page, role as keyof typeof pages);
          for (const path of paths.slice(i, i + 7)) await test.step(path, () => check(page, path));
        });
      }
    }
    test("halaman masuk", async ({ page }) => {
      await check(page, "/login");
      await check(page, "/lupa-kata-sandi");
    });
  });
}
