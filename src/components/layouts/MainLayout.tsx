import type { ReactNode } from "react";

interface MainLayoutProps {
  children: ReactNode;
  background?: ReactNode;
}

export function MainLayout({ children, background }: MainLayoutProps) {
  return (
    <div className="min-h-screen w-full relative pt-24 pb-12">
      {background}
      <main className="max-w-7xl mx-auto px-6 relative z-10">{children}</main>
    </div>
  );
}
