import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ApiError } from "@/api/client";
import { supplierQuery } from "@/api/queries";
import { NotFound } from "@/components/shell/states";
import { LoadError, PageSkeleton } from "@/components/ui/layout";
import { SupplierFormPage } from "@/features/supplier/supplier-form";

export const Route = createFileRoute("/_app/supplier/$id/ubah")({
  staticData: { detail: true },
  head: () => ({ meta: [{ title: "Ubah supplier, PIMIS" }] }),
  component: EditSupplierPage,
});

function EditSupplierPage() {
  const { id } = Route.useParams();
  const { data, error, refetch } = useQuery(supplierQuery(id));
  if (error instanceof ApiError && error.status === 404) return <NotFound />;
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton rows={4} />;
  return <SupplierFormPage key={id} supplier={data.supplier} />;
}
