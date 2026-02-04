import { cn } from "@/lib/utils";
import {
  type InputHTMLAttributes,
  forwardRef,
  useImperativeHandle,
  useRef,
} from "react";

export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(({ className = "", ...props }, ref) => {
  const inputInternalRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => inputInternalRef.current as HTMLInputElement);

  return (
    <input
      ref={inputInternalRef}
      className={cn(
        "flex h-11 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2",
        "font-['Figtree',sans-serif] text-sm text-white outline-none transition-all",
        "placeholder:text-white/20 disabled:cursor-not-allowed disabled:opacity-50",
        "focus:ring-2 focus:ring-brand/20",
        className,
      )}
      {...props}
    />
  );
});
