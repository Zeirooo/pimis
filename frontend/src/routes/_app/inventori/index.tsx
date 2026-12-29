import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ListFilter, PackagePlus, Plus, SearchX, Upload } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { medicinesQuery, searchQuery, suppliersQuery } from "@/api/queries";
import type { Medicine } from "@/api/types";
import { StockCell } from "@/components/charts/meters";
import { useUser } from "@/components/shell/use-user";
import { Badge, StockBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { CheckField, Chips, RadioGroup, RadioLine } from "@/components/ui/choice";
import { Field, SearchInput, Select } from "@/components/ui/field";
import { Card, EmptyState, LoadError, PageHead, PageSkeleton } from "@/components/ui/layout";
import { Drawer } from "@/components/ui/overlay";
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
import { draftOf, incomingOf, orderText } from "@/features/medicine/on-order";
import { formatNumber, lowerFirst } from "@/domain/format";
import { canOpen } from "@/domain/roles";
import { runOutLabel, type StockStatus } from "@/domain/stock";

const orders = {
  draf: "Ada di draf PO",
  dikirim: "Disetujui atau dikirim",
  belum: "Belum dipesan",
};
const sorts = {
  habis: "Perkiraan habis, tercepat di atas",
  "habis-lama": "Perkiraan habis, terlama di atas",
  nama: "Nama obat, A sampai Z",
};
type Sort = keyof typeof sorts;

const search = z.object({
  q: z.string().optional().catch(undefined),
  status: z.enum(["kritis", "menipis", "aman"]).optional().catch(undefined),
  kategori: z.array(z.string()).optional().catch(undefined),
  supplier: z.string().optional().catch(undefined),
  pesanan: z.enum(["draf", "dikirim", "belum"]).optional().catch(undefined),
  urut: z.enum(["habis", "habis-lama", "nama"]).optional().catch(undefined),
  halaman: z.number().int().positive().optional().catch(undefined),
});
type Search = z.infer<typeof search>;

export const Route = createFileRoute("/_app/inventori/")({
  validateSearch: search,
  head: () => ({ meta: [{ title: "Inventori, PIMIS" }] }),
  component: InventoryPage,
});

const PAGE = 20;
const days = (m: Medicine) => m.daysLeft ?? Number.MAX_SAFE_INTEGER;
const compare: Record<Sort, (a: Medicine, b: Medicine) => number> = {
  habis: (a, b) => days(a) - days(b) || a.name.localeCompare(b.name),
  "habis-lama": (a, b) => days(b) - days(a) || a.name.localeCompare(b.name),
  nama: (a, b) => a.name.localeCompare(b.name),
};

const matches = (m: Medicine, s: Search) => {
  const q = s.q?.trim().toLowerCase();
  return (
    (!q || `${m.name} ${m.sku}`.toLowerCase().includes(q)) &&
    (!s.kategori?.length || s.kategori.includes(m.category)) &&
    (!s.supplier || m.supplierId === s.supplier) &&
    (!s.pesanan ||
      (s.pesanan === "draf"
        ? Boolean(draftOf(m))
        : s.pesanan === "dikirim"
          ? incomingOf(m).length > 0
          : m.onOrder.length === 0))
  );
};

function InventoryPage() {
  const params = Route.useSearch();
  const navigate = Route.useNavigate();
  const user = useUser();
  const { data, error, refetch } = useQuery(medicinesQuery());
  const [filtering, setFiltering] = useState(false);
  const change = (next: Partial<Search>, replace = true) =>
    navigate({ search: (old) => ({ ...old, halaman: undefined, ...next }), replace });

  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton rows={8} />;

  const editable = canOpen(user.role, "ubah-obat");
  if (data.length === 0) {
    return (
      <>
        <PageHead title="Inventori" subtitle="Belum ada obat terdaftar." />
        <Card>
          <EmptyState
            icon={<PackagePlus />}
            title="Mulai dengan daftar obat"
            action={
              editable ? (
                <>
                  <ButtonLink
                    to="/inventori/unggah"
                    variant="primary"
                    icon={<Upload aria-hidden />}
                  >
                    Unggah CSV
                  </ButtonLink>
                  <ButtonLink to="/inventori/tambah">Tambah satu obat</ButtonLink>
                </>
              ) : null
            }
          >
            {editable
              ? "Unggah file CSV kalau obatnya banyak, atau isi satu per satu."
              : "Manajer farmasi yang mengisi daftar obat."}
          </EmptyState>
        </Card>
      </>
    );
  }

  const found = data.filter((m) => matches(m, params));
  const count = (status: StockStatus) => found.filter((m) => m.status === status).length;
  const attention = data.filter((m) => m.status !== "aman").length;
  const sort = params.urut ?? "habis";
  const list = found
    .filter((m) => !params.status || m.status === params.status)
    .sort(compare[sort]);
  const { page, items } = paginate(list, params.halaman ?? 1, PAGE);
  const extra =
    (params.kategori?.length ?? 0) +
    Number(Boolean(params.supplier)) +
    Number(Boolean(params.pesanan));
  const showsOrders = canOpen(user.role, "purchase-order");

  return (
    <>
      <PageHead
        title="Inventori"
        subtitle={`${formatNumber(data.length)} jenis obat. ${attention ? `${attention} perlu perhatian.` : "Semua stok aman."}`}
        actions={
          editable ? (
            <>
              <ButtonLink to="/inventori/unggah" icon={<Upload aria-hidden />}>
                Unggah CSV
              </ButtonLink>
              <ButtonLink to="/inventori/tambah" variant="primary" icon={<Plus aria-hidden />}>
                Tambah obat
              </ButtonLink>
            </>
          ) : null
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          label="Saring daftar ini"
          value={params.q ?? ""}
          onChange={(q) => change({ q: q || undefined })}
        />
        <Chips
          label="Saring status"
          value={params.status ?? "semua"}
          onChange={(value) => change({ status: value === "semua" ? undefined : value })}
          className="max-md:w-[calc(100%+32px)]"
          options={[
            { value: "semua", label: `Semua ${found.length}` },
            { value: "kritis", label: `Kritis ${count("kritis")}` },
            { value: "menipis", label: `Menipis ${count("menipis")}` },
            { value: "aman", label: `Aman ${count("aman")}` },
          ]}
        />
        <Button
          icon={<ListFilter />}
          onClick={() => setFiltering(true)}
          className="max-md:w-full md:ml-auto"
        >
          Filter lain
          {extra ? <Badge tone="brand">{extra}</Badge> : null}
        </Button>
      </div>

      {list.length === 0 ? (
        <NoMatch
          params={params}
          editable={editable}
          onClear={() => navigate({ search: {}, replace: true })}
        />
      ) : (
        <Card className="overflow-hidden">
          <Table label="Daftar obat">
            <THead>
              <Th sort={sort === "nama" ? "asc" : null} onSort={() => change({ urut: "nama" })}>
                Obat
              </Th>
              <Th>Kategori</Th>
              <Th>Stok</Th>
              <Th
                sort={sort === "habis" ? "asc" : sort === "habis-lama" ? "desc" : null}
                onSort={() => change({ urut: sort === "habis" ? "habis-lama" : undefined })}
              >
                Perkiraan habis
              </Th>
              {showsOrders ? <Th className="max-lg:hidden">Pesanan</Th> : null}
              <Th>Status</Th>
              <ThAction />
            </THead>
            <tbody>
              {items.map((m) => (
                <Tr key={m.id}>
                  <Td>
                    <RowLink to="/inventori/$id" params={{ id: m.id }} title={m.name} sku={m.sku} />
                  </Td>
                  <Td className="text-muted">{m.category}</Td>
                  <Td>
                    <StockCell {...m} />
                  </Td>
                  <Td>{runOutLabel(m.daysLeft)}</Td>
                  {showsOrders ? (
                    <Td className="text-muted max-lg:hidden">{orderText(m)}</Td>
                  ) : null}
                  <Td>
                    <StockBadge status={m.status} />
                  </Td>
                  <Td>
                    <Chevron />
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <List>
            {items.map((m) => (
              <ListRow
                key={m.id}
                title={<RowLink to="/inventori/$id" params={{ id: m.id }} title={m.name} />}
                detail={`${formatNumber(m.stock)} ${m.unit}, batas ${formatNumber(m.safetyStock)}${m.daysLeft === null ? "" : `, habis ${lowerFirst(runOutLabel(m.daysLeft))}`}`}
                end={<StockBadge status={m.status} />}
              />
            ))}
          </List>
          <Pager
            page={page}
            pageSize={PAGE}
            total={list.length}
            noun="obat"
            onPage={(halaman) => change({ halaman }, false)}
          />
        </Card>
      )}

      <ul className="type-label mt-4 flex flex-wrap gap-x-6 gap-y-2 text-muted max-md:grid">
        <li className="flex items-center gap-2">
          <StockBadge status="kritis" /> di bawah batas aman
        </li>
        <li className="flex items-center gap-2">
          <StockBadge status="menipis" /> sampai 20% di atas batas aman
        </li>
        <li className="flex items-center gap-2">
          <StockBadge status="aman" /> lebih dari itu
        </li>
      </ul>

      {filtering ? (
        <FilterDrawer
          params={params}
          medicines={data}
          showsOrders={showsOrders}
          onClose={() => setFiltering(false)}
          onApply={(next) => {
            void change(next);
            setFiltering(false);
          }}
        />
      ) : null}
    </>
  );
}

function NoMatch({
  params,
  editable,
  onClear,
}: {
  params: Search;
  editable: boolean;
  onClear: () => void;
}) {
  const q = params.q?.trim() ?? "";
  const { data } = useQuery({ ...searchQuery(q), enabled: q.length >= 2 });
  return (
    <Card>
      <EmptyState
        icon={<SearchX />}
        title={q ? `Tidak ada obat "${q}"` : "Tidak ada obat yang cocok"}
        action={
          <>
            <Button onClick={onClear}>{q ? "Hapus pencarian" : "Hapus filter"}</Button>
            {q && editable ? (
              <ButtonLink to="/inventori/tambah" search={{ nama: q }} variant="quiet">
                Tambah &quot;{q}&quot; sebagai obat baru
              </ButtonLink>
            ) : null}
          </>
        }
      >
        {data?.hint
          ? `Mungkin maksudmu ${data.hint}.`
          : q
            ? "Periksa ejaan, atau coba kode SKU."
            : "Longgarkan filternya untuk melihat lebih banyak obat."}
      </EmptyState>
    </Card>
  );
}

function FilterDrawer({
  params,
  medicines,
  showsOrders,
  onClose,
  onApply,
}: {
  params: Search;
  medicines: Medicine[];
  showsOrders: boolean;
  onClose: () => void;
  onApply: (next: Partial<Search>) => void;
}) {
  const { data: suppliers = [] } = useQuery(suppliersQuery());
  const [kategori, setKategori] = useState(params.kategori ?? []);
  const [supplier, setSupplier] = useState(params.supplier ?? "");
  const [pesanan, setPesanan] = useState<string>(params.pesanan ?? "");
  const [urut, setUrut] = useState<Sort>(params.urut ?? "habis");
  const categories = [...new Set(medicines.map((m) => m.category))].sort();

  return (
    <Drawer
      open
      onOpenChange={(open) => !open && onClose()}
      title="Filter lain"
      description="Saring dan urutkan daftar obat."
      footer={
        <>
          <Button
            onClick={() =>
              onApply({
                kategori: undefined,
                supplier: undefined,
                pesanan: undefined,
                urut: undefined,
              })
            }
          >
            Hapus filter
          </Button>
          <Button
            variant="primary"
            onClick={() =>
              onApply({
                kategori: kategori.length ? kategori : undefined,
                supplier: supplier || undefined,
                pesanan: (pesanan || undefined) as Search["pesanan"],
                urut: urut === "habis" ? undefined : urut,
              })
            }
          >
            Terapkan
          </Button>
        </>
      }
    >
      <div className="grid gap-5">
        <fieldset>
          <legend className="type-label mb-1.5 font-semibold">Kategori</legend>
          <div className="grid grid-cols-2 gap-x-4">
            {categories.map((c) => (
              <CheckField
                key={c}
                label={c}
                checked={kategori.includes(c)}
                className="min-h-10 max-md:min-h-11"
                onChange={(on) =>
                  setKategori(on ? [...kategori, c] : kategori.filter((k) => k !== c))
                }
              />
            ))}
          </div>
        </fieldset>
        <Field label="Supplier">
          <Select value={supplier} onChange={(event) => setSupplier(event.target.value)}>
            <option value="">Semua supplier</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        {showsOrders ? (
          <Field label="Status pesanan">
            <Select value={pesanan} onChange={(event) => setPesanan(event.target.value)}>
              <option value="">Semua status</option>
              {Object.entries(orders).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
        <div>
          <p id="urutkan" className="type-label mb-1 font-semibold">
            Urutkan
          </p>
          <RadioGroup
            aria-labelledby="urutkan"
            value={urut}
            onValueChange={(v) => setUrut(v as Sort)}
          >
            {Object.entries(sorts).map(([value, label]) => (
              <RadioLine key={value} value={value} label={label} />
            ))}
          </RadioGroup>
        </div>
      </div>
    </Drawer>
  );
}
