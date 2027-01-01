/** Contour rings with a route crossing them. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="13" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="18" cy="14" r="7" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5 23c5 0 5-5 9-6s4 1 6-3" stroke="var(--color-brand)" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="20" cy="14" r="2.25" fill="var(--color-brand)" />
    </svg>
  );
}
