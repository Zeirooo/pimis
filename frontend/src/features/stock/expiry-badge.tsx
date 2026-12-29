import { Badge } from "@/components/ui/badge";
import { daysBetween, today } from "@/domain/dates";
import { expiryGroup } from "@/domain/stock";

const expiryTone = {
  kedaluwarsa: "danger",
  "30": "danger",
  "90": "warning",
  aman: "success",
} as const;

export function ExpiryBadge({ expiresOn }: { expiresOn: string }) {
  const group = expiryGroup(expiresOn, today());
  return (
    <Badge tone={expiryTone[group]}>
      {group === "kedaluwarsa" ? "Kedaluwarsa" : `${daysBetween(today(), expiresOn)} hari`}
    </Badge>
  );
}
