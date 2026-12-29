import * as Dialog from "@radix-ui/react-dialog";
import { useQuery } from "@tanstack/react-query";
import { Link, useMatches, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  CircleHelp,
  House,
  LogOut,
  Menu as MenuIcon,
  Search,
  Settings,
  WifiOff,
  X,
} from "lucide-react";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { isMockApi } from "@/api/client";
import { notificationsQuery, ordersQuery } from "@/api/queries";
import { isDraft } from "@/domain/purchase-order";
import { canOpen, roleLabel } from "@/domain/roles";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/badge";
import { IconButton } from "@/components/ui/button";
import { Banner } from "@/components/ui/layout";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/overlay";
import { useLogout } from "@/features/auth/use-session";
import { Avatar } from "./avatar";
import { Logo } from "./logo";
import { navFor, type NavItem } from "./nav";
import { NotificationPanel } from "./notifications";
import { SearchDialog } from "./search-dialog";
import { useUser } from "./use-user";

const isActive = (item: NavItem, path: string) =>
  item.to === "/"
    ? path === "/"
    : path.startsWith(item.to) || (item.area === "catat-stok" && path.startsWith("/hitung-stok"));

function useDraftCount() {
  const user = useUser();
  const { data } = useQuery({ ...ordersQuery(), enabled: canOpen(user.role, "purchase-order") });
  return data?.filter((order) => isDraft(order.status)).length ?? 0;
}

const count =
  "type-label tabular flex h-6 min-w-6 items-center justify-center rounded-sm px-1.5 font-semibold";

function SideLink({ item, path, badge }: { item: NavItem; path: string; badge: number }) {
  const active = isActive(item, path);
  return (
    <Link
      to={item.to}
      aria-current={active ? "page" : undefined}
      className={cn(
        "type-small flex h-10 items-center gap-3 rounded-md px-3 transition-colors duration-100",
        active ? "bg-brand-soft font-semibold text-on-brand-soft" : "hover:bg-subtle",
      )}
    >
      <item.icon className="size-5 shrink-0" aria-hidden />
      <span className="flex-1 truncate">{item.label}</span>
      {badge > 0 ? (
        <span className={cn(count, "bg-subtle text-fg")}>
          {badge}
          <span className="sr-only"> draf menunggu</span>
        </span>
      ) : null}
    </Link>
  );
}

const SampleBadge = () =>
  isMockApi ? (
    <Link
      to="/pengaturan"
      search={{ tab: "tampilan" }}
      title="Yang tampil adalah data contoh, bukan catatan rumah sakit"
      className="rounded-sm"
    >
      <Badge tone="info">Data contoh</Badge>
    </Link>
  ) : null;

function useOnline() {
  return useSyncExternalStore(
    (notify) => {
      window.addEventListener("online", notify);
      window.addEventListener("offline", notify);
      return () => {
        window.removeEventListener("online", notify);
        window.removeEventListener("offline", notify);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const user = useUser();
  const navigate = useNavigate();
  const logout = useLogout();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const flags = useMatches({
    select: (matches) => ({
      fullscreen: matches.some((m) => m.staticData.fullscreen),
      detail: matches.some((m) => m.staticData.detail),
    }),
    structuralSharing: true,
  });
  const drafts = useDraftCount();
  const online = useOnline();
  const { data: notifications } = useQuery(notificationsQuery());
  const unread = notifications?.filter((n) => !n.read).length ?? 0;
  const [searching, setSearching] = useState(false);
  const [notifying, setNotifying] = useState(false);
  const [more, setMore] = useState(false);
  const items = navFor(user.role);

  // Pindah halaman membawa pembaca layar dan gulungan ke atas isi yang baru.
  useEffect(() => {
    setMore(false);
  }, [path]);

  const offline = online ? null : (
    <Banner tone="warning" icon={<WifiOff />} title="Kamu sedang offline" className="mb-5">
      Yang tampil adalah data terakhir. Perubahan bisa disimpan lagi setelah tersambung.
    </Banner>
  );

  if (flags.fullscreen) {
    return (
      <div className="flex min-h-dvh flex-col bg-app">
        {offline ? <div className="px-4 pt-4">{offline}</div> : null}
        {children}
      </div>
    );
  }

  const bell = (
    <IconButton
      label={unread ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"}
      onClick={() => setNotifying(true)}
    >
      <Bell />
      {unread > 0 ? (
        <span
          aria-hidden
          className="absolute top-0.5 right-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[11px] leading-none font-bold text-on-brand"
        >
          {unread}
        </span>
      ) : null}
    </IconButton>
  );

  const accountMenu = (
    <MenuContent>
      <div className="px-3 py-2">
        <p className="type-small font-semibold">{user.name}</p>
        <p className="type-label text-muted">{user.email}</p>
      </div>
      <MenuSeparator />
      <MenuItem onSelect={() => navigate({ to: "/pengaturan" })}>
        <Settings aria-hidden />
        Pengaturan
      </MenuItem>
      <MenuItem onSelect={() => navigate({ to: "/bantuan" })}>
        <CircleHelp aria-hidden />
        Bantuan
      </MenuItem>
      <MenuSeparator />
      <MenuItem onSelect={() => logout()}>
        <LogOut aria-hidden />
        Keluar
      </MenuItem>
    </MenuContent>
  );

  const bottom = items.slice(0, 4);
  const phoneOrder: NavItem[] =
    items.length <= 4
      ? items
      : (["dashboard", "inventori", "catat-stok", "purchase-order"] as const)
          .map((area) => items.find((i) => i.area === area))
          .filter((i) => i !== undefined);
  const phoneItems = phoneOrder.length ? phoneOrder : bottom;
  const rest = items.filter((item) => !phoneItems.includes(item));

  return (
    <div
      className={cn(
        "min-h-dvh md:pl-62",
        // Tinggi menu bawah di HP, dipakai FormActions supaya tombolnya tidak tertutup.
        !flags.detail && "[--bottom-nav:calc(73px+env(safe-area-inset-bottom))]",
      )}
    >
      <a
        href="#isi"
        className="type-small fixed top-2 left-2 z-50 -translate-y-20 rounded-md bg-brand px-4 py-2.5 font-semibold text-on-brand focus:translate-y-0"
      >
        Lewati ke isi halaman
      </a>

      <aside className="fixed inset-y-0 left-0 z-20 flex w-62 flex-col border-r border-line bg-surface px-4 py-4 max-md:hidden">
        <Link
          to="/"
          aria-label="PIMIS, ke dashboard"
          className="mb-4 flex h-10 items-center rounded-md px-2"
        >
          <Logo />
        </Link>
        <nav aria-label="Menu utama" className="grid gap-1 overflow-y-auto">
          {items.map((item) => (
            <SideLink
              key={item.area}
              item={item}
              path={path}
              badge={item.area === "purchase-order" ? drafts : 0}
            />
          ))}
        </nav>
        <div className="mt-auto grid gap-3 pt-4">
          <span className="px-3">
            <SampleBadge />
          </span>
          <SideLink
            item={{
              area: "pengaturan",
              label: "Pengaturan",
              short: "Pengaturan",
              icon: Settings,
              to: "/pengaturan",
            }}
            path={path}
            badge={0}
          />
        </div>
      </aside>

      <header
        className={cn(
          "sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-line bg-surface px-8 max-xl:px-6 max-md:h-15 max-md:px-4",
          flags.detail && "max-md:hidden",
        )}
      >
        <Link to="/" aria-label="PIMIS, ke dashboard" className="rounded-md md:hidden">
          <Logo />
        </Link>
        <button
          type="button"
          onClick={() => setSearching(true)}
          className="type-small flex h-10 w-[380px] max-w-full items-center gap-2.5 rounded-md bg-subtle px-3.5 text-left text-muted hover:bg-track max-md:hidden"
        >
          <Search className="size-[18px] shrink-0" aria-hidden />
          <span className="truncate">
            Cari obat, SKU, {canOpen(user.role, "supplier") ? "supplier, " : ""}atau nomor PO
          </span>
          <kbd className="type-label ml-auto rounded-xs border border-line bg-surface px-1.5 font-sans whitespace-nowrap">
            Ctrl K
          </kbd>
        </button>
        <div className="ml-auto flex items-center gap-1">
          <span className="md:hidden">
            <SampleBadge />
          </span>
          <IconButton label="Cari" className="md:hidden" onClick={() => setSearching(true)}>
            <Search />
          </IconButton>
          <Link
            to="/bantuan"
            aria-label="Bantuan"
            title="Bantuan"
            className="flex size-10 items-center justify-center rounded-md hover:bg-subtle max-md:hidden"
          >
            <CircleHelp className="size-5" aria-hidden />
          </Link>
          {bell}
          <Menu>
            <MenuTrigger className="flex items-center gap-2.5 rounded-md p-1 text-left hover:bg-subtle">
              <Avatar name={user.name} photo={user.photo} />
              <span className="sr-only">Menu akun</span>
              <span className="pr-2 max-lg:hidden">
                <span className="type-label block font-semibold">{user.name}</span>
                <span className="type-label block text-muted">{roleLabel[user.role]}</span>
              </span>
            </MenuTrigger>
            {accountMenu}
          </Menu>
        </div>
      </header>

      <main
        id="isi"
        tabIndex={-1}
        className={cn(
          "mx-auto max-w-[1192px] px-8 pt-8 pb-16 outline-none max-xl:px-6 max-md:px-4 max-md:pt-4",
          flags.detail ? "max-md:pb-8" : "max-md:pb-28",
        )}
      >
        {offline}
        <div key={path} className="anim-page">
          {children}
        </div>
      </main>

      <nav
        aria-label="Menu utama"
        className={cn(
          "fixed inset-x-0 bottom-0 z-20 grid border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden",
          flags.detail && "hidden",
        )}
        style={{ gridTemplateColumns: `repeat(${phoneItems.length + 1}, minmax(0, 1fr))` }}
      >
        {phoneItems.map((item) => {
          const active = isActive(item, path);
          const Icon = item.area === "dashboard" ? House : item.icon;
          return (
            <Link
              key={item.area}
              to={item.to}
              aria-current={active ? "page" : undefined}
              className={cn(tabItem, active && "font-semibold text-fg")}
            >
              <span className={cn(tabPill, active && "bg-brand-soft text-on-brand-soft")}>
                <Icon className="size-5" aria-hidden />
                {item.area === "purchase-order" && drafts > 0 ? (
                  <span className="absolute -top-1 right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-on-brand">
                    {drafts}
                    <span className="sr-only"> draf menunggu</span>
                  </span>
                ) : null}
              </span>
              {item.short}
            </Link>
          );
        })}
        <button type="button" onClick={() => setMore(true)} className={tabItem}>
          <span className={tabPill}>
            <MenuIcon className="size-5" aria-hidden />
          </span>
          Lainnya
        </button>
      </nav>

      <Dialog.Root open={more} onOpenChange={setMore}>
        <Dialog.Portal>
          <Dialog.Overlay className="anim-overlay fixed inset-0 z-40 bg-overlay" />
          <Dialog.Content
            aria-describedby={undefined}
            className="anim-pop fixed inset-x-0 bottom-0 z-50 rounded-t-lg bg-surface p-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-modal outline-none"
          >
            <div className="mb-2 flex items-center justify-between">
              <Dialog.Title className="type-h3 px-2">Lainnya</Dialog.Title>
              <Dialog.Close asChild>
                <IconButton label="Tutup">
                  <X />
                </IconButton>
              </Dialog.Close>
            </div>
            <nav aria-label="Menu lainnya" className="grid">
              {rest.map((item) => (
                <Link key={item.area} to={item.to} className={sheetItem}>
                  <item.icon aria-hidden />
                  {item.label}
                </Link>
              ))}
              <Link to="/pengaturan" className={sheetItem}>
                <Settings aria-hidden />
                Pengaturan
              </Link>
              <Link to="/bantuan" className={sheetItem}>
                <CircleHelp aria-hidden />
                Bantuan
              </Link>
              <button type="button" onClick={() => logout()} className={sheetItem}>
                <LogOut aria-hidden />
                Keluar
              </button>
            </nav>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <SearchDialog open={searching} onOpenChange={setSearching} />
      <NotificationPanel open={notifying} onOpenChange={setNotifying} />
    </div>
  );
}

const tabItem = "flex h-[72px] flex-col items-center justify-center gap-1 text-[12px] text-muted";
const tabPill = "relative flex h-7 w-12 items-center justify-center rounded-full";
const sheetItem =
  "type-body flex h-12 items-center gap-3 rounded-md px-3 text-left active:bg-subtle [&_svg]:size-5";
