import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  CalendarDays,
  Check,
  Download,
  History,
  ListFilter,
  SearchX,
} from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { useAction } from "@/api/actions";
import { ApiError } from "@/api/client";
import { transactionsQuery, type TransactionList } from "@/api/queries";
import type { Transaction } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Chips } from "@/components/ui/choice";
import { Field, NumberInput, parseQuantity, SearchInput, Select } from "@/components/ui/field";
import {
  Card,
  DataRow,
  EmptyState,
  LoadError,
  PageHead,
  PageSkeleton,
} from "@/components/ui/layout";
import { Drawer, Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/overlay";
import {
  Chevron,
  List,
  ListRow,
  Pager,
  paginate,
  RowButton,
  Table,
  Td,
  Th,
  ThAction,
  THead,
  Tr,
} from "@/components/ui/table";
import { notifyDone } from "@/components/ui/toast";
import { signedQuantity, TransactionBadge } from "@/features/medicine/transaction-badge";
import { formatDateTime, formatLongDate, formatRange, formatShortDate } from "@/domain/dates";
import { formatNumber } from "@/domain/format";
import { downloadCsv } from "@/lib/csv";

const search = z.object({
  q: z.string().optional().catch(undefined),
  jenis: z.enum(["masuk", "keluar"]).optional().catch(undefined),
  tanggal: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .catch(undefined),
  petugas: z.string().optional().catch(undefined),
  tempat: z.string().optional().catch(undefined),
  obat: z.string().optional().catch(undefined),
  halaman: z.number().int().positive().optional().catch(undefined),
});
type Search = z.infer<typeof search>;

export const Route = createFileRoute("/_app/catat-stok/riwayat")({
  staticData: { detail: true },
  validateSearch: search,
  head: () => ({ meta: [{ title: "Riwayat transaksi, PIMIS" }] }),
  component: HistoryPage,
});

const PAGE = 20;

function HistoryPage() {
  const params = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data, error, refetch } = useQuery(
    transactionsQuery({
      q: params.q,
      day: params.tanggal,
      type: params.jenis,
      user: params.petugas,
      place: params.tempat,
      medicineId: params.obat,
    }),
  );
  const [filtering, setFiltering] = useState(false);
  const [selected, setSelected] = useState<Transaction | null>(null);
  const change = (next: Partial<Search>, replace = true) =>
    navigate({ search: (old) => ({ ...old, halaman: undefined, ...next }), replace });

  if (error && !data) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton rows={8} />;

  const { page, items } = paginate(data.items, params.halaman ?? 1, PAGE);
  const extra = Number(Boolean(params.petugas)) + Number(Boolean(params.tempat));
  const range = data.from && data.to ? formatRange(data.from, data.to) : "";
  const medicineName = params.obat ? data.items[0]?.medicineName : undefined;

  const exportCsv = () => {
    downloadCsv("riwayat-transaksi", [
      [
        "Waktu",
        "Obat",
        "SKU",
        "Jenis",
        "Jumlah",
        "Satuan",
        "Stok setelahnya",
        "Keterangan",
        "Catatan",
        "Dicatat oleh",
      ],
      ...data.items.map((t) => [
        t.at.replace("T", " "),
        t.medicineName,
        t.sku,
        t.type === "masuk" ? "Masuk" : "Keluar",
        t.quantity,
        t.unit,
        t.stockAfter,
        t.place,
        t.note,
        t.userName,
      ]),
    ]);
    notifyDone("riwayat-transaksi.csv diunduh");
  };

  return (
    <>
      <PageHead
        title="Riwayat transaksi"
        subtitle={
          data.total ? `${formatNumber(data.total)} transaksi, ${range}.` : "Belum ada transaksi."
        }
        back={{ to: "/catat-stok" }}
        barTitle="Riwayat transaksi"
        actions={
          <>
            <Button icon={<Download />} disabled={!data.items.length} onClick={exportCsv}>
              Unduh CSV
            </Button>
            <ButtonLink to="/catat-stok" variant="primary" icon={<ArrowLeftRight aria-hidden />}>
              Catat stok
            </ButtonLink>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          label="Cari obat atau tujuan"
          value={params.q ?? ""}
          onChange={(q) => change({ q: q || undefined })}
        />
        <Chips
          label="Jenis transaksi"
          value={params.jenis ?? "semua"}
          onChange={(value) => change({ jenis: value === "semua" ? undefined : value })}
          options={[
            { value: "semua", label: "Semua" },
            { value: "masuk", label: "Masuk" },
            { value: "keluar", label: "Keluar" },
          ]}
        />
        <div className="flex gap-3 max-md:w-full max-md:[&>*]:flex-1 md:ml-auto">
          <DayMenu data={data} value={params.tanggal} onChange={(tanggal) => change({ tanggal })} />
          <Button icon={<ListFilter />} onClick={() => setFiltering(true)}>
            Filter lain
            {extra ? <Badge tone="brand">{extra}</Badge> : null}
          </Button>
        </div>
      </div>
      {params.obat ? (
        <p className="type-small mb-4 flex flex-wrap items-center gap-3">
          Hanya {medicineName ?? "satu obat"}.
          <Button size="s" onClick={() => change({ obat: undefined })}>
            Tampilkan semua obat
          </Button>
        </p>
      ) : null}

      {items.length === 0 ? (
        <Card>
          {data.total === 0 ? (
            <EmptyState
              icon={<History />}
              title="Belum ada transaksi"
              action={<ButtonLink to="/catat-stok">Catat stok</ButtonLink>}
            >
              Setiap obat masuk dan keluar tercatat di sini.
            </EmptyState>
          ) : (
            <EmptyState
              icon={<SearchX />}
              title="Tidak ada transaksi yang cocok"
              action={
                <Button onClick={() => navigate({ search: {}, replace: true })}>
                  Hapus semua filter
                </Button>
              }
            >
              Longgarkan pencarian atau pilih tanggal lain.
            </EmptyState>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <Table label="Riwayat transaksi">
            <THead>
              <Th>Waktu</Th>
              <Th>Obat</Th>
              <Th>Jenis</Th>
              <Th end>Jumlah</Th>
              <Th end className="max-xl:hidden">
                Stok setelahnya
              </Th>
              <Th>Keterangan</Th>
              <Th className="max-lg:hidden">Dicatat oleh</Th>
              <ThAction />
            </THead>
            <tbody>
              {items.map((t) => (
                <Tr key={t.id}>
                  <Td className="h-12 whitespace-nowrap">{formatDateTime(t.at)}</Td>
                  <Td className="h-12">
                    <RowButton onClick={() => setSelected(t)}>{t.medicineName}</RowButton>
                  </Td>
                  <Td className="h-12">
                    <TransactionBadge type={t.type} />
                  </Td>
                  <Td end strong className="h-12">
                    {signedQuantity(t)}
                  </Td>
                  <Td end className="h-12 text-muted max-xl:hidden">
                    {formatNumber(t.stockAfter)}
                  </Td>
                  <Td className="h-12 text-muted">
                    {t.place}
                    {t.corrected ? ", sudah dikoreksi" : ""}
                  </Td>
                  <Td className="h-12 max-lg:hidden">{t.userName}</Td>
                  <Td className="h-12">
                    <Chevron />
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <List>
            {items.map((t) => (
              <ListRow
                key={t.id}
                title={<RowButton onClick={() => setSelected(t)}>{t.medicineName}</RowButton>}
                detail={`${formatDateTime(t.at)}, ${t.place}`}
                end={
                  <span className="type-small tabular font-semibold whitespace-nowrap">
                    {signedQuantity(t)}
                  </span>
                }
              />
            ))}
          </List>
          <Pager
            page={page}
            pageSize={PAGE}
            total={data.items.length}
            onPage={(halaman) => change({ halaman }, false)}
          />
        </Card>
      )}
      {filtering ? (
        <FilterDrawer
          data={data}
          params={params}
          onClose={() => setFiltering(false)}
          onApply={(next) => {
            void change(next);
            setFiltering(false);
          }}
        />
      ) : null}
      {selected ? (
        <TransactionDrawer transaction={selected} onClose={() => setSelected(null)} />
      ) : null}
    </>
  );
}

function DayMenu({
  data,
  value,
  onChange,
}: {
  data: TransactionList;
  value?: string;
  onChange: (day: string | undefined) => void;
}) {
  const all =
    data.from && data.to ? formatRange(data.from, data.to).replace(/ \d{4}$/, "") : "Semua tanggal";
  const option = (key: string, label: string, count: number, active: boolean, day?: string) => (
    <MenuItem key={key} onSelect={() => onChange(day)} className="py-1.5">
      <span className="flex-1">
        <span className="block font-semibold">{label}</span>
        <span className="type-label block text-muted">{formatNumber(count)} transaksi</span>
      </span>
      {active ? <Check aria-label="Dipilih" /> : null}
    </MenuItem>
  );
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button
          icon={<CalendarDays />}
          aria-label={`Tanggal, ${value ? formatLongDate(value) : all}`}
        >
          {value ? formatShortDate(value) : all}
        </Button>
      </MenuTrigger>
      <MenuContent className="max-h-[420px] w-72 overflow-y-auto">
        {option("semua", all, data.total, !value)}
        {data.days.map((d) =>
          option(d.day, formatLongDate(d.day), d.count, d.day === value, d.day),
        )}
      </MenuContent>
    </Menu>
  );
}

function FilterDrawer({
  data,
  params,
  onClose,
  onApply,
}: {
  data: TransactionList;
  params: Search;
  onClose: () => void;
  onApply: (next: Partial<Search>) => void;
}) {
  const [petugas, setPetugas] = useState(params.petugas ?? "");
  const [tempat, setTempat] = useState(params.tempat ?? "");
  return (
    <Drawer
      open
      onOpenChange={(open) => !open && onClose()}
      title="Filter lain"
      description="Saring daftar transaksi."
      footer={
        <>
          <Button onClick={() => onApply({ petugas: undefined, tempat: undefined })}>
            Hapus filter
          </Button>
          <Button
            variant="primary"
            onClick={() => onApply({ petugas: petugas || undefined, tempat: tempat || undefined })}
          >
            Terapkan
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label="Dicatat oleh">
          <Select value={petugas} onChange={(event) => setPetugas(event.target.value)}>
            <option value="">Semua orang</option>
            {data.users.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </Select>
        </Field>
        <Field label="Tujuan atau asal">
          <Select value={tempat} onChange={(event) => setTempat(event.target.value)}>
            <option value="">Semua tempat</option>
            {data.places.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
        </Field>
      </div>
    </Drawer>
  );
}

const reasons = ["Salah ketik", "Jumlah di rak berbeda", "Salah pilih obat", "Alasan lain"];

function TransactionDrawer({
  transaction: t,
  onClose,
}: {
  transaction: Transaction;
  onClose: () => void;
}) {
  const correct = useAction("correctTransaction");
  const [text, setText] = useState("");
  const [reason, setReason] = useState(reasons[0]!);
  const [tried, setTried] = useState(false);
  const quantity = parseQuantity(text);
  const locked = Boolean(t.correctionOf) || t.corrected;
  const before = t.stockAfter + (t.type === "masuk" ? -t.quantity : t.quantity);
  const serverField = correct.error instanceof ApiError ? correct.error.fields.quantity : undefined;
  const invalid = Number.isNaN(quantity)
    ? "Isi angka 0 atau lebih."
    : quantity === t.quantity
      ? "Jumlahnya sama dengan catatan lama."
      : undefined;

  const submit = () => {
    setTried(true);
    if (invalid) return;
    correct.mutate(
      { id: t.id, quantity, reason },
      {
        onSuccess: () => {
          onClose();
          notifyDone("Koreksi tersimpan");
        },
      },
    );
  };

  return (
    <Drawer
      open
      onOpenChange={(open) => !open && onClose()}
      title={t.medicineName}
      description={`Stok ${t.type} ${formatDateTime(t.at)}`}
      footer={
        <>
          <Button onClick={onClose}>Tutup</Button>
          {locked ? null : (
            <Button variant="primary" busy={correct.isPending} onClick={submit}>
              Simpan koreksi
            </Button>
          )}
        </>
      }
    >
      <dl>
        <DataRow label="Jumlah">{signedQuantity(t)}</DataRow>
        <DataRow label="Stok sebelumnya">
          {formatNumber(before)} {t.unit}
        </DataRow>
        <DataRow label="Stok setelahnya">
          {formatNumber(t.stockAfter)} {t.unit}
        </DataRow>
        <DataRow label={t.type === "masuk" ? "Asal" : "Tujuan"}>{t.place}</DataRow>
        {t.note ? <DataRow label="Catatan">{t.note}</DataRow> : null}
        <DataRow label="Dicatat oleh">{t.userName}</DataRow>
      </dl>
      <div className="mt-4 border-t border-line pt-5">
        {locked ? (
          <p className="type-small text-muted">
            {t.correctionOf
              ? "Ini catatan koreksi, jadi tidak bisa dikoreksi lagi."
              : "Catatan ini sudah dikoreksi. Koreksinya ada di riwayat sebagai catatan tersendiri."}
          </p>
        ) : (
          <form
            noValidate
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <div>
              <h3 className="type-h3">Koreksi catatan</h3>
              <p className="type-label text-muted">Catatan lama tetap tersimpan.</p>
            </div>
            <Field
              label={`Jumlah yang benar (${t.unit})`}
              error={tried ? (invalid ?? serverField) : undefined}
            >
              <NumberInput
                placeholder={String(t.quantity)}
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
            </Field>
            <Field label="Alasan">
              <Select value={reason} onChange={(event) => setReason(event.target.value)}>
                {reasons.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </Select>
            </Field>
            {correct.error && !serverField ? (
              <p role="alert" className="type-small text-fg-danger">
                {correct.error.message}
              </p>
            ) : null}
            <button type="submit" hidden />
          </form>
        )}
      </div>
    </Drawer>
  );
}
