import type { PurchaseOrder } from "@/api/types";
import type { PrintContent } from "@/components/print/print-dialog";
import { formatDate, formatDateTime } from "@/domain/dates";
import { formatNumber, formatRupiah } from "@/domain/format";
import { poStatusLabel } from "@/domain/purchase-order";

const price = (value: number) => (value ? formatRupiah(value) : "-");

export const poPrint = (order: PurchaseOrder): PrintContent => ({
  heading: `Cetak ${order.number}`,
  title: `Purchase order ${order.number}`,
  subtitle: `Kepada ${order.supplierName}`,
  fileName: order.number,
  signature: "Disetujui oleh",
  sections: [
    {
      label: "Rincian pesanan",
      blocks: [
        {
          type: "facts",
          items: [
            ["Supplier", order.supplierName],
            ["Kontak", order.supplierContact ?? "Belum diisi"],
            ["Dibuat", formatDate(order.createdAt)],
            ["Status", poStatusLabel[order.status]],
          ],
        },
      ],
    },
    {
      label: "Daftar obat",
      blocks: [
        {
          type: "table",
          title: "Daftar obat",
          columns: [
            { label: "Obat", width: 5 },
            { label: "SKU", width: 2 },
            { label: "Jumlah", width: 2, align: "right" },
            { label: "Harga satuan", width: 2, align: "right" },
            { label: "Subtotal", width: 2, align: "right" },
          ],
          rows: order.items.map((i) => [
            i.medicineName,
            i.sku,
            `${formatNumber(i.quantity)} ${i.unit}`,
            price(i.unitPrice),
            price(i.unitPrice * i.quantity),
          ]),
          foot: ["Perkiraan total", "", "", "", formatRupiah(order.total)],
        },
        ...(order.note ? [{ type: "text" as const, title: "Catatan", lines: [order.note] }] : []),
      ],
    },
  ],
});

export function receiptPrint(order: PurchaseOrder): PrintContent {
  const last = order.events.filter((e) => e.type === "diterima").at(-1);
  return {
    heading: "Cetak tanda terima",
    title: "Tanda terima barang",
    subtitle: `${order.number}, ${order.supplierName}`,
    fileName: `tanda-terima-${order.number}`,
    signature: "Diserahkan oleh",
    sections: [
      {
        label: "Rincian penerimaan",
        blocks: [
          {
            type: "facts",
            items: [
              ["Diterima", last ? formatDateTime(last.at) : "-"],
              ["Penerima", last?.by ?? "-"],
              ["Status PO", poStatusLabel[order.status]],
            ],
          },
        ],
      },
      {
        label: "Daftar obat",
        blocks: [
          {
            type: "table",
            title: "Daftar obat",
            columns: [
              { label: "Obat", width: 5 },
              { label: "Dipesan", width: 2, align: "right" },
              { label: "Diterima", width: 2, align: "right" },
              { label: "Selisih", width: 2, align: "right" },
            ],
            rows: order.items.map((i) => [
              i.medicineName,
              `${formatNumber(i.quantity)} ${i.unit}`,
              formatNumber(i.received),
              i.received < i.quantity
                ? `kurang ${formatNumber(i.quantity - i.received)}`
                : "sesuai",
            ]),
          },
        ],
      },
    ],
  };
}
