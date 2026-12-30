import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Check, CircleCheck, PackageOpen, Pencil, RotateCcw, Send, Truck, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useAction } from "@/api/actions";
import { ApiError } from "@/api/client";
import { orderQuery } from "@/api/queries";
import type { PurchaseOrder } from "@/api/types";
import { PrintButton } from "@/components/print/print-dialog";
import { NotFound } from "@/components/shell/states";
import { useUser } from "@/components/shell/use-user";
import { PoBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  Banner,
  Card,
  cardBody,
  CardHead,
  DataRow,
  FormActions,
  LoadError,
  PageHead,
  PageSkeleton,
  Stack,
} from "@/components/ui/layout";
import { List, ListRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { notifyDone } from "@/components/ui/toast";
import { fromItem, TOO_LONG_DAYS } from "@/features/order/lines";
import { LinesTable } from "@/features/order/lines-table";
import { RejectOrder, SendOrder } from "@/features/order/order-dialogs";
import { poPrint, receiptPrint } from "@/features/order/print";
import { OrderTimeline } from "@/features/order/timeline";
import { formatDate, today } from "@/domain/dates";
import { firstName, formatNumber, formatRupiah, lowerFirst } from "@/domain/format";
import { canDo, isDraft } from "@/domain/purchase-order";
import type { Role } from "@/domain/roles";
import { daysOfStock, runOutLabel } from "@/domain/stock";

export const Route = createFileRoute("/_app/purchase-order/$id/")({
  staticData: { detail: true },
  head: () => ({ meta: [{ title: "Detail PO, PIMIS" }] }),
  component: OrderPage,
});

function OrderPage() {
  const { id } = Route.useParams();
  const { data, error, refetch } = useQuery(orderQuery(id));
  if (error instanceof ApiError && error.status === 404) return <NotFound />;
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton rows={4} />;
  return <Detail key={id} order={data} />;
}

function StatusBanner({ order, role }: { order: PurchaseOrder; role: Role }) {
  if (isDraft(order.status)) {
    const excess = order.items.find((i) => i.coversDays !== null && i.coversDays > TOO_LONG_DAYS);
    if (excess) {
      const without = daysOfStock(excess.stock, excess.forecast30) ?? 0;
      return (
        <Banner
          tone="warning"
          title={
            without > 14
              ? `${firstName(excess.medicineName)} masih cukup untuk ${formatNumber(without)} hari`
              : `${firstName(excess.medicineName)} akan cukup untuk ${formatNumber(excess.coversDays!)} hari`
          }
        >
          {excess.incoming
            ? `Kiriman ${formatNumber(excess.incoming)} ${excess.unit} lain sedang jalan. `
            : ""}
          Kurangi jumlahnya kalau tidak mendesak.
        </Banner>
      );
    }
    if (order.status === "draf-sistem") {
      return (
        <Banner tone="info" title="Dibuat dari saran sistem">
          {order.items
            .map((i) => {
              const days = daysOfStock(i.stock, i.forecast30);
              return days === null
                ? null
                : `${firstName(i.medicineName)} habis ${lowerFirst(runOutLabel(days))}`;
            })
            .filter(Boolean)
            .join(", ")}
          . Ini perkiraan, cek dulu sebelum menyetujui.
        </Banner>
      );
    }
    return null;
  }
  if (order.status === "disetujui") {
    if (!order.supplierEmail) {
      return (
        <Banner
          tone="warning"
          title={`${order.supplierName} belum punya kontak`}
          action={
            role === "manajer" ? (
              <ButtonLink to="/supplier/$id/ubah" params={{ id: order.supplierId }}>
                Isi kontak
              </ButtonLink>
            ) : null
          }
        >
          Isi kontaknya dulu supaya PO bisa dikirim lewat email.
        </Banner>
      );
    }
    return (
      <Banner tone="success" icon={<CircleCheck />} title="PO sudah disetujui">
        {role === "manajer"
          ? "Kirim ke supplier supaya pesanan mulai diproses."
          : "Manajer akan mengirimnya ke supplier."}
      </Banner>
    );
  }
  if (order.status === "terkirim") {
    const late = order.arrivesOn !== null && order.arrivesOn < today();
    return (
      <Banner
        tone={late ? "warning" : "info"}
        icon={<Truck />}
        title={
          !order.arrivesOn
            ? "Kiriman sedang jalan"
            : late
              ? `Kiriman terlambat sejak ${formatDate(order.arrivesOn)}`
              : order.arrivesOn === today()
                ? "Kiriman diperkirakan tiba hari ini"
                : `Kiriman diperkirakan tiba ${formatDate(order.arrivesOn)}`
        }
      >
        {late
          ? "Hubungi supplier untuk menanyakan jadwalnya."
          : "Terima barang setelah jumlahnya cocok dengan surat jalan."}
      </Banner>
    );
  }
  if (order.status === "menunggu-susulan") {
    const missing = order.items.filter((i) => i.received < i.quantity);
    return (
      <Banner
        tone="warning"
        title={`${missing.map((i) => `${formatNumber(i.quantity - i.received)} ${firstName(i.medicineName)}`).join(", ")} belum datang`}
      >
        Stok sudah bertambah untuk barang yang diterima.
      </Banner>
    );
  }
  if (order.status === "ditolak" && order.rejection) {
    return (
      <Banner tone="danger" title={`Alasan: ${order.rejection.reason.toLowerCase()}`}>
        {order.rejection.explanation || "Tidak ada penjelasan tambahan."}
      </Banner>
    );
  }
  return null;
}

/** PO yang sudah selesai tidak perlu lagi ditimbang dengan perkiraan pemakaian. */
function ClosedItems({ order }: { order: PurchaseOrder }) {
  const received = order.status !== "ditolak";
  const price = (value: number) => (value ? formatRupiah(value) : "Belum ada harga");
  return (
    <Card className="overflow-hidden">
      <Table label="Obat di PO ini">
        <THead>
          <Th className="w-1/3">Obat</Th>
          <Th end>Jumlah</Th>
          {received ? <Th end>Diterima</Th> : null}
          <Th end>Harga satuan</Th>
          <Th end>Subtotal</Th>
        </THead>
        <tbody>
          {order.items.map((i) => (
            <Tr key={i.medicineId}>
              <Td>
                <span className="block font-semibold">{i.medicineName}</span>
                <span className="type-sku block text-muted">{i.sku}</span>
              </Td>
              <Td end>{formatNumber(i.quantity)}</Td>
              {received ? (
                <Td end className={i.received < i.quantity ? "text-fg-warning" : undefined}>
                  {formatNumber(i.received)}
                </Td>
              ) : null}
              <Td end>{price(i.unitPrice)}</Td>
              <Td end strong>
                {price(i.unitPrice * i.quantity)}
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
      <List>
        {order.items.map((i) => (
          <ListRow
            key={i.medicineId}
            title={i.medicineName}
            detail={`${formatNumber(i.quantity)} ${i.unit}${received ? `, diterima ${formatNumber(i.received)}` : ""}`}
            end={
              <span className="type-small tabular font-semibold">
                {price(i.unitPrice * i.quantity)}
              </span>
            }
          />
        ))}
      </List>
      <div className="flex items-center justify-between gap-4 border-t border-line px-5 py-3.5 max-md:px-4">
        <span className="type-small text-muted">Perkiraan total</span>
        <span className="type-h3 tabular">{formatRupiah(order.total)}</span>
      </div>
    </Card>
  );
}

function Detail({ order }: { order: PurchaseOrder }) {
  const user = useUser();
  const approve = useAction("approveOrder");
  const [dialog, setDialog] = useState<"tolak" | "kirim" | null>(null);
  const may = (action: Parameters<typeof canDo>[2]) => canDo(user.role, order.status, action);
  const receivedOn = order.events.filter((e) => e.type === "diterima").at(-1);
  const rejectedOn = order.events.find((e) => e.type === "ditolak");

  const actions: ReactNode = (
    <>
      {may("tolak") ? (
        <Button icon={<X />} onClick={() => setDialog("tolak")}>
          Tolak
        </Button>
      ) : null}
      {may("ubah") ? (
        <ButtonLink
          to="/purchase-order/$id/ubah"
          params={{ id: order.id }}
          icon={<Pencil aria-hidden />}
        >
          Ubah
        </ButtonLink>
      ) : null}
      {may("setujui") ? (
        <Button
          variant="primary"
          icon={<Check />}
          busy={approve.isPending}
          onClick={() => approve.mutate(order.id, { onSuccess: () => notifyDone("PO disetujui") })}
        >
          Setujui
        </Button>
      ) : null}
      {order.status === "disetujui" || order.status === "terkirim" ? (
        <PrintButton content={poPrint(order)} />
      ) : null}
      {may("kirim") ? (
        <Button
          variant="primary"
          icon={<Send />}
          disabled={!order.supplierEmail}
          onClick={() => setDialog("kirim")}
        >
          Kirim ke supplier
        </Button>
      ) : null}
      {receivedOn ? <PrintButton label="Cetak tanda terima" content={receiptPrint(order)} /> : null}
      {may("terima") ? (
        <ButtonLink
          to="/purchase-order/$id/terima"
          params={{ id: order.id }}
          variant="primary"
          icon={<PackageOpen aria-hidden />}
        >
          {order.status === "menunggu-susulan" ? "Terima susulan" : "Terima barang"}
        </ButtonLink>
      ) : null}
      {order.status === "ditolak" || order.status === "selesai" ? (
        <ButtonLink
          to="/purchase-order/buat"
          search={{ dari: order.id }}
          icon={<RotateCcw aria-hidden />}
        >
          {order.status === "ditolak" ? "Buat ulang PO" : "Pesan lagi"}
        </ButtonLink>
      ) : null}
    </>
  );

  return (
    <>
      <PageHead
        title={order.number}
        subtitle={`${order.supplierName}, dibuat ${formatDate(order.createdAt)}${order.createdBy ? ` oleh ${order.createdBy}` : ""}`}
        back={{
          to: "/purchase-order",
          search: { tab: isDraft(order.status) ? "draf" : "riwayat" },
        }}
        barTitle="Detail PO"
        actions={<div className="flex flex-wrap gap-2.5 max-md:hidden">{actions}</div>}
      />
      <Stack>
        {approve.error ? (
          <div role="alert">
            <Banner tone="danger" title="PO belum disetujui">
              {approve.error.message}
            </Banner>
          </div>
        ) : null}
        <StatusBanner order={order} role={user.role} />
        {isDraft(order.status) || order.status === "disetujui" || order.status === "terkirim" ? (
          <LinesTable lines={order.items.map(fromItem)} />
        ) : (
          <ClosedItems order={order} />
        )}
        <div className="grid items-start gap-5 max-md:gap-4 md:grid-cols-2">
          <Card>
            <CardHead title="Rincian" end={<PoBadge status={order.status} />} />
            <dl className={cardBody}>
              <DataRow label="Supplier">{order.supplierName}</DataRow>
              <DataRow label="Kontak">{order.supplierContact ?? "Belum diisi"}</DataRow>
              <DataRow label="Dibuat oleh">{order.createdBy ?? "Saran sistem"}</DataRow>
              {rejectedOn ? (
                <DataRow label="Ditolak">{formatDate(rejectedOn.at)}</DataRow>
              ) : receivedOn ? (
                <DataRow label="Diterima">{formatDate(receivedOn.at)}</DataRow>
              ) : (
                <DataRow label="Perkiraan tiba">
                  {order.arrivesOn ? formatDate(order.arrivesOn) : "Setelah dikirim"}
                </DataRow>
              )}
              {order.note ? <DataRow label="Catatan">{order.note}</DataRow> : null}
            </dl>
          </Card>
          <OrderTimeline order={order} role={user.role} />
        </div>
      </Stack>
      <div className="md:hidden">
        <FormActions>{actions}</FormActions>
      </div>
      {dialog === "tolak" ? <RejectOrder order={order} onClose={() => setDialog(null)} /> : null}
      {dialog === "kirim" ? <SendOrder order={order} onClose={() => setDialog(null)} /> : null}
    </>
  );
}
