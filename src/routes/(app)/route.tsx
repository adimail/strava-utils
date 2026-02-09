import { Outlet, createFileRoute, Link } from "@tanstack/react-router";
import { AppLogo } from "@/components/logos";
import { ControlPanel } from "@/components/Controls/ControlPanel";

export const Route = createFileRoute("/(app)")({
  component: AppLayout,
});

function AppLayout() {
  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      <aside className="w-80 flex-shrink-0 flex flex-col border-r border-white/10 bg-surface z-20 relative">
        <div className="h-14 flex items-center px-6 border-b border-white/10 shrink-0">
          <Link to="/" className="flex items-center gap-2 group">
            <AppLogo className="h-6 w-6" />
            <span className="font-bold tracking-tight text-white">
              Terrain<span className="text-brand">Gen</span>
            </span>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-hide">
          <ControlPanel />
        </div>

        <div className="p-4 border-t border-white/10 shrink-0 bg-surface space-y-2">
          <Link
            to="/"
            className="flex items-center justify-center w-full py-2 text-xs font-bold text-white/40 hover:text-white uppercase tracking-widest border border-white/5 rounded-lg hover:bg-white/5 transition-all"
          >
            Home
          </Link>
          <Link
            to="/editor"
            className="flex items-center justify-center w-full py-2 text-xs font-bold text-white/40 hover:text-white uppercase tracking-widest border border-white/5 rounded-lg hover:bg-white/5 transition-all"
          >
            Editor
          </Link>
          <Link
            to="/about"
            className="flex items-center justify-center w-full py-2 text-xs font-bold text-white/40 hover:text-white uppercase tracking-widest border border-white/5 rounded-lg hover:bg-white/5 transition-all"
          >
            About
          </Link>
          <Link
            to="/topographer"
            className="flex items-center justify-center w-full py-2 text-xs font-bold text-white/40 hover:text-white uppercase tracking-widest border border-white/5 rounded-lg hover:bg-white/5 transition-all"
          >
            Topographer
          </Link>
        </div>
      </aside>

      <main className="flex-1 relative bg-black overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
