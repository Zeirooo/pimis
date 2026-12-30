import { createFileRoute } from "@tanstack/react-router";
import { NotFound } from "@/components/shell/states";

export const Route = createFileRoute("/_app/$")({ component: NotFound });
