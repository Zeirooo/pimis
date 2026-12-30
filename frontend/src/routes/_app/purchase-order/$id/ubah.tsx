import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useAction } from "@/api/actions";
import { ApiError } from "@/api/client";
import { medicinesQuery, orderQuery } from "@/api/queries";
import type { Medicine, PurchaseOrder } from "@/api/types";
import { NotFound } from "@/components/shell/states";
import { useUser } from "@/components/shell/use-user";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  Banner,
  FormActions,
  LoadError,
  PageHead,
  PageSkeleton,
  Stack,
} from "@/components/ui/layout";
import { useLeaveGuard } from "@/components/ui/leave-guard";
import { notifyDone } from "@/components/ui/toast";
import { AddLine } from "@/features/order/add-line";
import { linesValid, toItems, viewLines, type DraftLine } from "@/features/order/lines";
import { LinesTable } from "@/features/order/lines-table";
import { canDo } from "@/domain/purchase-order";

export const Route = createFileRoute("/_app/purchase-order/$id/ubah")({
  staticData: { detail: true },
  head: () => ({ meta: [{ title: "Ubah PO, PIMIS" }] }),
  component: EditOrderPage,
});

function EditOrderPage() {
  const { id } = Route.useParams();
  const user = useUser();
  const order = useQuery(orderQuery(id));
  const medicines = useQuery(medicinesQuery(true));
  const error = order.error ?? medicines.error;
  if (error instanceof ApiError && error.status === 404) return <NotFound />;
  if (error) {
    return (
      <LoadError
        error={error}
        onRetry={() => {
          void order.refetch();
          void medicines.refetch();
        }}
      />
    );
  }
  if (!order.data || !medicines.data) return <PageSkeleton rows={4} />;
  if (!canDo(user.role, order.data.status, "ubah")) {
    return (
      <>
        <PageHead
          title={`Ubah ${order.data.number}`}
          back={{ to: "/purchase-order/$id", params: { id } }}
          barTitle="Ubah PO"
        />
        <Banner tone="warning" title="PO ini tidak bisa diubah lagi">
          Hanya draf yang bisa diubah.
        </Banner>
      </>
    );
  }
  return <EditForm order={order.data} medicines={medicines.data} />;
}

function EditForm({ order, medicines }: { order: PurchaseOrder; medicines: Medicine[] }) {
  const navigate = useNavigate();
  const save = useAction("updateOrder");
  const [initial] = useState<DraftLine[]>(() =>
    order.items.map((i) => ({ medicineId: i.medicineId, text: String(i.quantity) })),
  );
  const [lines, setLines] = useState(initial);
  const [adding, setAdding] = useState(false);
  const [tried, setTried] = useState(false);
  const guard = useLeaveGuard(JSON.stringify(lines) !== JSON.stringify(initial));
  const supplied = medicines.filter((m) => m.active && m.supplierId === order.supplierId);

  const submit = () => {
    setTried(true);
    if (!linesValid(lines)) return;
    save.mutate(
      { id: order.id, items: toItems(lines) },
      {
        onSuccess: () => {
          guard.allow();
          void navigate({ to: "/purchase-order/$id", params: { id: order.id } });
          notifyDone("Perubahan disimpan");
        },
      },
    );
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <PageHead
        title={`Ubah ${order.number}`}
        subtitle={`${order.supplierName}. Perubahan jumlah tercatat atas namamu.`}
        back={{ to: "/purchase-order/$id", params: { id: order.id } }}
        barTitle="Ubah PO"
        actions={
          <Button
            icon={<Plus />}
            disabled={supplied.every((m) => lines.some((l) => l.medicineId === m.id))}
            onClick={() => setAdding(true)}
          >
            Tambah obat
          </Button>
        }
      />
      <Stack>
        {save.error ? (
          <div role="alert">
            <Banner tone="danger" title="Perubahan belum tersimpan">
              {save.error.message}
            </Banner>
          </div>
        ) : null}
        <LinesTable
          lines={viewLines(lines, medicines)}
          showErrors={tried}
          empty="Belum ada obat. Tambah paling sedikit satu."
          edit={{
            text: (id) => lines.find((l) => l.medicineId === id)?.text ?? "",
            onChange: (id, text) =>
              setLines(lines.map((l) => (l.medicineId === id ? { ...l, text } : l))),
            onRemove: (id) => setLines(lines.filter((l) => l.medicineId !== id)),
          }}
        />
        <FormActions
          note={
            tried && !linesValid(lines) ? (
              <span role="alert" className="text-fg-danger">
                {lines.length
                  ? "Isi semua jumlah dengan angka lebih dari 0."
                  : "Tambah paling sedikit satu obat."}
              </span>
            ) : undefined
          }
        >
          <Button type="submit" variant="primary" busy={save.isPending}>
            Simpan perubahan
          </Button>
          <ButtonLink to="/purchase-order/$id" params={{ id: order.id }}>
            Batal
          </ButtonLink>
        </FormActions>
      </Stack>
      {adding ? (
        <AddLine
          medicines={supplied}
          supplierName={order.supplierName}
          exclude={lines.map((l) => l.medicineId)}
          onClose={() => setAdding(false)}
          onAdd={(medicineId, text) => {
            setLines([...lines, { medicineId, text }]);
            setAdding(false);
          }}
        />
      ) : null}
      {guard.dialog}
    </form>
  );
}
