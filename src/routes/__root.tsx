import { createRootRoute, Link, Outlet } from "@tanstack/react-router";
import { Toaster } from "react-hot-toast";

export const Route = createRootRoute({
  component: () => (
    <>
      <Outlet />
      <Toaster
        position="bottom-center"
        toastOptions={{
          style: { background: "var(--color-raised)", color: "var(--color-ink)", borderRadius: 12, fontSize: 14, maxWidth: 460 },
          success: { iconTheme: { primary: "#f5a623", secondary: "#000" } },
        }}
      />
    </>
  ),
  notFoundComponent: () => (
    <main className="grid min-h-dvh place-items-center text-center">
      <div>
        <h1 className="mb-4 text-xl font-semibold">Off the map</h1>
        <Link to="/" className="inline-flex h-10 items-center rounded-lg bg-brand px-4 font-medium text-black">Go to your routes</Link>
      </div>
    </main>
  ),
});
