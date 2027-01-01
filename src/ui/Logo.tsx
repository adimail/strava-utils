/** Contour rings with a route crossing them. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path d="M16 4c7 0 12 4 12 11s-5 13-12 13S4 23 4 16 9 4 16 4Z" stroke="currentColor" strokeWidth="2" opacity=".35" />
      <path d="M17 9c4 0 7 2.5 7 6.5S21 23 16.5 23 9 20 9 16s4-7 8-7Z" stroke="currentColor" strokeWidth="2" opacity=".65" />
      <path d="M5 25c4-1 5-5 8-6s4 1 6-2 2-7 8-10" stroke="var(--color-brand)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
