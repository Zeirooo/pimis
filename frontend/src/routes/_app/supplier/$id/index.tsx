import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { useAction } from "@/api/actions";
import { ApiError } from "@/api/client";
import { supplierQuery, suppliersQuery } from "@/api/queries";
import { isDraft } from "@/domain/purchase-order";
import type { SupplierDetail } from "@/api/types";
import { Avatar } from "@/components/shell/avatar";
import { NotFound } from "@/components/shell/states";
import { useUser } from "@/components/shell/use-user";
import { ActiveBadge, PoBadge, StockBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import {
  Banner,
  Card,
  cardBody,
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
import { Confirm } from "@/components/ui/overlay";
import { List, ListRow, RowLink, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { notifyDone, notifyError } from "@/components/ui/toast";
import { formatDate } from "@/domain/dates";
import { formatNumber, formatRupiah, formatRupiahShort } from "@/domain/format";
import { canOpen } from "@/domain/roles";

export const Route = createFileRoute("/_app/supplier/$id/")({
  staticData: { detail: true },
  head: () => ({ meta: [{ title: "Detail supplier, PIMIS" }] }),
  component: SupplierPage,
});

function SupplierPage() {
  const { id } = Route.useParams();
  const { data, error, refetch } = useQuery(supplierQuery(id));
  if (error instanceof ApiError && error.status === 404) return <NotFound />;
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton stats rows={4} />;
  return <Detail key={id} data={data} />;
}

function Detail({ data }: { data: SupplierDetail }) {
  const { supplier: s, orders, medicines } = data;
  const user = useUser();
  const activate = useAction("activateSupplier");
  const [closing, setClosing] = useState(false);
  const mayOrder = canOpen(user.role, "purchase-order");

  return (
    <>
      <PageHead
        title={s.name}
        subtitle={
          s.medicineCount
            ? `${s.medicineCount} obat dipasok, rata-rata tiba ${s.leadDays} hari setelah PO terkirim`
            : "Tidak memasok obat saat ini"
        }
        back={{ to: "/supplier" }}
        barTitle="Detail supplier"
        actions={
          <>
            {s.active ? <Button onClick={() => setClosing(true)}>Nonaktifkan</Button> : null}
            <ButtonLink to="/supplier/$id/ubah" params={{ id: s.id }} icon={<Pencil aria-hidden />}>
              Ubah
            </ButtonLink>
            {!s.active ? (
              <Button
                variant="primary"
                busy={activate.isPending}
                onClick={() =>
                  activate.mutate(s.id, {
                    onSuccess: () => notifyDone("Supplier diaktifkan"),
                    onError: (error) => notifyError(error.message),
                  })
                }
              >
                Aktifkan
              </Button>
            ) : mayOrder && s.medicineCount ? (
              <ButtonLink
                to="/purchase-order/buat"
                search={{ supplier: s.id }}
                variant="primary"
                icon={<Plus aria-hidden />}
              >
                Buat PO
              </ButtonLink>
            ) : null}
          </>
        }
      />
      <Stack>
        {s.active ? null : (
          <Banner tone="neutral" title="Supplier ini nonaktif">
            Tidak muncul saat membuat PO. Riwayatnya tetap tersimpan.
          </Banner>
        )}
        <Stats
          items={[
            {
              label: "PO tahun ini",
              value: data.ordersThisYear,
              note: `${data.ordersThisMonth} bulan ini`,
            },
            {
              label: "Tepat waktu",
              value: data.onTime,
              note: data.deliveries
                ? `dari ${data.deliveries} kiriman yang sudah diterima`
                : "belum ada kiriman tahun ini",
            },
            {
              label: "Belanja tahun ini",
              value: formatRupiahShort(data.spendThisYear),
              note: "perkiraan dari harga di PO",
            },
            { label: "Rata-rata kirim", value: `${s.leadDays} hari`, note: "sejak PO terkirim" },
          ]}
        />
        <WithAside
          main={
            <>
              <Card className="overflow-hidden">
                <CardHead
                  title="Purchase order"
                  className="pb-4"
                  end={
                    orders.length > 5 && mayOrder ? (
                      <Link
                        to="/purchase-order"
                        search={{ tab: "riwayat", q: s.name }}
                        className={textLink}
                      >
                        Lihat semua
                      </Link>
                    ) : null
                  }
                />
                {orders.length === 0 ? (
                  <p className="type-small border-t border-line px-5 py-6 text-muted max-md:px-4">
                    Belum ada PO.
                  </p>
                ) : (
                  <>
                    <Table label={`PO ke ${s.name}`}>
                      <THead>
                        <Th>Nomor PO</Th>
                        <Th>Dibuat</Th>
                        <Th end>Total</Th>
                        <Th>Status</Th>
                      </THead>
                      <tbody>
                        {orders.slice(0, 5).map((o) => (
                          <Tr key={o.id}>
                            <Td strong>
                              {mayOrder ? (
                                <RowLink
                                  to="/purchase-order/$id"
                                  params={{ id: o.id }}
                                  title={o.number}
                                />
                              ) : (
                                o.number
                              )}
                            </Td>
                            <Td className="text-muted">{formatDate(o.createdAt)}</Td>
                            <Td end strong>
                              {formatRupiah(o.total)}
                            </Td>
                            <Td>
                              <PoBadge status={o.status} />
                            </Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                    <List className="border-t border-line">
                      {orders.slice(0, 5).map((o) => (
                        <ListRow
                          key={o.id}
                          title={
                            mayOrder ? (
                              <RowLink
                                to="/purchase-order/$id"
                                params={{ id: o.id }}
                                title={o.number}
                              />
                            ) : (
                              o.number
                            )
                          }
                          detail={`${formatDate(o.createdAt)}, ${formatRupiah(o.total)}`}
                          end={<PoBadge status={o.status} />}
                        />
                      ))}
                    </List>
                  </>
                )}
              </Card>
              {medicines.length ? (
                <Card className="overflow-hidden">
                  <CardHead
                    title="Obat dipasok"
                    className="pb-4"
                    end={
                      medicines.length > 5 ? (
                        <Link to="/inventori" search={{ supplier: s.id }} className={textLink}>
                          Lihat semua {medicines.length}
                        </Link>
                      ) : null
                    }
                  />
                  <Table label={`Obat dari ${s.name}`}>
                    <THead>
                      <Th className="w-1/2">Obat</Th>
                      <Th end>Stok</Th>
                      <Th>Status</Th>
                    </THead>
                    <tbody>
                      {medicines.slice(0, 5).map((m) => (
                        <Tr key={m.id}>
                          <Td>
                            <RowLink
                              to="/inventori/$id"
                              params={{ id: m.id }}
                              title={m.name}
                              sku={m.sku}
                            />
                          </Td>
                          <Td end>
                            {formatNumber(m.stock)} {m.unit}
                          </Td>
                          <Td>
                            <StockBadge status={m.status} />
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                  <List className="border-t border-line">
                    {medicines.slice(0, 5).map((m) => (
                      <ListRow
                        key={m.id}
                        title={<RowLink to="/inventori/$id" params={{ id: m.id }} title={m.name} />}
                        detail={`${formatNumber(m.stock)} ${m.unit}`}
                        end={<StockBadge status={m.status} />}
                      />
                    ))}
                  </List>
                </Card>
              ) : null}
            </>
          }
          aside={
            <Card>
              <CardHead title="Kontak" end={<ActiveBadge active={s.active} />} />
              <div className={cardBody}>
                {s.contact ? (
                  <>
                    <div className="mb-2 flex items-center gap-3">
                      <Avatar name={s.contact} soft />
                      <div>
                        <p className="type-small font-semibold">{s.contact}</p>
                        <p className="type-label text-muted">Perwakilan supplier</p>
                      </div>
                    </div>
                    <dl>
                      <DataRow label="Telepon">
                        {s.phone ? (
                          <a href={`tel:${s.phone.replace(/[^\d+]/g, "")}`}>{s.phone}</a>
                        ) : (
                          "-"
                        )}
                      </DataRow>
                      <DataRow label="Email">
                        {s.email ? (
                          <a href={`mailto:${s.email}`} className="break-all">
                            {s.email}
                          </a>
                        ) : (
                          "-"
                        )}
                      </DataRow>
                    </dl>
                  </>
                ) : (
                  <>
                    <p className="type-small text-muted">
                      PO belum bisa dikirim lewat email sampai kontaknya diisi.
                    </p>
                    <ButtonLink to="/supplier/$id/ubah" params={{ id: s.id }} className="mt-4">
                      Isi kontak
                    </ButtonLink>
                  </>
                )}
              </div>
            </Card>
          }
        />
      </Stack>
      {closing ? <Deactivate data={data} onClose={() => setClosing(false)} /> : null}
    </>
  );
}

function Deactivate({ data, onClose }: { data: SupplierDetail; onClose: () => void }) {
  const { supplier: s, medicines, orders } = data;
  const { data: suppliers = [] } = useQuery(suppliersQuery());
  const deactivate = useAction("deactivateSupplier");
  const [moveTo, setMoveTo] = useState("");
  const [tried, setTried] = useState(false);
  // Obat dan PO yang belum dikirim sama-sama butuh supplier baru.
  const unsent = orders.filter((o) => isDraft(o.status) || o.status === "disetujui").length;
  const moving = [
    medicines.length ? `${medicines.length} obat` : "",
    unsent ? `${unsent} PO yang belum dikirim` : "",
  ]
    .filter(Boolean)
    .join(" dan ");
  return (
    <Confirm
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Nonaktifkan ${s.name}?`}
      description="Tidak muncul lagi saat membuat PO. Riwayatnya tetap ada."
      confirmLabel={moving ? "Pindahkan dan nonaktifkan" : "Nonaktifkan"}
      busy={deactivate.isPending}
      error={deactivate.error?.message}
      onConfirm={() => {
        setTried(true);
        if (moving && !moveTo) return;
        deactivate.mutate(
          { id: s.id, moveTo: moveTo || undefined },
          {
            onSuccess: () => {
              onClose();
              notifyDone("Supplier dinonaktifkan");
            },
          },
        );
      }}
    >
      <div className="grid gap-4">
        {moving ? (
          <>
            <Banner tone="warning" title={`${moving} masih memakai supplier ini`}>
              Pilih supplier pengganti dulu supaya saran pesan tetap berjalan.
            </Banner>
            <Field
              label={`Pindahkan ${moving} ke`}
              error={tried && !moveTo ? "Pilih supplier pengganti." : undefined}
            >
              <Select value={moveTo} onChange={(event) => setMoveTo(event.target.value)}>
                <option value="">Pilih supplier</option>
                {suppliers
                  .filter((x) => x.active && x.id !== s.id)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
              </Select>
            </Field>
          </>
        ) : null}
        <p className="type-small text-muted">
          Bisa diaktifkan lagi kapan saja dari halaman rinciannya.
        </p>
      </div>
    </Confirm>
  );
}
