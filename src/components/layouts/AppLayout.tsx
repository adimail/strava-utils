import type { ReactNode } from "react";
import { Footer } from "./Footer";
import { Header } from "./Header";

interface AppLayoutProps {
    children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
    return (
        <div className="bg-background min-h-screen w-full relative overflow-y-auto scroll-smooth">
            <Header />
            <div className="relative min-h-screen">{children}</div>
            <Footer />
        </div>
    );
}
