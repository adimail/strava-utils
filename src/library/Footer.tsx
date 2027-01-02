import { Link } from "@tanstack/react-router";
import { Logo } from "@/ui/Logo";

export function Footer() {
  const link = "transition-colors hover:text-ink";
  return (
    <footer className="mx-auto mt-4 w-full max-w-[1240px] px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-8">
      <div className="flex flex-col gap-6 border-t border-line pt-8 text-[13px] text-faint sm:flex-row sm:items-start sm:justify-between">
        <Link to="/" className="flex items-center gap-2 text-[14px] text-soft hover:text-ink"><Logo className="size-5" /> Topographer</Link>
        <p className="max-w-[62ch]">Maps from OpenStreetMap contributors, terrain from Mapzen. Topographer is not affiliated with any of the apps it reads files from.</p>
        <nav className="flex gap-5" aria-label="Footer">
          <Link to="/about" className={link}>How it works</Link>
          <a href="https://github.com/adimail/strava-utils" target="_blank" rel="noreferrer" className={link}>Source</a>
        </nav>
      </div>
    </footer>
  );
}
