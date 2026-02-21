import { Outlet, createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/(topographer)")({
  component: TopographerLayout,
});

function TopographerLayout() {
  return (
    <div className="w-screen h-screen bg-background flex flex-col overflow-hidden text-[11px]">
      <div className="h-7 bg-surface border-b border-border flex items-center px-2 gap-1 z-50">
        <Link
          to="/"
          className="px-3 h-5 flex items-center text-text-secondary hover:bg-white/10 hover:text-white rounded transition"
        >
          Route
        </Link>
        <Link
          to="/topographer"
          className="px-3 h-5 flex items-center text-text-secondary hover:bg-white/10 hover:text-white rounded transition"
        >
          Topographer
        </Link>
        <Link
          to="/about"
          className="px-3 h-5 flex items-center text-text-secondary hover:bg-white/10 hover:text-white rounded transition"
        >
          About
        </Link>

        <div className="flex-1" />
        <div className="px-3 h-5 flex items-center text-brand font-bold">
          Topographer v0.2.0
        </div>
      </div>
      <div className="flex-1 flex overflow-hidden">
        <Outlet />
      </div>
    </div>
  );
}
