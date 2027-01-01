import { createRootRoute, Link, Outlet } from "@tanstack/react-router";
import { Toaster } from "react-hot-toast";

export const Route = createRootRoute({
  component: () => (
    <>
      <Outlet />
      <Toaster
        position="bottom-center"
        toastOptions={{
          style: { background: "var(--color-raised)", color: "var(--color-ink)", borderRadius: 999, border: "1px solid var(--color-line)", padding: "8px 14px", fontSize: 14, maxWidth: 460 },
          success: { iconTheme: { primary: "#ffa36c", secondary: "#000" } },
        }}
      />
    </>
  ),
  notFoundComponent: () => (
    <main className="grid min-h-dvh place-items-center text-center">
      <div>
        <h1 className="mb-4 text-xl font-semibold">Off the map</h1>
        <Link to="/" className="inline-flex h-10 items-center rounded-full bg-ink px-5 font-medium text-black hover:bg-white">Go to your routes</Link>
      </div>
    </main>
  ),
});
