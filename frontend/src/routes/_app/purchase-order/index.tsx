import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CircleCheck, ClipboardList, Plus, SearchX, Sparkles } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { useAction } from "@/api/actions";
import { medicinesQuery, ordersQuery, suggestionsQuery } from "@/api/queries";
import type { PurchaseOrder, Suggestion, Suggestions } from "@/api/types";
import { useUser } from "@/components/shell/use-user";
import { Badge, PoBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Checkbox, Chips, TabButtons } from "@/components/ui/choice";
import { SearchInput } from "@/components/ui/field";
import {
  Banner,
  Card,
  CardHead,
  EmptyState,
  LoadError,
  PageHead,
  PageSkeleton,
  Stack,
  textLink,
} from "@/components/ui/layout";
import {
  Chevron,
  List,
  ListRow,
  Pager,
  paginate,
  RowLink,
  Table,
  Td,
  Th,
  ThAction,
  THead,
  Tr,
} from "@/components/ui/table";
import { notifyDone } from "@/components/ui/toast";
import { formatDate, formatTime, today } from "@/domain/dates";
import { formatNumber, formatRupiah, lowerFirst } from "@/domain/format";
import { isDraft, poStatusLabel, type PoStatus } from "@/domain/purchase-order";
import { runOutLabel } from "@/domain/stock";

const statuses = ["terkirim", "menunggu-susulan", "disetujui", "selesai", "ditolak"] as const;

export const Route = createFileRoute("/_app/purchase-order/")({
  validateSearch: z.object({
    tab: z.enum(["saran", "draf", "riwayat"]).optional().catch(undefined),
    q: z.string().optional().catch(undefined),
    status: z.enum(statuses).optional().catch(undefined),
    halaman: z.number().int().positive().optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: "Purchase order, PIMIS" }] }),
  component: OrdersPage,
});

function OrdersPage() {
  const { tab = "saran" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const user = useUser();
  const orders = useQuery(ordersQuery());
  const suggestions = useQuery(suggestionsQuery());
  const error = orders.error ?? suggestions.error;
  if (error) {
    return (
      <LoadError
        error={error}
        onRetry={() => {
          void orders.refetch();
          void suggestions.refetch();
        }}
      />
    );
  }
  if (!orders.data || !suggestions.data) return <PageSkeleton rows={5} />;

  const manager = user.role === "manajer";
  const drafts = orders.data.filter((o) => isDraft(o.status));
  const arriving = orders.data.filter((o) => o.status === "terkirim" && o.arrivesOn === today());
  const waiting = manager ? "menunggu persetujuan" : "menunggu persetujuan manajer";

  return (
    <>
      <PageHead
        title="Purchase order"
        subtitle={`${drafts.length ? `${drafts.length} draf ${waiting}` : "Tidak ada draf yang menunggu"}, ${arriving.length ? `${arriving.length} kiriman tiba hari ini` : "tidak ada kiriman hari ini"}.`}
        actions={
          <ButtonLink to="/purchase-order/buat" icon={<Plus aria-hidden />}>
            {manager ? "Buat PO" : "Ajukan PO"}
          </ButtonLink>
        }
      />
      <div className="mb-5">
        <TabButtons
          label="Bagian purchase order"
          value={tab}
          onChange={(value) =>
            navigate({
              search: { tab: value === "saran" ? undefined : (value as "draf" | "riwayat") },
            })
          }
          items={[
            { value: "saran", label: "Saran sistem" },
            { value: "draf", label: drafts.length ? `Draf ${drafts.length}` : "Draf" },
            { value: "riwayat", label: "Riwayat" },
          ]}
        />
      </div>
      {tab === "saran" ? (
        <SuggestionTab data={suggestions.data} manager={manager} />
      ) : tab === "draf" ? (
        <DraftTab drafts={drafts} manager={manager} />
      ) : (
        <HistoryTab orders={orders.data.filter((o) => !isDraft(o.status))} />
      )}
    </>
  );
}

const reason = (s: Pick<Suggestion, "daysLeft">) => (
  <Badge tone={s.daysLeft !== null && s.daysLeft <= 7 ? "danger" : "warning"}>
    {s.daysLeft === null ? "Di bawah batas aman" : `Habis ${lowerFirst(runOutLabel(s.daysLeft))}`}
  </Badge>
);

function SuggestionTab({ data, manager }: { data: Suggestions; manager: boolean }) {
  const { data: medicines } = useQuery(medicinesQuery());
  const [skipped, setSkipped] = useState<string[]>([]);
  const create = useAction("draftSuggestions");
  const navigate = Route.useNavigate();
  const chosen = data.open.filter((s) => !skipped.includes(s.medicineId));
  const suppliers = new Set(chosen.map((s) => s.supplierId)).size;
  const groups = [...new Set(data.open.map((s) => s.supplierId))].map((id) =>
    data.open.filter((s) => s.supplierId === id),
  );
  const updated = data.calculatedAt ? ` Diperbarui pukul ${formatTime(data.calculatedAt)}.` : "";

  const toggle = (id: string, on: boolean) =>
    setSkipped(on ? skipped.filter((s) => s !== id) : [...skipped, id]);

  if (data.open.length === 0 && data.inDraft.length === 0) {
    const empty = medicines?.length === 0;
    return (
      <Card>
        <EmptyState
          icon={<Sparkles />}
          title={empty ? "Belum ada saran" : "Belum ada yang perlu dipesan"}
        >
          {empty || !data.calculatedAt
            ? "Saran muncul setelah ada catatan obat keluar selama 14 hari."
            : `Stok dan kiriman yang berjalan masih cukup.${updated}`}
        </EmptyState>
      </Card>
    );
  }

  return (
    <Stack>
      {data.open.length ? (
        <Banner
          tone="brand"
          icon={<Sparkles />}
          title={`${data.open.length} obat belum dipesan`}
          action={
            <Button
              variant="primary"
              disabled={!chosen.length}
              busy={create.isPending}
              onClick={() =>
                create.mutate(
                  {
                    items: chosen.map((s) => ({ medicineId: s.medicineId, quantity: s.suggested })),
                    note: "",
                  },
                  {
                    onSuccess: (created) => {
                      setSkipped([]);
                      notifyDone(
                        manager
                          ? `${created.length} draf PO dibuat`
                          : "Pesanan diajukan ke manajer",
                      );
                      void navigate({ search: { tab: "draf" } });
                    },
                  },
                )
              }
            >
              {!chosen.length
                ? "Pilih obat dulu"
                : manager
                  ? `Buat ${suppliers} draf PO`
                  : `Ajukan ${suppliers} pesanan`}
            </Button>
          }
        >
          Dihitung dari perkiraan 30 hari, dikurangi yang sedang dikirim dan yang sudah ada di draf.
          {updated}
        </Banner>
      ) : (
        <Banner
          tone="success"
          icon={<CircleCheck />}
          title="Semua saran sudah masuk draf"
          action={
            <ButtonLink to="/purchase-order" search={{ tab: "draf" }}>
              Lihat draf
            </ButtonLink>
          }
        >
          Saran baru dihitung besok pukul 06.00.
        </Banner>
      )}
      {create.error ? (
        <p role="alert" className="type-small text-fg-danger">
          {create.error.message}
        </p>
      ) : null}
      {groups.map((group) => (
        <Card key={group[0]!.supplierId} className="overflow-hidden">
          <CardHead
            title={group[0]!.supplierName}
            className="pb-4"
            end={
              <span className="type-label text-muted">1 draf, kirim {group[0]!.leadDays} hari</span>
            }
          />
          <Table label={`Saran untuk ${group[0]!.supplierName}`} className="table-fixed">
            <THead>
              <th scope="col" className="w-14 pl-5">
                <span className="sr-only">Pilih</span>
              </th>
              <Th className="w-[30%]">Obat</Th>
              <Th end>Stok</Th>
              <Th end>Perkiraan 30 hari</Th>
              <Th end>Sedang dikirim</Th>
              <Th end>Saran pesan</Th>
              <Th className="w-44">Alasan</Th>
            </THead>
            <tbody>
              {group.map((s) => (
                <Tr key={s.medicineId}>
                  <Td>
                    <Checkbox
                      aria-label={`Pesan ${s.medicineName}`}
                      checked={!skipped.includes(s.medicineId)}
                      onCheckedChange={(on) => toggle(s.medicineId, on === true)}
                    />
                  </Td>
                  <Td>
                    <span className="block font-semibold">{s.medicineName}</span>
                    <span className="type-sku block text-muted">{s.sku}</span>
                  </Td>
                  <Td end>{formatNumber(s.stock)}</Td>
                  <Td end>{formatNumber(s.forecast30)}</Td>
                  <Td end>{formatNumber(s.incoming)}</Td>
                  <Td end strong>
                    {formatNumber(s.suggested)}
                  </Td>
                  <Td>{reason(s)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <List className="border-t border-line">
            {group.map((s) => (
              <li key={s.medicineId} className="flex items-start gap-3 px-4 py-3.5">
                <Checkbox
                  className="mt-0.5"
                  aria-label={`Pesan ${s.medicineName}`}
                  checked={!skipped.includes(s.medicineId)}
                  onCheckedChange={(on) => toggle(s.medicineId, on === true)}
                />
                <span className="min-w-0 flex-1">
                  <span className="type-small block font-semibold">{s.medicineName}</span>
                  <span className="type-label block text-muted">
                    Stok {formatNumber(s.stock)}, perkiraan {formatNumber(s.forecast30)}
                    {s.incoming ? `, dikirim ${formatNumber(s.incoming)}` : ""}
                  </span>
                  <span className="mt-1.5 block">{reason(s)}</span>
                </span>
                <span className="text-right">
                  <span className="type-small tabular block font-semibold">
                    {formatNumber(s.suggested)}
                  </span>
                  <span className="type-label block text-muted">saran</span>
                </span>
              </li>
            ))}
          </List>
        </Card>
      ))}
      {data.inDraft.length ? (
        <Card className="overflow-hidden">
          <CardHead title="Sudah ada di draf" className="pb-4" />
          <Table label="Saran yang sudah ada di draf" className="table-fixed">
            <THead>
              <Th className="w-[34%]">Obat</Th>
              <Th end>Stok</Th>
              <Th end>Perkiraan 30 hari</Th>
              <Th end>Sedang dikirim</Th>
              <Th end>Di draf</Th>
              <Th className="w-44">Ada di</Th>
            </THead>
            <tbody>
              {data.inDraft.map((s) => (
                <Tr key={`${s.medicineId}${s.poId}`}>
                  <Td>
                    <span className="block font-semibold">{s.medicineName}</span>
                    <span className="type-sku block text-muted">{s.sku}</span>
                  </Td>
                  <Td end>{formatNumber(s.stock)}</Td>
                  <Td end>{formatNumber(s.forecast30)}</Td>
                  <Td end>{formatNumber(s.incoming)}</Td>
                  <Td end strong>
                    {formatNumber(s.draftQuantity)}
                  </Td>
                  <Td>
                    <Link to="/purchase-order/$id" params={{ id: s.poId }} className={textLink}>
                      {s.poNumber}
                    </Link>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <List className="border-t border-line">
            {data.inDraft.map((s) => (
              <ListRow
                key={`${s.medicineId}${s.poId}`}
                title={
                  <RowLink
                    to="/purchase-order/$id"
                    params={{ id: s.poId }}
                    title={s.medicineName}
                  />
                }
                detail={`${s.poNumber}, stok ${formatNumber(s.stock)}`}
                end={
                  <span className="type-small tabular font-semibold">
                    {formatNumber(s.draftQuantity)}
                  </span>
                }
              />
            ))}
          </List>
        </Card>
      ) : null}
    </Stack>
  );
}

function OrderTable({
  label,
  orders,
  action,
}: {
  label: string;
  orders: PurchaseOrder[];
  action: string;
}) {
  return (
    <>
      <Table label={label}>
        <THead>
          <Th className="w-[34%]">Nomor PO</Th>
          <Th>Dibuat</Th>
          <Th end>Item</Th>
          <Th end>Perkiraan total</Th>
          <Th>Status</Th>
          <ThAction />
        </THead>
        <tbody>
          {orders.map((o) => (
            <Tr key={o.id}>
              <Td>
                <RowLink to="/purchase-order/$id" params={{ id: o.id }} title={o.number} />
                <span className="type-label block text-muted">{o.supplierName}</span>
              </Td>
              <Td className="text-muted">{formatDate(o.createdAt)}</Td>
              <Td end>{o.items.length}</Td>
              <Td end strong>
                {formatRupiah(o.total)}
              </Td>
              <Td>
                <PoBadge status={o.status} />
              </Td>
              <Td>
                <span
                  aria-hidden
                  className="type-small flex items-center justify-end gap-1 font-semibold text-link"
                >
                  {action}
                  <Chevron />
                </span>
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
      <List>
        {orders.map((o) => (
          <ListRow
            key={o.id}
            title={<RowLink to="/purchase-order/$id" params={{ id: o.id }} title={o.number} />}
            detail={
              <>
                {o.supplierName}, {formatDate(o.createdAt)}
                <br />
                {o.items.length} item, {formatRupiah(o.total)}
              </>
            }
            end={<PoBadge status={o.status} />}
          />
        ))}
      </List>
    </>
  );
}

function DraftTab({ drafts, manager }: { drafts: PurchaseOrder[]; manager: boolean }) {
  if (!drafts.length) {
    return (
      <Card>
        <EmptyState
          icon={<ClipboardList />}
          title="Tidak ada draf"
          action={<ButtonLink to="/purchase-order">Lihat saran sistem</ButtonLink>}
        >
          Draf muncul dari saran sistem atau PO yang dibuat orang.
        </EmptyState>
      </Card>
    );
  }
  return (
    <>
      <p className="type-small mb-4 text-muted">
        Draf sistem dibuat dari saran. Draf manual dibuat oleh orang.
      </p>
      <Card className="overflow-hidden">
        <OrderTable label="Draf PO" orders={drafts} action={manager ? "Tinjau" : "Buka"} />
      </Card>
    </>
  );
}

const PAGE = 20;

function HistoryTab({ orders }: { orders: PurchaseOrder[] }) {
  const { q = "", status, halaman } = Route.useSearch();
  const navigate = Route.useNavigate();
  const change = (next: { q?: string; status?: (typeof statuses)[number]; halaman?: number }) =>
    navigate({ search: (old) => ({ ...old, halaman: undefined, ...next }), replace: true });
  const text = q.trim().toLowerCase();
  const list = orders.filter(
    (o) =>
      (!status || o.status === status) &&
      (!text || `${o.number} ${o.supplierName}`.toLowerCase().includes(text)),
  );
  const { page, items } = paginate(list, halaman ?? 1, PAGE);
  const shown = statuses.filter(
    (s) => s !== "menunggu-susulan" || orders.some((o) => o.status === s),
  );

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          label="Cari nomor PO atau supplier"
          value={q}
          onChange={(value) => change({ q: value || undefined })}
        />
        <Chips<PoStatus | "semua">
          label="Saring status"
          value={status ?? "semua"}
          onChange={(value) =>
            change({ status: value === "semua" ? undefined : (value as (typeof statuses)[number]) })
          }
          className="max-md:w-[calc(100%+32px)]"
          options={[
            { value: "semua", label: "Semua" },
            ...shown.map((s) => ({ value: s, label: poStatusLabel[s] })),
          ]}
        />
      </div>
      <Card className="overflow-hidden">
        {items.length ? (
          <>
            <OrderTable label="Riwayat PO" orders={items} action="Buka" />
            <Pager
              page={page}
              pageSize={PAGE}
              total={list.length}
              noun="PO"
              onPage={(next) => change({ halaman: next })}
            />
          </>
        ) : (
          <EmptyState
            icon={orders.length ? <SearchX /> : <ClipboardList />}
            title={orders.length ? "Tidak ada PO yang cocok" : "Belum ada PO"}
            action={
              orders.length ? (
                <Button onClick={() => change({ q: undefined, status: undefined })}>
                  Hapus filter
                </Button>
              ) : null
            }
          >
            {orders.length
              ? "Periksa nomornya, atau pilih status lain."
              : "PO yang sudah disetujui, dikirim, atau ditolak tersimpan di sini."}
          </EmptyState>
        )}
      </Card>
    </>
  );
}
