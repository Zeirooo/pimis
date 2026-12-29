import { Link } from "@tanstack/react-router";
import { isMockApi } from "@/api/client";
import { Badge } from "./badge";

/** Penanda yang harus terlihat di setiap halaman selama API tiruan menyala. */
export const SampleBadge = () =>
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
