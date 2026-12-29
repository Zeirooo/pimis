import { initials } from "@/domain/format";
import { cn } from "@/lib/cn";

export function Avatar({
  name,
  photo,
  soft,
  className,
}: {
  name: string;
  photo?: string | null;
  soft?: boolean;
  className?: string;
}) {
  return photo ? (
    <img
      src={photo}
      alt=""
      className={cn("size-9 shrink-0 rounded-full object-cover", className)}
    />
  ) : (
    <span
      aria-hidden
      className={cn(
        "type-label flex size-9 shrink-0 items-center justify-center rounded-full font-semibold",
        soft ? "bg-subtle text-fg" : "bg-brand text-on-brand",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
