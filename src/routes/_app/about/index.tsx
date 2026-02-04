import { ArrowRightIcon } from "@/components/icons";
import { MainLayout } from "@/components/layouts";
import { Button } from "@/components/ui";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/about/")({
  component: About,
});

function About() {
  const navigate = useNavigate();

  const features = [
    {
      title: "Core Stack",
      label: "Performance",
      description:
        "Powered by Rsbuild and Rspack for lightning-fast build times. Type-safe routing via TanStack Router.",
    },
    {
      title: "State Management",
      label: "Robustness",
      description:
        "Equipped with TanStack Query for server-state and Zustand for clean, lightweight global store management.",
    },
    {
      title: "Layout Strategy",
      label: "UX Design",
      description:
        "A Content-First philosophy prioritizing eye-tracking patterns. Minimalist architecture allowing data to breathe.",
    },
    {
      title: "Subtle Motion",
      label: "GSAP",
      description:
        "Purposeful, performant transitions that guide focus without distracting from the user's primary tasks.",
    },
  ];

  return (
    <MainLayout>
      <div className="max-w-7xl mx-auto px-6">
        <section className="relative flex flex-col lg:flex-row gap-16 items-start py-12 lg:py-20 border-b border-white/5">
          <div className="w-full lg:w-1/2 space-y-8">
            <div className="space-y-4">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-brand/10 border border-brand/20 text-[10px] font-bold text-brand uppercase tracking-[0.2em]">
                Project Documentation
              </span>
              <h1 className="text-5xl lg:text-7xl font-bold text-text-primary tracking-tighter leading-[0.9]">
                The Engine <br /> Behind The <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand to-brand-dark">
                  Interface
                </span>
              </h1>
            </div>
            <p className="text-lg text-text-secondary leading-relaxed max-w-xl">
              This react-boilerplate is more than a UI kit—it is a production-ready
              ecosystem engineered for high-density information display and
              extreme type-safety.
            </p>
            <div className="flex items-center gap-4 pt-4">
              <Button variant="primary" onClick={() => navigate({ to: "/" })}>
                Return to Dashboard
              </Button>
              <a
                href="https://github.com/adimail/react-boilerplate"
                target="_blank"
                rel="noreferrer"
                className="text-sm text-text-secondary hover:text-brand transition-colors font-medium flex items-center gap-2"
              >
                View Source{" "}
                <ArrowRightIcon size={14} className="rotate-[-45deg]" />
              </a>
            </div>
          </div>

          <div className="w-full lg:w-1/2 relative min-h-[300px] flex items-center justify-center">
            <div className="absolute w-full h-full bg-muted/20 rounded-[40px] border border-white/5" />
            <img
              src="/booster.webp"
              alt="Engine"
              className="h-64 lg:h-80 w-auto object-contain rotate-[90deg] opacity-50 grayscale hover:grayscale-0 transition-all duration-1000"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
          </div>
        </section>

        <section className="py-20">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
            {features.map((feature, i) => (
              <div key={i} className="space-y-4">
                <div className="h-px w-full bg-gradient-to-r from-brand/50 to-transparent mb-6" />
                <p className="text-[10px] font-bold text-brand uppercase tracking-widest">
                  {feature.label}
                </p>
                <h3 className="text-xl font-bold text-text-primary">
                  {feature.title}
                </h3>
                <p className="text-sm text-text-secondary leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mb-24 p-8 lg:p-16 rounded-[40px] bg-white/[0.02] border border-white/5 relative overflow-hidden">
          <div className="relative z-10 max-w-2xl">
            <h2 className="text-3xl font-bold text-text-primary mb-6">
              Built for Clarity
            </h2>
            <p className="text-text-secondary leading-relaxed mb-8">
              We believe that professional tools should get out of the way. By
              removing restrictive card containers and opting for a fluid,
              top-aligned grid, we ensure your data remains the hero of the
              application.
            </p>
            <div className="flex flex-wrap gap-8">
              <div className="flex flex-col">
                <span className="text-2xl font-bold text-text-primary">
                  0.4s
                </span>
                <span className="text-[10px] font-bold text-text-dim uppercase tracking-widest mt-1">
                  Avg Transition
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-2xl font-bold text-text-primary">
                  100%
                </span>
                <span className="text-[10px] font-bold text-text-dim uppercase tracking-widest mt-1">
                  Type Safe
                </span>
              </div>
            </div>
          </div>
          <div className="absolute right-[-10%] top-1/2 -translate-y-1/2 w-64 h-64 bg-brand/5 blur-[100px] rounded-full" />
        </section>
      </div>
    </MainLayout>
  );
}
