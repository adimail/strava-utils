import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui";
import { ArrowRightIcon } from "@/components/icons";
import { AppLayout } from "@/components/layouts/AppLayout";
import gsap from "gsap";
import { useLayoutEffect, useRef } from "react";

export const Route = createFileRoute("/")({
    component: LandingPage,
});

function LandingPage() {
    const containerRef = useRef<HTMLDivElement>(null);
    const heroRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const ctx = gsap.context(() => {
            // Hero Animation
            gsap.from(".hero-content", {
                y: 60,
                opacity: 0,
                duration: 1,
                stagger: 0.2,
                ease: "power4.out",
            });

            // Feature Cards Animation
            gsap.from(".feature-card", {
                y: 40,
                opacity: 0,
                duration: 0.8,
                stagger: 0.15,
                ease: "power3.out",
                delay: 0.5,
            });

            // Floating Background Elements
            gsap.to(".bg-glow", {
                opacity: 0.4,
                duration: 2,
                repeat: -1,
                yoyo: true,
                ease: "sine.inOut",
            });
        }, containerRef);

        return () => ctx.revert();
    }, []);

    return (
        <AppLayout>


            <div ref={containerRef} className="min-h-screen bg-background relative overflow-hidden">
                {/* Background Glows */}
                <div className="bg-glow absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-brand/10 blur-[120px] rounded-full z-0" />
                <div className="bg-glow absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-brand/5 blur-[120px] rounded-full z-0" />

                {/* Hero Section */}
                <section className="relative z-10 pt-40 pb-20 px-6">
                    <div className="max-w-7xl mx-auto text-center">
                        <div className="hero-content inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/10 bg-white/5 text-[10px] font-bold tracking-[0.2em] text-brand uppercase mb-8">
                            <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-brand"></span>
                            </span>
                            Geospatial 3D Engine
                        </div>

                        <h1 className="hero-content text-6xl md:text-8xl font-bold tracking-tighter text-white mb-8">
                            Turn your paths into <br />
                            <span className="text-brand">3D Landscapes.</span>
                        </h1>

                        <p className="hero-content text-text-secondary text-lg md:text-xl max-w-2xl mx-auto mb-12 leading-relaxed">
                            Upload your GPX tracks and instantly generate high-fidelity 3D terrain models
                            ready for visualization or 3D printing.
                        </p>

                        <div className="hero-content flex flex-col sm:flex-row items-center justify-center gap-4">
                            <Link to="/editor">
                                <Button size="lg" className="min-w-[200px] text-base group">
                                    Open Editor
                                    <ArrowRightIcon className="group-hover:translate-x-1 transition-transform" />
                                </Button>
                            </Link>
                            <Link to="/about">
                                <Button variant="secondary" size="lg" className="min-w-[200px] text-base">
                                    How it works
                                </Button>
                            </Link>
                        </div>
                    </div>
                </section>
            </div>
        </AppLayout>
    );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
    return (
        <div className="feature-card p-8 rounded-2xl bg-surface border border-white/5 hover:border-brand/20 transition-all group">
            <div className="w-12 h-12 rounded-xl bg-brand/10 flex items-center justify-center text-brand mb-6 group-hover:scale-110 transition-transform">
                {icon}
            </div>
            <h3 className="text-xl font-bold text-white mb-4">{title}</h3>
            <p className="text-text-secondary leading-relaxed">
                {description}
            </p>
        </div>
    );
}