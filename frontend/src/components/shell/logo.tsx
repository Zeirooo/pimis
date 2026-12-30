import logoUrl from "@/assets/logo.png";

export const Logo = () => (
  <span className="flex items-center gap-2.5">
    <img src={logoUrl} alt="" width={36} height={36} className="size-9 rounded-[10px]" />
    <span className="font-display text-[19px] font-bold tracking-tight">PIMIS</span>
  </span>
);
