import { expect, test } from "@playwright/test";
import { daysAhead, signIn } from "./helpers";

test("masuk membawa kembali ke halaman yang dituju, dan keluar menutup akses", async ({ page }) => {
  await page.goto("/purchase-order?tab=draf");
  await expect(page).toHaveURL(/\/login\?redirect=/);
  await page.getByRole("button", { name: "Manajer", exact: true }).click();
  await expect(page).toHaveURL(/\/purchase-order\?tab=draf/);

  await page.getByRole("button", { name: /Menu akun/ }).click();
  await page.getByRole("menuitem", { name: "Keluar" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/inventori");
  await expect(page).toHaveURL(/\/login/);
});

test("stok keluar mengurangi stok, tetap ada setelah dimuat ulang", async ({ page }) => {
  await signIn(page, "Staf");
  await page.goto("/catat-stok?obat=med-1023");
  await page.getByLabel("Tujuan").selectOption("IGD");

  const quantity = page.getByLabel("Jumlah (tablet)");
  await quantity.fill("99999");
  await expect(page.getByText("Tersisa 1.284 tablet.")).toBeVisible();
  await quantity.fill("84");
  await page.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(quantity).toBeHidden();

  await page.goto("/inventori/med-1023");
  await expect(page.getByText("1.200", { exact: true }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText("1.200", { exact: true }).first()).toBeVisible();
});

test("manajer menyetujui lalu mengirim PO", async ({ page }) => {
  await signIn(page, "Manajer");
  await page.goto("/purchase-order/po-2026-0149");
  await page.getByRole("button", { name: "Setujui" }).click();
  await expect(page.getByText("PO sudah disetujui")).toBeVisible();

  await page.getByRole("button", { name: "Kirim ke supplier" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Kirim", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Terkirim", { exact: true })).toBeVisible();
});

test("staf tidak bisa menyetujui PO dan tidak melihat Laporan", async ({ page }) => {
  await signIn(page, "Staf");
  await page.goto("/purchase-order/po-2026-0149");
  await expect(page.getByRole("heading", { level: 1, name: "PO-2026-0149" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Setujui" })).toHaveCount(0);
  await page.goto("/laporan");
  await expect(page.getByRole("heading", { name: /^Halaman ini khusus/ })).toBeVisible();
});

test("barang datang kurang membuat PO menunggu susulan", async ({ page }) => {
  await signIn(page, "Staf");
  await page.goto("/purchase-order/po-2026-0148/terima");
  await page.getByLabel(/^Paracetamol 500 mg/).fill("800");
  await expect(page.getByText("Kurang 200", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Lanjut" }).click();

  const numbers = page.getByLabel(/^Nomor batch /);
  const dates = page.getByLabel(/^Kedaluwarsa /);
  await expect(numbers).toHaveCount(4);
  await page.getByRole("button", { name: "Simpan ke stok" }).click();
  await expect(page.getByText("Isi nomor batch.").first()).toBeVisible();
  for (let i = 0; i < 4; i++) {
    await numbers.nth(i).fill(`BTH-UJI-${i}`);
    await dates.nth(i).fill(daysAhead(400));
  }
  await page.getByRole("button", { name: "Simpan ke stok" }).click();
  await expect(page.getByRole("heading", { name: "Barang sudah masuk stok" })).toBeVisible();
  await expect(page.getByText(/PO tetap terbuka menunggu 200 Paracetamol/)).toBeVisible();
  await expect(page.getByText("1.284 menjadi 2.084 tablet")).toBeVisible();
});

test("data kosong dan data contoh bisa dipulihkan", async ({ page }) => {
  await signIn(page, "Manajer");
  await page.goto("/pengaturan?tab=tampilan");
  await page.getByRole("button", { name: "Mulai dengan data kosong" }).click();
  await page.getByRole("button", { name: "Kosongkan" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  for (const path of ["/", "/inventori", "/batch", "/purchase-order", "/laporan", "/supplier"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("belum bisa dibuka")).toHaveCount(0);
    await expect(page.getByText("Amoxicillin")).toHaveCount(0);
  }
  await page.goto("/pengaturan?tab=tampilan");
  await page.getByRole("button", { name: "Kembalikan data contoh" }).click();
  await page.getByRole("button", { name: "Kembalikan", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.goto("/inventori");
  await expect(page.getByText("96 jenis obat", { exact: false }).first()).toBeVisible();
});
