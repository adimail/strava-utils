import { Link } from "@tanstack/react-router";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef } from "react";
import { AppLogo } from "../logos";

gsap.registerPlugin(ScrollTrigger);

export function Footer() {
  const footerRef = useRef<HTMLElement>(null);
  const bigTextRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        bigTextRef.current,
        {
          y: 100,
          opacity: 0,
        },
        {
          y: 0,
          opacity: 1,
          duration: 1,
          ease: "power4.out",
          scrollTrigger: {
            trigger: footerRef.current,
            start: "top bottom-=100",
          },
        },
      );

      gsap.from(".footer-link-col", {
        opacity: 0,
        y: 20,
        stagger: 0.1,
        duration: 0.8,
        ease: "power3.out",
        scrollTrigger: {
          trigger: footerRef.current,
          start: "top bottom-=50",
        },
      });
    }, footerRef);

    return () => ctx.revert();
  }, []);

  const navLinks = [
    { to: "/", label: "Dashboard" },
    { to: "/tables", label: "Tables" },
    { to: "/components", label: "UI Kit" },
    { to: "/forms", label: "Forms" },
    { to: "/about", label: "About" },
  ];

  return (
    <footer
      ref={footerRef}
      className="relative border-t border-white/5 bg-background pt-24 pb-12 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-6 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 mb-24">
          <div className="md:col-span-4 footer-link-col">
            <Link to="/" className="flex items-center gap-2 mb-6">
              <AppLogo className="h-6 w-6" />
              <span className="font-bold tracking-tight text-xl">react-boilerplate</span>
            </Link>
            <p className="text-text-secondary text-sm leading-relaxed max-w-xs">
              A high-performance boilerplate engineered for speed, type-safety,
              and clarity.
            </p>
          </div>

          <div className="md:col-span-2 footer-link-col">
            <h4 className="text-[10px] font-bold text-brand uppercase tracking-[0.2em] mb-6">
              Navigation
            </h4>
            <ul className="space-y-4">
              {navLinks.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="text-sm text-text-secondary hover:text-white transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3 footer-link-col">
            <h4 className="text-[10px] font-bold text-brand uppercase tracking-[0.2em] mb-6">
              Socials
            </h4>
            <ul className="space-y-4">
              <li>
                <a
                  href="#"
                  className="text-sm text-text-secondary hover:text-white transition-colors"
                >
                  Twitter / X
                </a>
              </li>
              <li>
                <a
                  href="#"
                  className="text-sm text-text-secondary hover:text-white transition-colors"
                >
                  GitHub Repository
                </a>
              </li>
              <li>
                <a
                  href="#"
                  className="text-sm text-text-secondary hover:text-white transition-colors"
                >
                  Discord Community
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 footer-link-col">
            <h4 className="text-[10px] font-bold text-brand uppercase tracking-[0.2em] mb-6">
              Newsletter
            </h4>
            <div className="relative group">
              <input
                type="email"
                placeholder="Email address"
                className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-sm outline-none focus:border-brand/50 transition-all"
              />
              <button className="absolute right-2 top-2 bottom-2 px-3 bg-brand text-black rounded-lg text-xs font-bold hover:bg-brand/80 transition-all">
                Join
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-center gap-6 pt-12 border-t border-white/5 footer-link-col">
          <p className="text-text-dim text-[10px] font-bold uppercase tracking-widest">
            © {new Date().getFullYear()} react-boilerplate UI. ALL RIGHTS RESERVED.
          </p>
          <div className="flex gap-8">
            <a
              href="#"
              className="text-[10px] font-bold text-text-dim hover:text-white transition-colors uppercase tracking-widest"
            >
              Privacy Policy
            </a>
            <a
              href="#"
              className="text-[10px] font-bold text-text-dim hover:text-white transition-colors uppercase tracking-widest"
            >
              Terms of Service
            </a>
          </div>
        </div>
      </div>

      <div className="mt-12 select-none pointer-events-none">
        <h2
          ref={bigTextRef}
          className="text-[15vw] lg:text-[20vw] font-bold text-white/[0.02] leading-none tracking-tighter text-center whitespace-nowrap"
        >
          react-boilerplate
        </h2>
      </div>

      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[50%] h-[300px] bg-brand/5 blur-[120px] rounded-full pointer-events-none" />
    </footer>
  );
}