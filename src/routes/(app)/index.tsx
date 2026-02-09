import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui";
import { ChevronRightSquare } from "lucide-react";

export const Route = createFileRoute("/(app)/")({
    component: LandingPage,
});

function LandingPage() {
    return (
        <div className="min-h-full flex flex-col items-center justify-center p-6 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/10 bg-white/5 text-[10px] font-bold tracking-[0.2em] text-brand uppercase mb-8">
                Geospatial 3D Engine
            </div>
            <h1 className="text-6xl md:text-7xl font-bold tracking-tighter text-white mb-8">
                Turn your paths into <br />
                <span className="text-brand">3D Landscapes.</span>
            </h1>
            <p className="text-text-secondary text-lg max-w-2xl mb-12 leading-relaxed">
                Upload your GPX tracks and instantly generate high-fidelity 3D terrain models
                ready for visualization or 3D printing.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link to="/editor">
                    <Button size="lg" className="min-w-[200px] group">
                        Open Editor
                        <ChevronRightSquare className="group-hover:translate-x-1 transition-transform" />
                    </Button>
                </Link>
            </div>
        </div>
    );
}