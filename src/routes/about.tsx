import { createFileRoute, Link } from "@tanstack/react-router";
import { AppLayout } from "@/components/layouts/AppLayout";
import { AppLogo } from "@/components/logos";

export const Route = createFileRoute("/about")({
    component: AboutPage,
});

function AboutPage() {
    return (
        <AppLayout>
            <main className="max-w-3xl mx-auto px-6 pt-32 pb-20 relative z-10">
                <div className="mb-12">
                    <Link to="/" className="inline-flex items-center text-sm text-white/40 hover:text-brand transition-colors mb-6">
                        ← Back to Editor
                    </Link>
                    <div className="flex items-center gap-4 mb-8">
                        <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                            <AppLogo className="w-12 h-12" />
                        </div>
                        <div>
                            <h1 className="text-4xl font-bold tracking-tight text-white">About TerrainGen</h1>
                            <p className="text-brand font-mono text-sm mt-1">v0.1.0-alpha</p>
                        </div>
                    </div>
                </div>

                <div className="prose prose-invert prose-p:text-text-secondary prose-headings:text-white max-w-none">
                    <p className="text-lg leading-relaxed">
                        TerrainGen is a specialized geospatial visualization tool designed to bridge the gap between
                        GPS data (GPX) and 3D terrain modeling.
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 my-12 not-prose">
                        <div className="p-6 rounded-2xl bg-surface border border-white/10">
                            <h3 className="text-white font-bold mb-2">GPX Parsing</h3>
                            <p className="text-sm text-text-secondary">
                                Import standard GPS exchange format files directly from Strava, Garmin, or other tracking devices.
                            </p>
                        </div>
                        <div className="p-6 rounded-2xl bg-surface border border-white/10">
                            <h3 className="text-white font-bold mb-2">3D Projection</h3>
                            <p className="text-sm text-text-secondary">
                                Automatic coordinate transformation from WGS84 (Lat/Lon) to Cartesian 3D space using Proj4.
                            </p>
                        </div>
                        <div className="p-6 rounded-2xl bg-surface border border-white/10">
                            <h3 className="text-white font-bold mb-2">Procedural Terrain</h3>
                            <p className="text-sm text-text-secondary">
                                Generates context-aware base terrain mesh around your route path.
                            </p>
                        </div>
                        <div className="p-6 rounded-2xl bg-surface border border-white/10">
                            <h3 className="text-white font-bold mb-2">STL Export</h3>
                            <p className="text-sm text-text-secondary">
                                Download ready-to-print 3D models of your adventures.
                            </p>
                        </div>
                    </div>

                    <h3>Tech Stack</h3>
                    <ul className="grid grid-cols-2 gap-2 text-sm text-text-secondary font-mono">
                        <li>React 18</li>
                        <li>Three.js / React Three Fiber</li>
                        <li>TanStack Router</li>
                        <li>Zustand State Management</li>
                        <li>TailwindCSS v4</li>
                        <li>Rsbuild</li>
                    </ul>
                </div>
            </main>
        </AppLayout>
    );
}
