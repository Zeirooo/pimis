import type { Transaction } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { formatNumber } from "@/domain/format";

export const TransactionBadge = ({ type }: Pick<Transaction, "type">) => (
  <Badge tone={type === "masuk" ? "success" : "info"}>
    {type === "masuk" ? "Masuk" : "Keluar"}
  </Badge>
);

export const signedQuantity = (t: Pick<Transaction, "type" | "quantity" | "unit">) =>
  `${t.type === "masuk" ? "+" : "-"}${formatNumber(t.quantity)} ${t.unit}`;
