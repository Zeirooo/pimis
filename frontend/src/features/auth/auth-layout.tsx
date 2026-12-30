import type { ReactNode } from "react";
import { Logo } from "@/components/shell/logo";
import { cn } from "@/lib/cn";

type Shape = [x: number, y: number, kind: "h" | "v" | "o", first: Fill, second?: Fill];
type Fill = "white" | "lime" | "forest";

/** Pola kapsul dari desain, dalam kotak 5 kolom. Hanya hiasan. */
const shapes: Shape[] = [
  [0, 0, "v", "white", "lime"],
  [2, 0, "h", "lime", "white"],
  [4, 0, "o", "white"],
  [1, 1, "o", "white"],
  [4, 1, "v", "lime", "white"],
  [1, 2, "h", "white", "lime"],
  [0, 3, "o", "white"],
  [2, 3, "v", "forest", "lime"],
  [3, 3, "o", "white"],
  [0, 4, "h", "lime", "white"],
  [4, 4, "o", "white"],
  [1, 5, "o", "white"],
  [3, 5, "h", "white", "lime"],
  [0, 6, "h", "white", "lime"],
  [3, 6, "o", "white"],
];
const color: Record<Fill, string> = {
  white: "bg-surface",
  lime: "bg-accent",
  forest: "bg-[#2c4f1b]",
};
const step = 136;
const size = 104;

function Capsules() {
  return (
    <div
      aria-hidden
      className="relative shrink-0"
      style={{ width: step * 4 + size, height: step * 6 + size }}
    >
      {shapes.map(([x, y, kind, first, second]) => (
        <span
          key={`${x}-${y}`}
          className={cn(
            "absolute flex overflow-hidden rounded-full",
            kind === "v" && "flex-col",
            kind === "o" && "items-center justify-center bg-surface",
          )}
          style={{
            left: x * step,
            top: y * step,
            width: kind === "h" ? step + size : size,
            height: kind === "v" ? step + size : size,
          }}
        >
          {second ? (
            <>
              <span className={cn("flex-1", color[first])} />
              <span className={cn("flex-1", color[second])} />
            </>
          ) : (
            <span className={cn("bg-brand-soft", (x + y) % 2 ? "h-14 w-1" : "h-1 w-14")} />
          )}
        </span>
      ))}
    </div>
  );
}

export function AuthLayout({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-dvh bg-surface lg:h-dvh lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
      <main className="flex flex-col items-center px-4 py-6 lg:overflow-y-auto [@media(max-height:760px)]:py-3">
        <div className="my-auto grid w-full max-w-[400px] gap-5 [@media(max-height:760px)]:gap-3">
          <Logo />
          <div>
            <h1 className="type-h1 max-md:text-[24px] max-md:leading-8">{title}</h1>
            <p className="type-body mt-1 text-muted">{description}</p>
          </div>
          {children}
        </div>
      </main>
      {/* Pola dipotong mengikuti tinggi layar, tidak ikut menambah tinggi halaman. */}
      <div className="relative overflow-hidden bg-brand-soft max-lg:hidden">
        <div className="absolute inset-0 flex items-center justify-center">
          <Capsules />
        </div>
      </div>
    </div>
  );
}
