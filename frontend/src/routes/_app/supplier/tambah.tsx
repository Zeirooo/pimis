import { createFileRoute } from "@tanstack/react-router";
import { SupplierFormPage } from "@/features/supplier/supplier-form";

export const Route = createFileRoute("/_app/supplier/tambah")({
  staticData: { detail: true },
  head: () => ({ meta: [{ title: "Tambah supplier, PIMIS" }] }),
  component: () => <SupplierFormPage />,
});
