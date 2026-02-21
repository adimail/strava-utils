import { Outlet, createFileRoute, Link } from "@tanstack/react-router";
import { AppLogo } from "@/components/logos";
import { Mountain, Info, Home } from "lucide-react";

export const Route = createFileRoute("/(app)")({
  component: AppLayout,
});

function AppLayout() {
  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      <aside className="w-64 flex-shrink-0 flex flex-col border-r border-white/10 bg-surface z-20 relative shadow-2xl">
        <div className="h-16 flex items-center px-6 border-b border-white/10 shrink-0">
          <Link to="/" className="flex items-center gap-2 group">
            <AppLogo className="h-6 w-6" />
            <span className="font-bold tracking-tight text-white">
              <span className="text-brand">Topographer</span>
            </span>
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <NavLink to="/" icon={<Home size={18} />}>
            Home
          </NavLink>
          <NavLink to="/topographer" icon={<Mountain size={18} />}>
            Topographer
          </NavLink>
          <NavLink to="/about" icon={<Info size={18} />}>
            About
          </NavLink>
        </nav>

        <div className="p-4 border-t border-white/10 text-[10px] text-white/20 font-mono text-center">
          Topographer v0.2.0-ALPHA
        </div>
      </aside>

      <main className="flex-1 relative bg-black overflow-hidden">
        <Outlet />
      </main>
    </div>
  );
}

function NavLink({
  to,
  icon,
  children,
}: {
  to: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      activeProps={{ className: "bg-brand/10 text-brand border-brand/20" }}
      className="flex items-center gap-3 w-full px-4 py-3 text-xs font-bold text-white/40 hover:text-white uppercase tracking-widest border border-transparent rounded-xl hover:bg-white/5 transition-all"
    >
      {icon}
      {children}
    </Link>
  );
}
