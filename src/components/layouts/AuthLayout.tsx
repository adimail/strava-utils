import { Link } from "@tanstack/react-router";
import { type ReactNode, useRef } from "react";

interface AuthLayoutProps {
  children: ReactNode;
  currentStep?: number;
  showSteps?: boolean;
}

export function AuthLayout({
  children,
  currentStep = 1,
  showSteps = true,
}: AuthLayoutProps) {
  const leftSideRef = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={leftSideRef}
      className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-black text-white overflow-hidden"
    >
      <div className="hidden lg:flex flex-col justify-between p-16 relative overflow-hidden border-r border-white/5">
        <div className="absolute inset-0 z-0 bg-gradient-to-br from-[#2d2d06] via-[#3d3d0a] to-black" />
        <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-[#fde047]/10 blur-[120px] rounded-full z-0" />

        <div className="relative z-10">
          <h1 className="auth-content text-5xl font-bold leading-[1.1] tracking-tight">
            Get Started <br /> with Us
          </h1>
          <p className="auth-content mt-6 text-white/50 max-w-xs text-sm leading-relaxed">
            Complete these easy steps to register your account and join our
            community.
          </p>
        </div>

        <div className="relative z-20 flex gap-4">
          <Link to="/">Go Back Home</Link>
        </div>
      </div>

      <div className="flex items-center justify-center p-8 lg:p-12 bg-black form-side">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}

function StepCard({
  number,
  title,
  active = false,
}: { number: string; title: string; active?: boolean }) {
  return (
    <div
      className={`step-card flex-1 p-5 rounded-2xl transition-all duration-500 border ${active
          ? "bg-brand text-brand-foreground scale-105 shadow-[0_20px_40px_rgba(0,0,0,0.3)] border-brand"
          : "bg-surface text-text-secondary border-border"
        }`}
    >
      <div
        className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold mb-4 ${active ? "bg-black text-brand" : "bg-muted"
          }`}
      >
        {number}
      </div>
      <p className="text-[13px] font-semibold leading-tight">{title}</p>
    </div>
  );
}
