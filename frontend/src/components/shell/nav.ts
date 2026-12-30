import type { LinkProps } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  CalendarClock,
  ChartColumn,
  ClipboardList,
  LayoutDashboard,
  Pill,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { canOpen, type Area, type Role } from "@/domain/roles";

export interface NavItem {
  area: Area;
  label: string;
  short: string;
  icon: LucideIcon;
  to: NonNullable<LinkProps["to"]>;
}

const items: NavItem[] = [
  { area: "dashboard", label: "Dashboard", short: "Dashboard", icon: LayoutDashboard, to: "/" },
  { area: "inventori", label: "Inventori", short: "Inventori", icon: Pill, to: "/inventori" },
  {
    area: "catat-stok",
    label: "Catat stok",
    short: "Catat",
    icon: ArrowLeftRight,
    to: "/catat-stok",
  },
  {
    area: "batch",
    label: "Batch & kedaluwarsa",
    short: "Batch",
    icon: CalendarClock,
    to: "/batch",
  },
  {
    area: "purchase-order",
    label: "Purchase order",
    short: "PO",
    icon: ClipboardList,
    to: "/purchase-order",
  },
  { area: "supplier", label: "Supplier", short: "Supplier", icon: Truck, to: "/supplier" },
  { area: "laporan", label: "Laporan", short: "Laporan", icon: ChartColumn, to: "/laporan" },
  { area: "pengguna", label: "Pengguna", short: "Pengguna", icon: Users, to: "/pengguna" },
];

/** Staf paling sering mencatat stok, jadi menunya di urutan kedua. */
export function navFor(role: Role): NavItem[] {
  const allowed = items.filter((item) => canOpen(role, item.area));
  if (role !== "staf") return allowed;
  const order: Area[] = ["dashboard", "catat-stok", "inventori", "batch", "purchase-order"];
  return allowed.sort((a, b) => order.indexOf(a.area) - order.indexOf(b.area));
}
