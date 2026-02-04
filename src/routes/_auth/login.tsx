import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_auth/login")({
  beforeLoad: () => {
    throw redirect({
      to: "/signin",
      replace: true, // This simulates a 301/302 redirect by replacing history
    });
  },
});
