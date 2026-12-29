import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, SearchX, Truck } from "lucide-react";
import { z } from "zod";
import { suppliersQuery } from "@/api/queries";
import { ActiveBadge, Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Chips } from "@/components/ui/choice";
import { SearchInput } from "@/components/ui/field";
import { Card, EmptyState, LoadError, PageHead, PageSkeleton } from "@/components/ui/layout";
import {
  Chevron,
  List,
  ListRow,
  RowLink,
  Table,
  Td,
  Th,
  ThAction,
  THead,
  Tr,
} from "@/components/ui/table";

export const Route = createFileRoute("/_app/supplier/")({
  validateSearch: z.object({
    q: z.string().optional().catch(undefined),
    tampil: z.enum(["aktif", "nonaktif"]).optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: "Supplier, PIMIS" }] }),
  component: SuppliersPage,
});

function SuppliersPage() {
  const params = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data, error, refetch } = useQuery(suppliersQuery());
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton rows={8} />;

  const active = data.filter((s) => s.active).length;
  const text = params.q?.trim().toLowerCase() ?? "";
  const list = data
    .filter(
      (s) =>
        (!params.tampil || s.active === (params.tampil === "aktif")) &&
        `${s.name} ${s.contact ?? ""}`.toLowerCase().includes(text),
    )
    .sort((a, b) => Number(b.active) - Number(a.active) || b.medicineCount - a.medicineCount);
  const add = (
    <ButtonLink to="/supplier/tambah" variant="primary" icon={<Plus aria-hidden />}>
      Tambah supplier
    </ButtonLink>
  );

  return (
    <>
      <PageHead
        title="Supplier"
        subtitle={
          data.length
            ? `${data.length} supplier, ${active} aktif. Waktu kirim dihitung sejak PO terkirim.`
            : "Belum ada supplier."
        }
        actions={data.length ? add : null}
      />
      {data.length === 0 ? (
        <Card>
          <EmptyState icon={<Truck />} title="Tambah supplier pertama" action={add}>
            Supplier dipakai saat membuat PO dan menghitung perkiraan tiba.
          </EmptyState>
        </Card>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <SearchInput
              label="Cari nama atau kontak"
              value={params.q ?? ""}
              onChange={(q) =>
                navigate({ search: { ...params, q: q || undefined }, replace: true })
              }
            />
            <Chips
              label="Saring supplier"
              value={params.tampil ?? "semua"}
              onChange={(value) =>
                navigate({
                  search: { ...params, tampil: value === "semua" ? undefined : value },
                  replace: true,
                })
              }
              options={[
                { value: "semua", label: "Semua" },
                { value: "aktif", label: `Aktif ${active}` },
                { value: "nonaktif", label: `Nonaktif ${data.length - active}` },
              ]}
            />
          </div>
          <Card className="overflow-hidden">
            {list.length === 0 ? (
              <EmptyState
                icon={<SearchX />}
                title="Supplier tidak ditemukan"
                action={
                  <Button onClick={() => navigate({ search: {}, replace: true })}>
                    Hapus pencarian
                  </Button>
                }
              >
                Periksa ejaannya, atau tambah supplier baru.
              </EmptyState>
            ) : (
              <>
                <Table label="Daftar supplier">
                  <THead>
                    <Th>Supplier</Th>
                    <Th>Kontak</Th>
                    <Th>Telepon</Th>
                    <Th end>Obat dipasok</Th>
                    <Th end>Waktu kirim</Th>
                    <Th>Status</Th>
                    <ThAction />
                  </THead>
                  <tbody>
                    {list.map((s) => (
                      <Tr key={s.id}>
                        <Td className="h-[52px]">
                          <RowLink to="/supplier/$id" params={{ id: s.id }} title={s.name} />
                        </Td>
                        <Td className="h-[52px]">
                          {s.contact ?? <Badge tone="warning">Kontak kosong</Badge>}
                        </Td>
                        <Td className="h-[52px] text-muted">{s.phone ?? "-"}</Td>
                        <Td end className="h-[52px]">
                          {s.medicineCount}
                        </Td>
                        <Td end className="h-[52px]">
                          {s.leadDays} hari
                        </Td>
                        <Td className="h-[52px]">
                          <ActiveBadge active={s.active} />
                        </Td>
                        <Td className="h-[52px]">
                          <Chevron />
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
                <List>
                  {list.map((s) => (
                    <ListRow
                      key={s.id}
                      title={<RowLink to="/supplier/$id" params={{ id: s.id }} title={s.name} />}
                      detail={`${s.contact ?? "Kontak kosong"}, ${s.medicineCount} obat, kirim ${s.leadDays} hari`}
                      end={<ActiveBadge active={s.active} />}
                    />
                  ))}
                </List>
              </>
            )}
          </Card>
        </>
      )}
    </>
  );
}
