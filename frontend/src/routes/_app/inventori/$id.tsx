import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeftRight, ClipboardList, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { ApiError } from "@/api/client";
import { useAction } from "@/api/actions";
import { medicineQuery } from "@/api/queries";
import type { Medicine, MedicineDetail } from "@/api/types";
import { NotFound } from "@/components/shell/states";
import { useUser } from "@/components/shell/use-user";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  Banner,
  Card,
  CardHead,
  DataRow,
  LoadError,
  PageHead,
  PageSkeleton,
  Stack,
  Stats,
  textLink,
  WithAside,
} from "@/components/ui/layout";
import { List, ListRow, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { notifyDone, notifyError } from "@/components/ui/toast";
import { DemandCard } from "@/features/demand/demand-card";
import { demandRange } from "@/features/demand/series";
import { EditMedicine } from "@/features/medicine/edit-medicine";
import { draftOf, incomingOf, orderText } from "@/features/medicine/on-order";
import { RecordOut } from "@/features/medicine/record-out";
import { signedQuantity, TransactionBadge } from "@/features/medicine/transaction-badge";
import { ExpiryBadge } from "@/features/stock/expiry-badge";
import { RequestOrder } from "@/features/order/request-order";
import { formatDate, formatDateTime } from "@/domain/dates";
import { formatNumber, formatRupiah, lowerFirst } from "@/domain/format";
import { canOpen, type Role } from "@/domain/roles";
import { runOutLabel } from "@/domain/stock";

export const Route = createFileRoute("/_app/inventori/$id")({
  staticData: { detail: true },
  head: () => ({ meta: [{ title: "Detail obat, PIMIS" }] }),
  component: MedicinePage,
});

function MedicinePage() {
  const { id } = Route.useParams();
  const { data, error, refetch } = useQuery(medicineQuery(id));
  if (error instanceof ApiError && error.status === 404) return <NotFound />;
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton stats rows={5} />;
  return <Detail key={id} data={data} />;
}

const perDay = (m: Medicine) => Math.round(m.forecast30 / 30);

function Actions({
  medicine,
  role,
  open,
}: {
  medicine: Medicine;
  role: Role;
  open: (panel: "ubah" | "catat" | "ajukan") => void;
}) {
  const order = draftOf(medicine) ?? incomingOf(medicine)[0];
  const manager = role === "manajer";
  return (
    <>
      {canOpen(role, "ubah-obat") ? (
        <Button icon={<Pencil />} onClick={() => open("ubah")}>
          Ubah
        </Button>
      ) : null}
      {canOpen(role, "catat-stok") ? (
        <Button
          icon={<ArrowLeftRight />}
          variant={!manager && order ? "primary" : "secondary"}
          onClick={() => open("catat")}
        >
          Catat stok
        </Button>
      ) : null}
      {!canOpen(role, "purchase-order") ? null : order ? (
        <ButtonLink
          to="/purchase-order/$id"
          params={{ id: order.poId }}
          variant={manager ? "primary" : "secondary"}
          icon={<ClipboardList aria-hidden />}
        >
          {draftOf(medicine) ? (manager ? "Tinjau draf" : "Lihat draf") : "Lihat PO"}
        </ButtonLink>
      ) : manager ? (
        <ButtonLink
          to="/purchase-order/buat"
          search={{ supplier: medicine.supplierId ?? undefined, obat: medicine.id }}
          variant="primary"
          icon={<Plus aria-hidden />}
        >
          Buat PO
        </ButtonLink>
      ) : (
        <Button variant="primary" icon={<Plus />} onClick={() => open("ajukan")}>
          Ajukan pesanan
        </Button>
      )}
    </>
  );
}

function orderNote(m: Medicine): string {
  if (!m.onOrder.length) return "belum ada pesanan";
  const draft = m.onOrder.filter((o) => o === draftOf(m)).reduce((s, o) => s + o.quantity, 0);
  const incoming = incomingOf(m);
  return [
    incoming.length ? orderText({ ...m, onOrder: incoming }) : "",
    draft ? `${formatNumber(draft)} di draf` : "",
  ]
    .filter(Boolean)
    .join(", ");
}

function Detail({ data }: { data: MedicineDetail }) {
  const { medicine: m, demand, batches, transactions } = data;
  const user = useUser();
  const navigate = useNavigate();
  const activate = useAction("updateMedicine");
  const [panel, setPanel] = useState<"ubah" | "catat" | "ajukan" | null>(null);
  const close = () => setPanel(null);
  const shown = transactions.slice(0, 8);
  const usage = `sekitar ${formatNumber(perDay(m))} ${m.unit} per hari`;

  return (
    <>
      <PageHead
        title={m.name}
        subtitle={
          <>
            {m.sku}, {m.category.toLowerCase()},{" "}
            {m.supplierName ? `dari ${m.supplierName}` : "belum ada supplier"}
          </>
        }
        back={{ to: "/inventori" }}
        barTitle="Detail obat"
        actions={m.active ? <Actions medicine={m} role={user.role} open={setPanel} /> : null}
      />
      <Stack>
        {!m.active ? (
          <Banner
            tone="neutral"
            title="Obat ini nonaktif"
            action={
              canOpen(user.role, "ubah-obat") ? (
                <Button
                  busy={activate.isPending}
                  onClick={() =>
                    activate.mutate(
                      { id: m.id, active: true },
                      {
                        onSuccess: () => notifyDone("Obat diaktifkan lagi"),
                        onError: (error) => notifyError(error.message),
                      },
                    )
                  }
                >
                  Aktifkan
                </Button>
              ) : null
            }
          >
            Tidak muncul di Catat stok dan saran pesanan. Riwayatnya tetap tersimpan.
          </Banner>
        ) : m.status !== "aman" ? (
          <Banner
            tone={m.status === "kritis" ? "danger" : "warning"}
            title={
              m.daysLeft === null
                ? `Stok ${m.status}`
                : `Perkiraan habis ${lowerFirst(runOutLabel(m.daysLeft))}`
            }
          >
            Sisa {formatNumber(m.stock)} {m.unit}
            {m.daysLeft === null
              ? `, batas aman ${formatNumber(m.safetyStock)}.`
              : `, pemakaian ${usage}.`}
          </Banner>
        ) : null}
        <Stats
          items={[
            {
              label: "Bisa dipakai",
              value: formatNumber(m.stock),
              note: m.expiredStock
                ? `${m.unit}, ${formatNumber(m.expiredStock)} lagi kedaluwarsa`
                : m.unit,
            },
            { label: "Batas aman", value: formatNumber(m.safetyStock), note: m.unit },
            {
              label: "Perkiraan habis",
              value: m.daysLeft === null ? "-" : runOutLabel(m.daysLeft),
              note: m.daysLeft === null ? "butuh catatan 14 hari" : usage,
            },
            {
              label: "Sedang dipesan",
              value: formatNumber(m.onOrder.reduce((s, o) => s + o.quantity, 0)),
              note: orderNote(m),
            },
          ]}
        />
        <WithAside
          main={
            <>
              {demand.points.length ? (
                <DemandCard
                  series={demand}
                  title="Permintaan per tanggal"
                  description={`Dalam ${m.unit}, ${demandRange(demand)}.`}
                  unit={m.unit}
                  detail={false}
                />
              ) : null}
              <Card className="overflow-hidden">
                <CardHead
                  title="Transaksi terakhir"
                  className="pb-4"
                  end={
                    canOpen(user.role, "catat-stok") && transactions.length ? (
                      <Link to="/catat-stok/riwayat" search={{ obat: m.id }} className={textLink}>
                        Lihat semua
                      </Link>
                    ) : null
                  }
                />
                {shown.length === 0 ? (
                  <p className="type-small border-t border-line px-5 py-8 text-muted max-md:px-4">
                    Belum ada catatan masuk atau keluar.
                  </p>
                ) : (
                  <>
                    <Table label={`Transaksi ${m.name}`}>
                      <THead>
                        <Th>Waktu</Th>
                        <Th>Jenis</Th>
                        <Th end>Jumlah</Th>
                        <Th>Keterangan</Th>
                        <Th>Dicatat oleh</Th>
                      </THead>
                      <tbody>
                        {shown.map((t) => (
                          <Tr key={t.id}>
                            <Td className="whitespace-nowrap">{formatDateTime(t.at)}</Td>
                            <Td>
                              <TransactionBadge type={t.type} />
                            </Td>
                            <Td end strong>
                              {signedQuantity(t)}
                            </Td>
                            <Td className="text-muted">{t.place}</Td>
                            <Td>{t.userName}</Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                    <List className="border-t border-line">
                      {shown.map((t) => (
                        <ListRow
                          key={t.id}
                          title={t.place}
                          detail={`${formatDateTime(t.at)}, ${t.userName}`}
                          end={
                            <span className="type-small tabular font-semibold whitespace-nowrap">
                              {signedQuantity(t)}
                            </span>
                          }
                        />
                      ))}
                    </List>
                  </>
                )}
              </Card>
            </>
          }
          aside={
            <>
              <Card>
                <CardHead
                  title="Batch tersimpan"
                  description="Pakai yang paling cepat kedaluwarsa dulu."
                />
                {batches.length ? (
                  <ul className="px-5 pt-2 pb-4 max-md:px-4">
                    {batches.map((b) => (
                      <li key={b.id} className="flex items-start justify-between gap-3 py-2">
                        <span>
                          <span className="type-sku block">{b.number}</span>
                          <span className="type-label block text-muted">
                            Kedaluwarsa {formatDate(b.expiresOn)}
                          </span>
                        </span>
                        <span className="flex flex-col items-end gap-1">
                          <span className="type-label tabular font-semibold">
                            {formatNumber(b.quantity)} {b.unit}
                          </span>
                          <ExpiryBadge expiresOn={b.expiresOn} />
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="type-small px-5 pt-3 pb-5 text-muted max-md:px-4">
                    Belum ada batch tersimpan.
                  </p>
                )}
              </Card>
              <Card>
                <CardHead title="Data obat" />
                <dl className="px-5 pt-2 pb-4 max-md:px-4">
                  <DataRow label="Kategori">{m.category}</DataRow>
                  <DataRow label="Satuan">{m.unit}</DataRow>
                  <DataRow label="Supplier">
                    {m.supplierId && canOpen(user.role, "supplier") ? (
                      <Link to="/supplier/$id" params={{ id: m.supplierId }} className={textLink}>
                        {m.supplierName}
                      </Link>
                    ) : (
                      (m.supplierName ?? "Belum ada")
                    )}
                  </DataRow>
                  {user.role === "staf" ? null : (
                    <DataRow label="Harga satuan">
                      {m.unitPrice === null ? "Belum diisi" : formatRupiah(m.unitPrice)}
                    </DataRow>
                  )}
                </dl>
              </Card>
            </>
          }
        />
      </Stack>
      {panel === "ubah" ? (
        <EditMedicine
          medicine={m}
          onClose={close}
          onDeactivated={() => {
            close();
            void navigate({ to: "/inventori" });
          }}
        />
      ) : null}
      {panel === "catat" ? <RecordOut medicine={m} onClose={close} /> : null}
      {panel === "ajukan" ? <RequestOrder medicine={m} onClose={close} /> : null}
    </>
  );
}
