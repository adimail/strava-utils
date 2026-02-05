import { AppLogo } from "../logos";
import { Link } from "@tanstack/react-router";
import { ReactNode } from "react";

interface EditorLayoutProps {
    sidebar: ReactNode;
    children: ReactNode;
}

export function EditorLayout({ sidebar, children }: EditorLayoutProps) {
    return (
        <div className="flex h-screen w-full bg-background overflow-hidden">
            {/* Left Sidebar Pane */}
            <aside className="w-80 flex-shrink-0 flex flex-col border-r border-white/10 bg-surface z-20 relative">
                {/* Editor Header / Branding */}
                <div className="h-14 flex items-center px-6 border-b border-white/10 shrink-0">
                    <Link to="/" className="flex items-center gap-2 group">
                        <AppLogo className="h-6 w-6" />
                        <span className="font-bold tracking-tight text-white">
                            Terrain<span className="text-brand">Gen</span>
                        </span>
                    </Link>
                </div>

                {/* Sidebar Content (Controls) */}
                <div className="flex-1 overflow-y-auto p-0 scrollbar-hide">
                    {sidebar}
                </div>

                {/* Sidebar Footer / Navigation */}
                <div className="p-4 border-t border-white/10 shrink-0 bg-surface">
                    <Link
                        to="/about"
                        className="flex items-center justify-center w-full py-2 text-xs font-bold text-white/40 hover:text-white uppercase tracking-widest border border-white/5 rounded-lg hover:bg-white/5 transition-all"
                    >
                        About Project
                    </Link>
                </div>
            </aside>

            {/* Main Canvas Area (Right) */}
            <main className="flex-1 relative bg-black">
                {children}

                {/* Overlay Info */}
                <div className="absolute top-4 right-4 z-10 pointer-events-none flex flex-col items-end">
                    <div className="px-3 py-1 bg-black/50 backdrop-blur-md rounded-full border border-white/10 text-[10px] font-mono text-white/60">
                        EPSG:3857 PROJECTION
                    </div>
                </div>
            </main>
        </div>
    );
}
