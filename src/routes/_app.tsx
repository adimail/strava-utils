import {
  Outlet,
  createFileRoute,
  useRouterState,
} from "@tanstack/react-router";
import gsap from "gsap";
import { useLayoutEffect, useRef } from "react";
import { AppLayout } from "../components";

export const Route = createFileRoute("/_app")({
  component: AppLayoutWrapper,
});

function AppLayoutWrapper() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { location } = useRouterState();

  useLayoutEffect(() => {
    gsap.fromTo(
      containerRef.current,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" },
    );
  }, [location.pathname]);

  return (
    <AppLayout>
      <div ref={containerRef}>
        <Outlet />
      </div>
    </AppLayout>
  );
}
