export function AppLogo({ className = "" }: { className?: string }) {
  return (
    <img src="/web-app-manifest-512x512.png" className={`  ${className}`} />
  );
}
