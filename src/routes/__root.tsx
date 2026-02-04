///<reference types="@rsbuild/core/types" />
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Outlet, createRootRouteWithContext } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import { Toaster } from "react-hot-toast";

interface RouterContext {
  queryClient: QueryClient;
}

const RootLayout = () => {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
      <Toaster
        position="bottom-right"
        reverseOrder={false}
        toastOptions={{
          className: "font-['Figtree',sans-serif] text-sm font-medium",
          style: {
            borderRadius: "13px",
            background: "#fff",
            color: "#000",
            border: "1px solid #202020",
            boxShadow: "0px 4px 20px 0px rgba(0,0,0,0.25)",
            padding: "12px 20px",
            maxWidth: "350px",
          },
          success: {
            iconTheme: {
              primary: "#ca8a04",
              secondary: "#fff",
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
