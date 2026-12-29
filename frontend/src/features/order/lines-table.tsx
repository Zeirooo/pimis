import { Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "@/components/ui/button";
import { NumberInput } from "@/components/ui/field";
import { Card } from "@/components/ui/layout";
import { List, Table, Td, Th, THead, Tr } from "@/components/ui/table";
import { formatDate } from "@/domain/dates";
import { formatNumber, formatRupiah } from "@/domain/format";
import { cn } from "@/lib/cn";
import { coversUntil, subtotalText, TOO_LONG_DAYS, totalOf, type LineView } from "./lines";

function Covers({ days }: { days: number | null }) {
  if (days === null) return <span className="text-muted">Belum bisa dihitung</span>;
  return (
    <span className={cn(days > TOO_LONG_DAYS && "text-fg-warning")}>
      <span className="block font-semibold whitespace-nowrap">{formatDate(coversUntil(days))}</span>
      <span className={cn("type-label block", days <= TOO_LONG_DAYS && "text-muted")}>
        {formatNumber(days)} hari
      </span>
    </span>
  );
}

const Total = ({ lines }: { lines: LineView[] }) => (
  <div className="flex items-center justify-between gap-4 border-t border-line px-5 py-3.5 max-md:px-4">
    <span className="type-small text-muted">Perkiraan total</span>
    <span className="type-h3 tabular">{formatRupiah(totalOf(lines))}</span>
  </div>
);

/** Baris PO beserta alasannya: stok sekarang, perkiraan pemakaian, dan cukup sampai kapan. */
export function LinesTable({
  lines,
  edit,
  showErrors,
  empty,
}: {
  lines: LineView[];
  /** Kalau diisi, jumlahnya bisa diubah. */
  edit?: {
    text: (medicineId: string) => string;
    onChange: (medicineId: string, text: string) => void;
    onRemove: (medicineId: string) => void;
  };
  showErrors?: boolean;
  empty?: ReactNode;
}) {
  if (lines.length === 0) {
    return <Card className="type-small px-5 py-10 text-center text-muted">{empty}</Card>;
  }
  const input = (line: LineView) => (
    <NumberInput
      aria-label={`Jumlah pesan ${line.name}, ${line.unit}`}
      aria-invalid={showErrors && !(line.quantity > 0) ? true : undefined}
      value={edit!.text(line.medicineId)}
      onChange={(event) => edit!.onChange(line.medicineId, event.target.value)}
      className="w-24 text-right"
    />
  );
  const remove = (line: LineView) => (
    <IconButton label={`Hapus ${line.name}`} onClick={() => edit!.onRemove(line.medicineId)}>
      <Trash2 />
    </IconButton>
  );

  return (
    <Card className="overflow-hidden">
      <Table label="Obat di PO ini">
        <THead>
          <Th>Obat</Th>
          <Th end>Stok</Th>
          <Th end>Sedang dikirim</Th>
          <Th end>Perkiraan 30 hari</Th>
          <Th end>Jumlah pesan</Th>
          <Th>Cukup sampai</Th>
          <Th end>Subtotal</Th>
          {edit ? (
            <th scope="col" className="w-px pr-5">
              <span className="sr-only">Hapus</span>
            </th>
          ) : null}
        </THead>
        <tbody>
          {lines.map((line) => (
            <Tr key={line.medicineId}>
              <Td>
                <span className="block font-semibold">{line.name}</span>
                <span className="type-sku block text-muted">{line.sku}</span>
              </Td>
              <Td end>{formatNumber(line.stock)}</Td>
              <Td end>{formatNumber(line.incoming)}</Td>
              <Td end>{formatNumber(line.forecast30)}</Td>
              <Td end strong>
                {edit ? (
                  <span className="flex justify-end">{input(line)}</span>
                ) : (
                  formatNumber(line.quantity)
                )}
              </Td>
              <Td>
                <Covers days={line.coversDays} />
              </Td>
              <Td end strong>
                {subtotalText(line)}
              </Td>
              {edit ? <Td>{remove(line)}</Td> : null}
            </Tr>
          ))}
        </tbody>
      </Table>
      <List>
        {lines.map((line) => (
          <li key={line.medicineId} className="px-4 py-3.5">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="type-small font-semibold">{line.name}</p>
                <p className="type-label text-muted">
                  Stok {formatNumber(line.stock)}
                  {line.incoming ? `, dikirim ${formatNumber(line.incoming)}` : ""}, perkiraan{" "}
                  {formatNumber(line.forecast30)}
                </p>
                {line.coversDays === null ? null : (
                  <p
                    className={cn(
                      "type-label",
                      line.coversDays > TOO_LONG_DAYS && "text-fg-warning",
                    )}
                  >
                    Cukup {formatNumber(line.coversDays)} hari, sampai{" "}
                    {formatDate(coversUntil(line.coversDays))}
                  </p>
                )}
              </div>
              {edit ? (
                remove(line)
              ) : (
                <div className="tabular text-right">
                  <p className="type-small font-semibold">{formatNumber(line.quantity)}</p>
                  <p className="type-label text-muted">{subtotalText(line)}</p>
                </div>
              )}
            </div>
            {edit ? (
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className="flex items-center gap-2">
                  {input(line)}
                  <span className="type-label text-muted">{line.unit}</span>
                </span>
                <span className="type-small tabular font-semibold">{subtotalText(line)}</span>
              </div>
            ) : null}
          </li>
        ))}
      </List>
      <Total lines={lines} />
    </Card>
  );
}
