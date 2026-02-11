import { Outlet, createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/(topographer)")({
  component: TopographerLayout,
});

function TopographerLayout() {
  return (
    <div className="w-screen h-screen bg-black relative overflow-hidden">
      <div className="absolute top-4 left-4 z-50 flex gap-3">
        <Link
          to="/"
          className="px-4 py-2 text-xs font-bold uppercase tracking-widest bg-white/10 text-white rounded-lg hover:bg-white/20 transition"
        >
          Home
        </Link>
      </div>
      <Outlet />
    </div>
  );
}
