import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { thisMonth } from "@/components/ui/period-picker";
import { FinanceReport } from "@/features/report/finance";
import type { ReportTab } from "@/features/report/frame";
import { PredictionReport } from "@/features/report/prediction";
import { SummaryReport } from "@/features/report/summary";

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .catch(undefined);

export const Route = createFileRoute("/_app/laporan")({
  validateSearch: z.object({
    tab: z.enum(["ringkasan", "prediksi", "keuangan"]).optional().catch(undefined),
    dari: day,
    sampai: day,
  }),
  head: () => ({ meta: [{ title: "Laporan, PIMIS" }] }),
  component: ReportsPage,
});

function ReportsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const period =
    search.dari && search.sampai && search.dari <= search.sampai
      ? { from: search.dari, to: search.sampai }
      : thisMonth();
  const props = {
    period,
    onPeriod: (next: { from: string; to: string }) =>
      void navigate({ search: { ...search, dari: next.from, sampai: next.to }, replace: true }),
    onTab: (tab: ReportTab) =>
      void navigate({ search: { ...search, tab: tab === "ringkasan" ? undefined : tab } }),
  };
  if (search.tab === "prediksi") return <PredictionReport {...props} />;
  if (search.tab === "keuangan") return <FinanceReport {...props} />;
  return <SummaryReport {...props} />;
}
