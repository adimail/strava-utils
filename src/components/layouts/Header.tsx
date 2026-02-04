import { Link } from "@tanstack/react-router";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { MenuIcon } from "../icons";
import { AppLogo } from "../logos";
import { AuthButton } from "../ui";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "../ui/Drawer";

// Constants
export const SCROLL_THRESHOLD = 10;
export const HEADER_HIDE_Y = -120;

export function useHeaderAnimation() {
  const headerRef = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLDivElement>(null);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [isVisible, setIsVisible] = useState(true);
  const [isAtTop, setIsAtTop] = useState(true);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      const delta = currentScrollY - lastScrollY;

      const atTop = currentScrollY < 10;
      setIsAtTop(atTop);

      if (currentScrollY < SCROLL_THRESHOLD) {
        setIsVisible(true);
      } else if (delta > SCROLL_THRESHOLD && isVisible) {
        setIsVisible(false);
      } else if (delta < -SCROLL_THRESHOLD && !isVisible) {
        setIsVisible(true);
      }

      setLastScrollY(currentScrollY);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [lastScrollY, isVisible]);

  useEffect(() => {
    if (!headerRef.current) return;

    gsap.to(headerRef.current, {
      y: isVisible ? 0 : HEADER_HIDE_Y,
      duration: 0.4,
      ease: "power3.out",
    });

    if (isAtTop) {
      gsap.to(headerRef.current, {
        backgroundColor: "rgba(10, 10, 10, 0)",
        backdropFilter: "blur(0px)",
        borderColor: "transparent",
        boxShadow: "0 0 0 rgba(0,0,0,0)",
        duration: 0.4,
      });

      if (nameRef.current) {
        gsap.to(nameRef.current, {
          width: "auto",
          opacity: 1,
          marginRight: 16,
          duration: 0.5,
          ease: "power2.inOut",
        });
      }
    } else {
      gsap.to(headerRef.current, {
        backgroundColor: "rgba(10, 10, 10, 0.8)",
        backdropFilter: "blur(12px)",
        borderColor: "rgba(255, 255, 255, 0.1)",
        boxShadow: "0 10px 30px -10px rgba(0,0,0,0.5)",
        duration: 0.4,
      });

      if (nameRef.current) {
        gsap.to(nameRef.current, {
          width: 0,
          opacity: 0,
          marginRight: 0,
          duration: 0.5,
          ease: "power2.inOut",
        });
      }
    }
  }, [isVisible, isAtTop]);

  return { headerRef, nameRef, isAtTop };
}

export function Header() {
  const [isOpen, setIsOpen] = useState(false);
  const { headerRef, nameRef } = useHeaderAnimation();

  const navLinks = [
    { to: "/", label: "Dashboard" },
    { to: "/tables", label: "Tables" },
    { to: "/components", label: "UI Kit" },
    { to: "/forms", label: "Forms" },
    { to: "/about", label: "About" },
  ];

  return (
    <div className="fixed top-0 left-0 w-full flex justify-center z-50 px-4 pt-4 pointer-events-none">
      <header
        ref={headerRef}
        className="
                    pointer-events-auto
                    flex items-center justify-between
                    px-6 h-14 
                    rounded-full border border-transparent
                    max-w-7xl w-full
                "
      >
        <div className="flex items-center">
          <Link to="/" className="flex items-center group mr-6">
            <div className="transition-transform duration-500 flex-shrink-0">
              <AppLogo className="h-6 w-6" />
            </div>

            <div
              ref={nameRef}
              className="overflow-hidden whitespace-nowrap flex items-center"
            >
              <span className="font-bold tracking-tight text-white ml-2">
                react-boilerplate
              </span>
            </div>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden md:flex gap-6 text-sm font-medium">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="relative text-white/60 hover:text-white transition-colors py-1 group [&.active]:text-white"
              >
                {link.label}
                <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-white transition-all duration-300 group-hover:w-full [.active_&]:w-full" />
              </Link>
            ))}
          </nav>
        </div>

        {/* Right side Actions */}
        <div className="flex items-center gap-4 ml-8">
          <div className="hidden md:block">
            <AuthButton />
          </div>

          {/* Mobile Menu */}
          <div className="md:hidden">
            <Drawer open={isOpen} onOpenChange={setIsOpen}>
              <DrawerTrigger asChild>
                <button className="p-2 text-white/60 hover:text-white transition-colors">
                  <MenuIcon />
                </button>
              </DrawerTrigger>
              <DrawerContent className="px-6 pb-12 border-white/10">
                <DrawerHeader className="px-0 mb-8">
                  <DrawerTitle className="text-left flex items-center gap-2">
                    <AppLogo className="h-5 w-5" />
                    Navigation
                  </DrawerTitle>
                </DrawerHeader>
                <nav className="flex flex-col gap-6">
                  {navLinks.map((link) => (
                    <Link
                      key={link.to}
                      to={link.to}
                      onClick={() => setIsOpen(false)}
                      className="text-4xl font-bold text-white/40 hover:text-white transition-colors [&.active]:text-white tracking-tighter"
                    >
                      {link.label}
                    </Link>
                  ))}
                  <div className="pt-8 mt-4 border-t border-white/5">
                    <AuthButton />
                  </div>
                </nav>
              </DrawerContent>
            </Drawer>
          </div>
        </div>
      </header>
    </div>
  );
}
