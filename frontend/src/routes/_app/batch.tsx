import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CalendarCheck, SearchX } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { useAction } from "@/api/actions";
import { batchesQuery } from "@/api/queries";
import type { Batch } from "@/api/types";
import { PrintButton, type PrintContent } from "@/components/print/print-dialog";
import { useUser } from "@/components/shell/use-user";
import { Button } from "@/components/ui/button";
import { Chips } from "@/components/ui/choice";
import { Field, SearchInput, Select, Textarea } from "@/components/ui/field";
import {
  Card,
  CardHead,
  DataRow,
  EmptyState,
  LoadError,
  PageHead,
  PageSkeleton,
  Stack,
  Stats,
} from "@/components/ui/layout";
import { Confirm } from "@/components/ui/overlay";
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
import { ExpiryBadge } from "@/features/stock/expiry-badge";
import { formatDate, formatLongDate, today } from "@/domain/dates";
import { formatNumber } from "@/domain/format";
import { expiryGroup, type ExpiryGroup } from "@/domain/stock";

export const Route = createFileRoute("/_app/batch")({
  validateSearch: z.object({
    q: z.string().optional().catch(undefined),
    tampil: z.enum(["kedaluwarsa", "30", "90", "semua"]).optional().catch(undefined),
    halaman: z.number().int().positive().optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: "Batch dan kedaluwarsa, PIMIS" }] }),
  component: BatchPage,
});

const kinds = (batches: Batch[]) => new Set(batches.map((b) => b.medicineId)).size;
const PAGE = 20;

function printContent(groups: Record<ExpiryGroup, Batch[]>): PrintContent {
  const rows = [...groups.kedaluwarsa, ...groups["30"], ...groups["90"]];
  return {
    heading: "Cetak daftar batch",
    title: "Batch perlu dicek",
    subtitle: formatLongDate(today()),
    fileName: `batch-perlu-dicek-${today()}`,
    sections: [
      {
        label: "Angka utama",
        blocks: [
          {
            type: "stats",
            items: [
              { label: "Sudah kedaluwarsa", value: `${groups.kedaluwarsa.length}`, note: "batch" },
              { label: "Kurang dari 30 hari", value: `${groups["30"].length}`, note: "batch" },
              { label: "30 sampai 90 hari", value: `${groups["90"].length}`, note: "batch" },
            ],
          },
        ],
      },
      {
        label: "Daftar batch",
        blocks: [
          {
            type: "table",
            title: "Daftar batch",
            columns: [
              { label: "Obat", width: 5 },
              { label: "Batch", width: 3 },
              { label: "Kedaluwarsa", width: 3 },
              { label: "Sisa", width: 2, align: "right" },
              { label: "Paraf", width: 2 },
            ],
            rows: rows.map((b) => [
              b.medicineName,
              b.number,
              formatDate(b.expiresOn),
              `${formatNumber(b.quantity)} ${b.unit}`,
              "",
            ]),
            empty: "Tidak ada batch yang perlu dicek.",
          },
        ],
      },
    ],
  };
}

function BatchPage() {
  const params = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data, error, refetch } = useQuery(batchesQuery());
  const [moving, setMoving] = useState<Batch | null>(null);
  const change = (next: Partial<typeof params>, replace = true) =>
    navigate({ search: (old) => ({ ...old, halaman: undefined, ...next }), replace });

  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton stats rows={5} />;

  const groups: Record<ExpiryGroup, Batch[]> = { kedaluwarsa: [], "30": [], "90": [], aman: [] };
  for (const batch of data.batches) groups[expiryGroup(batch.expiresOn, today())].push(batch);
  const check = [...groups.kedaluwarsa, ...groups["30"], ...groups["90"]];
  const q = params.q?.trim().toLowerCase() ?? "";
  const show = params.tampil ?? "cek";
  // Pencarian selalu melihat semua batch, bukan hanya yang sedang disaring.
  const list = (
    q ? data.batches : show === "cek" ? check : show === "semua" ? data.batches : groups[show]
  ).filter((b) => !q || `${b.medicineName} ${b.number}`.toLowerCase().includes(q));
  const expired = list.filter((b) => b.expiresOn < today());
  const usable = list.filter((b) => b.expiresOn >= today());
  const { page, items } = paginate(usable, params.halaman ?? 1, PAGE);

  const table = (title: string, rows: Batch[], old: boolean) => (
    <Card className="overflow-hidden">
      <CardHead title={title} className="pb-4" />
      <Table label={title}>
        <THead>
          <Th className="w-1/2">Obat</Th>
          <Th>Kedaluwarsa</Th>
          <Th end>Sisa</Th>
          <Th>Sisa waktu</Th>
          <ThAction />
        </THead>
        <tbody>
          {rows.map((b) => (
            <Tr key={b.id}>
              <Td>
                <RowLink
                  to="/inventori/$id"
                  params={{ id: b.medicineId }}
                  title={b.medicineName}
                  sku={b.number}
                />
              </Td>
              <Td className="whitespace-nowrap">{formatDate(b.expiresOn)}</Td>
              <Td end strong>
                {formatNumber(b.quantity)} {b.unit}
              </Td>
              <Td>
                <ExpiryBadge expiresOn={b.expiresOn} />
              </Td>
              <Td end>
                {old ? (
                  <Button
                    size="s"
                    variant="primary"
                    className="z-10"
                    aria-label={`Pisahkan ${b.medicineName}, ${b.number}`}
                    onClick={() => setMoving(b)}
                  >
                    Pisahkan
                  </Button>
                ) : (
                  <Chevron />
                )}
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
      <List className="border-t border-line">
        {rows.map((b) => (
          <ListRow
            key={b.id}
            title={
              <RowLink to="/inventori/$id" params={{ id: b.medicineId }} title={b.medicineName} />
            }
            detail={`${b.number}, ${formatNumber(b.quantity)} ${b.unit}, ${formatDate(b.expiresOn)}`}
            end={
              old ? (
                <Button
                  size="s"
                  variant="primary"
                  className="z-10"
                  aria-label={`Pisahkan ${b.medicineName}, ${b.number}`}
                  onClick={() => setMoving(b)}
                >
                  Pisahkan
                </Button>
              ) : (
                <ExpiryBadge expiresOn={b.expiresOn} />
              )
            }
          />
        ))}
      </List>
      {old ? null : (
        <Pager
          page={page}
          pageSize={PAGE}
          total={usable.length}
          noun="batch"
          onPage={(halaman) => change({ halaman }, false)}
        />
      )}
    </Card>
  );

  return (
    <>
      <PageHead
        title="Batch dan kedaluwarsa"
        subtitle="Pakai batch yang paling cepat kedaluwarsa lebih dulu."
        actions={<PrintButton content={printContent(groups)} disabled={!data.batches.length} />}
      />
      <Stack>
        <Stats
          items={[
            {
              label: "Sudah kedaluwarsa",
              value: groups.kedaluwarsa.length,
              note: `batch, ${kinds(groups.kedaluwarsa)} obat`,
              tone: groups.kedaluwarsa.length ? "danger" : undefined,
            },
            {
              label: "Kurang dari 30 hari",
              value: groups["30"].length,
              note: `batch, ${kinds(groups["30"])} obat`,
              tone: groups["30"].length ? "warning" : undefined,
            },
            {
              label: "30 sampai 90 hari",
              value: groups["90"].length,
              note: `batch, ${kinds(groups["90"])} obat`,
            },
            {
              label: "Batch aktif",
              value: formatNumber(data.activeCount),
              note: `${data.medicineCount} jenis obat`,
            },
          ]}
        />
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            label="Cari obat atau nomor batch"
            value={params.q ?? ""}
            onChange={(value) => change({ q: value || undefined })}
          />
          <Chips
            label="Saring sisa waktu"
            value={q ? "semua" : show}
            onChange={(value) =>
              change({ q: undefined, tampil: value === "cek" ? undefined : value })
            }
            className="max-md:w-[calc(100%+32px)]"
            options={[
              { value: "cek", label: `Perlu dicek ${check.length}` },
              { value: "kedaluwarsa", label: `Kedaluwarsa ${groups.kedaluwarsa.length}` },
              { value: "30", label: `< 30 hari ${groups["30"].length}` },
              { value: "90", label: `30-90 hari ${groups["90"].length}` },
              { value: "semua", label: `Semua ${data.batches.length}` },
            ]}
          />
        </div>
        {list.length === 0 ? (
          <Card>
            {q ? (
              <EmptyState
                icon={<SearchX />}
                title={`Tidak ada batch "${params.q}"`}
                action={<Button onClick={() => change({ q: undefined })}>Hapus pencarian</Button>}
              >
                Periksa ejaan obat atau nomor batchnya.
              </EmptyState>
            ) : (
              <EmptyState icon={<CalendarCheck />} title="Tidak ada batch di kelompok ini">
                {data.batches.length
                  ? "Batch lain masih punya waktu lebih lama."
                  : "Batch muncul setelah stok masuk pertama dicatat."}
              </EmptyState>
            )}
          </Card>
        ) : null}
        {expired.length ? table("Sudah kedaluwarsa, pisahkan sekarang", expired, true) : null}
        {usable.length
          ? table(
              show === "semua" || q ? "Batch yang bisa dipakai" : "Pakai lebih dulu",
              items,
              false,
            )
          : null}
      </Stack>
      {moving ? <Quarantine batch={moving} onClose={() => setMoving(null)} /> : null}
    </>
  );
}

const places = ["Lemari karantina", "Gudang pemusnahan", "Dikembalikan ke supplier"];

function Quarantine({ batch, onClose }: { batch: Batch; onClose: () => void }) {
  const move = useAction("quarantineBatch");
  const user = useUser();
  const [place, setPlace] = useState(places[0]!);
  const [note, setNote] = useState("");
  return (
    <Confirm
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Pisahkan batch ${batch.number}?`}
      description={`${batch.medicineName}, kedaluwarsa ${formatDate(batch.expiresOn)}.`}
      confirmLabel="Pisahkan"
      busy={move.isPending}
      error={move.error?.message}
      onConfirm={() =>
        move.mutate(
          { id: batch.id, place, note },
          {
            onSuccess: () => {
              onClose();
              notifyDone("Batch dipisahkan");
            },
          },
        )
      }
    >
      <div className="grid gap-4">
        <dl>
          <DataRow label="Jumlah">
            {formatNumber(batch.quantity)} {batch.unit}
          </DataRow>
          <DataRow label="Stok bisa dipakai">Tidak berubah</DataRow>
          <DataRow label="Dicatat atas nama">{user.name}</DataRow>
        </dl>
        <Field label="Dipindah ke">
          <Select value={place} onChange={(event) => setPlace(event.target.value)}>
            {places.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
        </Field>
        <Field label="Catatan (opsional)">
          <Textarea value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      </div>
    </Confirm>
  );
}
