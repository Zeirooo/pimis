import { Check } from "lucide-react";
import type { Task } from "@/api/types";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHead } from "@/components/ui/layout";
import { cn } from "@/lib/cn";

export function TasksCard({
  title,
  tasks,
}: {
  title: string;
  tasks: (Omit<Task, "action"> & { action?: React.ReactNode | Task["action"] })[];
}) {
  const done = tasks.filter((t) => t.done).length;
  const firstOpen = tasks.find((t) => !t.done)?.id;
  return (
    <Card>
      <CardHead
        title={title}
        end={
          tasks.length ? (
            <span className="type-label text-muted">
              {done} dari {tasks.length} selesai
            </span>
          ) : null
        }
      />
      {tasks.length === 0 ? (
        <p className="type-small px-5 pt-3 pb-5 text-muted max-md:px-4">
          Belum ada tugas hari ini.
        </p>
      ) : (
        <ul className="divide-y divide-line px-5 pt-1 pb-2 max-md:px-4">
          {tasks.map((task) => (
            <li
              key={task.id}
              className="flex min-h-16 flex-wrap items-center gap-x-3 gap-y-2 py-2.5"
            >
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-xs border",
                  task.done
                    ? "border-brand bg-brand text-on-brand"
                    : "border-line-input bg-surface",
                )}
              >
                {task.done ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : null}
                <span className="sr-only">{task.done ? "Selesai" : "Belum selesai"}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn("type-small block", task.done ? "text-muted" : "font-semibold")}
                >
                  {task.title}
                </span>
                {task.detail ? (
                  <span className="type-label block text-muted">{task.detail}</span>
                ) : null}
              </span>
              {task.action && typeof task.action === "object" && "to" in task.action ? (
                <ButtonLink
                  to={task.action.to}
                  size="s"
                  variant={task.id === firstOpen ? "primary" : "secondary"}
                  aria-label={`${task.action.label}, ${task.title}`}
                >
                  {task.action.label}
                </ButtonLink>
              ) : (
                (task.action as React.ReactNode)
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
