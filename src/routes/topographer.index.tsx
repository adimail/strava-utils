import { createFileRoute, redirect } from "@tanstack/react-router";

/** The old dashboard address; the library lives on the home page now. */
export const Route = createFileRoute("/topographer/")({
  beforeLoad: () => {
    throw redirect({ to: "/" });
  },
});
