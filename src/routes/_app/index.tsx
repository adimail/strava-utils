import {
  ArrowRightIcon,
  EditIcon,
  PreviewIcon,
  UploadIcon,
} from "@/components/icons";
import { MainLayout } from "@/components/layouts";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { Link, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/")({
  component: Index,
});

function Index() {
  return (
    <MainLayout>
      <div className="max-w-7xl mx-auto">
        <section className="relative flex flex-col lg:grid lg:grid-cols-12 gap-8 lg:gap-12 items-center min-h-[80vh] lg:min-h-[60vh] mb-12 lg:mb-24 py-8 lg:py-12">
          <div className="w-full lg:col-span-5 relative flex justify-center items-center order-1 lg:order-1">
            <div className="absolute w-[280px] lg:w-[80%] aspect-[4/5] bg-white/[0.02] rounded-[60px] lg:rounded-[100px] rotate-[-6deg] border border-white/5" />
            <div className="absolute w-[250px] lg:w-[75%] aspect-[4/5] bg-brand/5 rounded-[60px] lg:rounded-[100px] rotate-[3deg] blur-2xl opacity-50" />

            <div className="relative w-full max-w-[300px] lg:max-w-[400px] h-[350px] lg:h-[500px] flex items-center justify-center">
              <img
                src="/booster.webp"
                alt="Booster"
                className="h-full w-auto object-contain rotate-[-12deg] drop-shadow-[0_0_80px_rgba(203,255,31,0.15)] transition-transform"
              />
            </div>
          </div>

          <div className="w-full lg:col-span-7 space-y-8 lg:space-y-10 order-2 lg:order-2 text-center lg:text-left">
            <div className="space-y-6">
              <h1 className="text-5xl md:text-6xl lg:text-8xl font-bold text-text-primary tracking-tighter leading-[0.9] lg:leading-[0.85]">
                Elevate Your <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-white to-white/40">
                  Workflow
                </span>
              </h1>
              <p className="text-base lg:text-lg text-text-secondary leading-relaxed max-w-xl mx-auto lg:mx-0">
                This high-performance engine is designed for maximum speed and
                type-safety. Optimized for information density and professional
                dashboard aesthetics.
              </p>
            </div>

            <div className="grid grid-cols-2 md:flex md:flex-wrap gap-8 lg:gap-12 pt-8 border-t border-white/5">
              {[
                { label: "Active Projects", value: "12", suffix: "" },
                { label: "Total Users", value: "2.4", suffix: "k" },
                { label: "Success Rate", value: "94", suffix: "%" },
                { label: "Build Time", value: "10-12", suffix: "s" },
              ].map((stat, i) => (
                <div key={i} className="group">
                  <div className="flex items-baseline justify-center lg:justify-start gap-0.5">
                    <span className="text-2xl lg:text-3xl font-bold text-text-primary">
                      {stat.value}
                    </span>
                    <span className="text-xs lg:text-sm font-bold text-brand">
                      {stat.suffix}
                    </span>
                  </div>
                  <p className="text-[9px] lg:text-[10px] font-bold text-text-dim uppercase tracking-widest mt-1 group-hover:text-text-secondary transition-colors">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="pb-20">
          <div className="flex items-center gap-6 mb-10">
            <h2 className="text-[10px] lg:text-xs font-bold text-text-secondary uppercase tracking-[0.3em] whitespace-nowrap">
              Quick Actions
            </h2>
            <div className="h-px w-full bg-gradient-to-r from-white/10 to-transparent" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link to="/forms">
              <Card className="hover:border-brand/50 transition-colors group cursor-pointer h-full border-white/5 bg-white/[0.02]">
                <div className="flex flex-col h-full">
                  <div className="w-10 h-10 rounded-lg bg-brand/10 flex items-center justify-center text-brand mb-4 group-hover:scale-110 transition-transform">
                    <EditIcon size={20} />
                  </div>
                  <CardTitle className="text-left mb-1">
                    Multi-Step Form
                  </CardTitle>
                  <CardDescription>
                    Test the new React Hook Form + Zod implementation.
                  </CardDescription>
                  <div className="mt-auto pt-4 flex items-center text-xs font-bold text-brand gap-1 opacity-0 lg:group-hover:opacity-100 transition-opacity">
                    Launch Form <ArrowRightIcon size={12} />
                  </div>
                </div>
              </Card>
            </Link>

            <Link to="/tables">
              <Card className="hover:border-brand/50 transition-colors group cursor-pointer h-full border-white/5 bg-white/[0.02]">
                <div className="flex flex-col h-full">
                  <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center text-text-primary mb-4 group-hover:scale-110 transition-transform">
                    <PreviewIcon size={20} />
                  </div>
                  <CardTitle className="text-left mb-1">
                    User Management
                  </CardTitle>
                  <CardDescription>
                    View and manage your organization's user database.
                  </CardDescription>
                  <div className="mt-auto pt-4 flex items-center text-xs font-bold text-text-primary gap-1 opacity-0 lg:group-hover:opacity-100 transition-opacity">
                    View Tables <ArrowRightIcon size={12} />
                  </div>
                </div>
              </Card>
            </Link>

            <Link to="/components">
              <Card className="hover:border-brand/50 transition-colors group cursor-pointer h-full border-white/5 bg-white/[0.02]">
                <div className="flex flex-col h-full">
                  <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center text-text-primary mb-4 group-hover:scale-110 transition-transform">
                    <UploadIcon size={20} />
                  </div>
                  <CardTitle className="text-left mb-1">
                    Component Lab
                  </CardTitle>
                  <CardDescription>
                    Browse the UI library and design system components.
                  </CardDescription>
                  <div className="mt-auto pt-4 flex items-center text-xs font-bold text-text-primary gap-1 opacity-0 lg:group-hover:opacity-100 transition-opacity">
                    Explore UI <ArrowRightIcon size={12} />
                  </div>
                </div>
              </Card>
            </Link>

            <Link to="/about">
              <Card className="hover:border-brand/50 transition-colors group cursor-pointer h-full border-white/5 bg-white/[0.02]">
                <div className="flex flex-col h-full">
                  <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center text-text-secondary mb-4 group-hover:scale-110 transition-transform">
                    <ArrowRightIcon className="rotate-[-45deg]" size={20} />
                  </div>
                  <CardTitle className="text-left mb-1">
                    Documentation
                  </CardTitle>
                  <CardDescription>
                    Learn about the architecture and tech stack.
                  </CardDescription>
                  <div className="mt-auto pt-4 flex items-center text-xs font-bold text-text-primary gap-1 opacity-0 lg:group-hover:opacity-100 transition-opacity">
                    Read Docs <ArrowRightIcon size={12} />
                  </div>
                </div>
              </Card>
            </Link>
          </div>
        </section>
      </div>
    </MainLayout>
  );
}
