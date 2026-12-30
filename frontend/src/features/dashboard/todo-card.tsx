import { Link, type LinkProps } from "@tanstack/react-router";
import { ChevronRight, CircleCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Card, CardHead } from "@/components/ui/layout";

export interface Todo {
  key: string;
  icon: ReactNode;
  title: string;
  detail: string;
  link: LinkProps;
}

export function TodoCard({ items }: { items: Todo[] }) {
  return (
    <Card>
      <CardHead title="Perlu tindakan" />
      {items.length ? (
        <ul className="px-3 pt-2 pb-3 max-md:px-2">
          {items.map((item) => (
            <li key={item.key}>
              <Link
                {...item.link}
                className="flex min-h-14 items-center gap-3 rounded-md px-2 py-2 hover:bg-subtle"
              >
                <span
                  aria-hidden
                  className="flex size-9 shrink-0 items-center justify-center rounded-md bg-subtle [&_svg]:size-[18px]"
                >
                  {item.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="type-small block font-semibold">{item.title}</span>
                  <span className="type-label block text-muted">{item.detail}</span>
                </span>
                <ChevronRight className="size-[18px] shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="type-small flex items-center gap-2.5 px-5 pt-3 pb-5 text-muted max-md:px-4">
          <CircleCheck className="size-5 text-fg-success" aria-hidden />
          Tidak ada yang menunggu.
        </p>
      )}
    </Card>
  );
}
