import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Outlet, createRootRouteWithContext, Link } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import { Toaster } from "react-hot-toast";
import { AppLogo } from "@/components/logos";
import { ControlPanel } from "@/components/Controls/ControlPanel";

interface RouterContext {
  queryClient: QueryClient;
}

const RootLayout = () => {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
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

          <div className="p-4 border-t border-white/10 shrink-0 bg-surface">
            <div className="flex gap-2">
              <Link to="/" className="flex items-center justify-center w-full py-2 text-xs font-bold text-white/40 hover:text-white uppercase tracking-widest border border-white/5 rounded-lg hover:bg-white/5 transition-all">Home</Link>
              <Link to="/editor" className="flex items-center justify-center w-full py-2 text-xs font-bold text-white/40 hover:text-white uppercase tracking-widest border border-white/5 rounded-lg hover:bg-white/5 transition-all">Editor</Link>
            </div>
            <Link
              to="/about"
              className="flex items-center justify-center w-full py-2 text-xs font-bold text-white/40 hover:text-white uppercase tracking-widest border border-white/5 rounded-lg hover:bg-white/5 transition-all"
            >
              About Project
            </Link>
          </div>
        </aside>

        <main className="flex-1 relative bg-black overflow-y-auto">
          <Outlet />
        </main>
      </div>

      <Toaster
        position="bottom-right"
        reverseOrder={false}
        toastOptions={{
          className: "font-['Figtree',sans-serif] text-sm font-medium",
          style: {
            borderRadius: "13px",
            background: "#1a1a1a",
            color: "#fff",
            border: "1px solid #333",
            boxShadow: "0px 4px 20px 0px rgba(0,0,0,0.5)",
            padding: "12px 20px",
          },
          success: {
            iconTheme: {
              primary: "#fde047",
              secondary: "#000",
            },
          },
          error: {
            iconTheme: {
              primary: "#a22121",
              secondary: "#fff",
            },
          },
        }}
      />
      <TanStackRouterDevtools />
    </QueryClientProvider>
  );
};

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
});