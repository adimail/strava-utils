import { createFileRoute } from "@tanstack/react-router";
import { About } from "@/library/About";

export const Route = createFileRoute("/about")({ component: About });
