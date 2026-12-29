import { isMockApi } from "@/api/client";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { Avatar } from "@/components/shell/avatar";
import { useUser } from "@/components/shell/use-user";
import { Card, cardBody, CardHead, DataRow, PageHead, WithAside } from "@/components/ui/layout";
import type { Role } from "@/domain/roles";

export const Route = createFileRoute("/_app/bantuan")({
  head: () => ({ meta: [{ title: "Bantuan, PIMIS" }] }),
  component: HelpPage,
});

const pharmacy: Role[] = ["manajer", "staf"];
const questions: { ask: string; answer: string; roles?: Role[] }[] = [
  {
    ask: "Kenapa obat ini disarankan?",
    answer:
      "Saran dihitung dari perkiraan pemakaian 30 hari dan batas aman, lalu dikurangi stok, kiriman yang sedang jalan, dan draf yang sudah ada. Diperbarui setiap hari pukul 06.00.",
    roles: pharmacy,
  },
  {
    ask: "Bagaimana cara membuat purchase order?",
    answer:
      "Buka Purchase order, tekan Buat PO, pilih supplier, lalu isi jumlah. Manajer bisa langsung menyetujui. Staf mengajukan, lalu manajer memeriksa.",
    roles: pharmacy,
  },
  {
    ask: "Barang yang datang kurang, apa yang dilakukan?",
    answer:
      "Buka PO yang terkirim, tekan Terima barang, lalu isi jumlah yang benar-benar datang. Pilih Tunggu susulan atau Tutup PO untuk sisanya.",
    roles: pharmacy,
  },
  {
    ask: "Salah mencatat stok, bagaimana memperbaikinya?",
    answer:
      "Buka Riwayat transaksi, pilih transaksinya, lalu catat koreksi. Catatan lama tetap tersimpan supaya riwayatnya jelas.",
    roles: pharmacy,
  },
  {
    ask: "Bagaimana cara menambah pengguna?",
    answer:
      "Buka Pengguna, tekan Undang pengguna, lalu pilih perannya. Penerima membuat kata sandinya sendiri dari tautan di email.",
    roles: ["admin"],
  },
  {
    ask: "Lupa kata sandi",
    answer:
      "Tekan Lupa kata sandi di halaman masuk, atau minta admin mengirim tautan kata sandi baru.",
  },
];

function HelpPage() {
  const user = useUser();
  return (
    <>
      <PageHead title="Bantuan" subtitle="Jawaban singkat untuk pertanyaan yang sering muncul." />
      <WithAside
        main={
          <Card className="divide-y divide-line">
            {questions
              .filter((q) => !q.roles || q.roles.includes(user.role))
              .map((q, index) => (
                <details key={q.ask} name="bantuan" open={index === 0} className="group">
                  <summary className="type-small flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 font-semibold max-md:px-4 [&::-webkit-details-marker]:hidden">
                    {q.ask}
                    <ChevronDown
                      aria-hidden
                      className="size-[18px] shrink-0 text-muted transition-transform duration-150 group-open:rotate-180"
                    />
                  </summary>
                  <p className="type-small max-w-[65ch] px-5 pb-5 text-muted max-md:px-4">
                    {q.answer}
                  </p>
                </details>
              ))}
          </Card>
        }
        aside={
          <>
            {user.role === "admin" ? null : (
              <Card>
                <CardHead title="Masih bingung?" description="Hubungi admin sistem di jam kerja." />
                {/* Kontak ini milik data contoh, jadi tidak boleh tampil dengan backend asli. */}
                {isMockApi ? (
                  <div className={cardBody}>
                    <div className="mb-2 flex items-center gap-3">
                      <Avatar name="Wulan Sasmita" soft />
                      <div>
                        <p className="type-small font-semibold">Wulan Sasmita</p>
                        <p className="type-label text-muted">Admin sistem</p>
                      </div>
                    </div>
                    <dl>
                      <DataRow label="Telepon">
                        <a href="tel:081344027196">0813-4402-7196</a>
                      </DataRow>
                    </dl>
                  </div>
                ) : null}
              </Card>
            )}
            <Card className="max-md:hidden">
              <CardHead title="Pintasan keyboard" />
              <dl className={cardBody}>
                {[
                  ["Cari", "Ctrl K"],
                  ["Pindah antar tombol", "Tab"],
                  ["Tutup jendela", "Esc"],
                ].map(([label, keys]) => (
                  <DataRow key={label} label={label!}>
                    <kbd className="type-label rounded-sm border border-line bg-subtle px-2 py-1 font-sans font-semibold">
                      {keys}
                    </kbd>
                  </DataRow>
                ))}
              </dl>
            </Card>
          </>
        }
      />
    </>
  );
}
