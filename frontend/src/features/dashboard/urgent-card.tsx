import { Link } from "@tanstack/react-router";
import { useState } from "react";
import type { Dashboard, Medicine } from "@/api/types";
import { StockCell } from "@/components/charts/meters";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHead, textLink } from "@/components/ui/layout";
import { List, ListRow, RowLink, Table, Td, Th, ThAction, THead, Tr } from "@/components/ui/table";
import { draftOf, incomingOf, orderText } from "@/features/medicine/on-order";
import { RequestOrder } from "@/features/order/request-order";
import { formatNumber, lowerFirst } from "@/domain/format";
import type { Role } from "@/domain/roles";
import { runOutLabel } from "@/domain/stock";

export function UrgentCard({ data, role }: { data: Dashboard; role: Role }) {
  const [asking, setAsking] = useState<Medicine | null>(null);

  const action = (m: Medicine) => {
    const order = draftOf(m) ?? incomingOf(m)[0];
    if (order) {
      const label = !draftOf(m) ? "Lihat PO" : role === "manajer" ? "Tinjau draf" : "Lihat draf";
      return (
        <ButtonLink
          to="/purchase-order/$id"
          params={{ id: order.poId }}
          size="s"
          className="z-10"
          aria-label={`${label} ${m.name}`}
        >
          {label}
        </ButtonLink>
      );
    }
    if (role === "manajer") {
      return (
        <ButtonLink
          to="/purchase-order/buat"
          search={{ supplier: m.supplierId ?? undefined, obat: m.id }}
          size="s"
          variant="primary"
          className="z-10"
          aria-label={`Buat draf PO ${m.name}`}
        >
          Buat draf PO
        </ButtonLink>
      );
    }
    return (
      <Button
        size="s"
        variant="primary"
        className="z-10"
        aria-label={`Ajukan ${m.name}`}
        onClick={() => setAsking(m)}
      >
        Ajukan
      </Button>
    );
  };

  return (
    <Card className="overflow-hidden">
      <CardHead
        title="Stok paling mendesak"
        end={
          <>
            <Badge tone={data.counts.kritis ? "danger" : "success"}>
              {data.counts.kritis} kritis
            </Badge>
            <Link to="/inventori" className={textLink}>
              Lihat semua
            </Link>
          </>
        }
        className="pb-4"
      />
      {data.urgent.length === 0 ? (
        <p className="type-small border-t border-line px-5 py-8 text-muted max-md:px-4">
          Semua stok di atas batas aman.
        </p>
      ) : (
        <>
          <Table label="Stok paling mendesak">
            <THead>
              <Th>Obat</Th>
              <Th>Stok</Th>
              <Th>Perkiraan habis</Th>
              <Th>Pesanan</Th>
              <ThAction />
            </THead>
            <tbody>
              {data.urgent.map((m) => (
                <Tr key={m.id}>
                  <Td>
                    <RowLink to="/inventori/$id" params={{ id: m.id }} title={m.name} sku={m.sku} />
                  </Td>
                  <Td>
                    <StockCell {...m} />
                  </Td>
                  <Td>{runOutLabel(m.daysLeft)}</Td>
                  <Td className="text-muted">{orderText(m)}</Td>
                  <Td end>{action(m)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <List className="border-t border-line">
            {data.urgent.map((m) => (
              <ListRow
                key={m.id}
                title={<RowLink to="/inventori/$id" params={{ id: m.id }} title={m.name} />}
                detail={`Sisa ${formatNumber(m.stock)} ${m.unit}, habis ${lowerFirst(runOutLabel(m.daysLeft))}. ${orderText(m)}`}
                end={action(m)}
              />
            ))}
          </List>
        </>
      )}
      {asking ? <RequestOrder medicine={asking} onClose={() => setAsking(null)} /> : null}
    </Card>
  );
}
