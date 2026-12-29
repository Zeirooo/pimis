import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  BellOff,
  CalendarClock,
  CircleAlert,
  CircleCheck,
  CircleX,
  ClipboardList,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { useAction } from "@/api/actions";
import { notificationsQuery } from "@/api/queries";
import type { Notification } from "@/api/types";
import { dayOf, daysBetween, formatShortDate, formatTime, today } from "@/domain/dates";
import { cn } from "@/lib/cn";
import { toneStyle, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TabButtons } from "@/components/ui/choice";
import { EmptyState, Skeleton } from "@/components/ui/layout";
import { Drawer } from "@/components/ui/overlay";

const looks: Record<Notification["kind"], [LucideIcon, Tone]> = {
  kritis: [CircleAlert, "danger"],
  draf: [ClipboardList, "brand"],
  kiriman: [Truck, "info"],
  batch: [CalendarClock, "warning"],
  disetujui: [CircleCheck, "success"],
  ditolak: [CircleX, "danger"],
};

function when(at: string) {
  const days = daysBetween(dayOf(at), today());
  return days === 0 ? formatTime(at) : days === 1 ? "Kemarin" : formatShortDate(at);
}

export function NotificationPanel({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const [tab, setTab] = useState("semua");
  const { data, error, refetch } = useQuery(notificationsQuery());
  const read = useAction("readNotifications");
  const unread = data?.filter((n) => !n.read) ?? [];
  const items = tab === "semua" ? data : unread;

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title="Notifikasi"
      description={unread.length ? `${unread.length} belum dibaca` : "Semua sudah dibaca"}
      footer={
        unread.length ? (
          <Button busy={read.isPending} onClick={() => read.mutate(undefined)}>
            Tandai semua dibaca
          </Button>
        ) : null
      }
    >
      <TabButtons
        label="Saring notifikasi"
        value={tab}
        onChange={setTab}
        items={[
          { value: "semua", label: "Semua" },
          { value: "baru", label: `Belum dibaca${unread.length ? ` ${unread.length}` : ""}` },
        ]}
      />
      {error ? (
        <EmptyState
          icon={<CircleAlert />}
          title="Notifikasi belum bisa dimuat"
          action={<Button onClick={() => refetch()}>Coba lagi</Button>}
        >
          {error.message}
        </EmptyState>
      ) : !items ? (
        <div className="grid gap-4 pt-5" role="status" aria-label="Memuat notifikasi">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<BellOff />}
          title={tab === "semua" ? "Belum ada notifikasi" : "Tidak ada yang belum dibaca"}
        >
          Pemberitahuan baru muncul di sini.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line pt-2">
          {items.map((n) => {
            const [Icon, tone] = looks[n.kind];
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (!n.read) read.mutate([n.id]);
                    onOpenChange(false);
                    void navigate({ to: n.to });
                  }}
                  className="flex w-full items-start gap-3 rounded-sm py-3.5 text-left hover:bg-subtle"
                >
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-md [&_svg]:size-[18px]",
                      toneStyle[tone],
                    )}
                  >
                    <Icon />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("type-small block", !n.read && "font-semibold")}>
                      {n.title}
                    </span>
                    <span className="type-label block text-muted">{n.detail}</span>
                  </span>
                  <span className="type-label flex shrink-0 flex-col items-end gap-2 text-muted">
                    {when(n.at)}
                    {n.read ? null : (
                      <span className="size-2 rounded-full bg-brand">
                        <span className="sr-only">Belum dibaca</span>
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Drawer>
  );
}
