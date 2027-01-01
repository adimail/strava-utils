import { createFileRoute } from "@tanstack/react-router";
import { Library } from "@/library/Library";

export const Route = createFileRoute("/")({ component: Library });
