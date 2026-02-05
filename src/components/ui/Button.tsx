import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { CheckIcon } from "../icons";
import { Spinner } from "./Spinner";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";
type ButtonState = "default" | "loading" | "success" | "error" | "disabled";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  state?: ButtonState;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  state = "default",
  disabled,
  children,
  className,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || state === "disabled" || state === "loading";

  const base =
    "inline-flex items-center justify-center gap-2 rounded-xl font-bold transition-all duration-150 active:scale-[0.97] focus:outline-none cursor-pointer select-none";

  const sizes: Record<ButtonSize, string> = {
    sm: "h-9 px-3 text-xs",
    md: "h-11 px-5 text-sm",
    lg: "h-14 px-7 text-base",
  };

  const variants: Record<ButtonVariant, string> = {
    primary: "bg-brand text-black hover:bg-brand/80 shadow-sm",
    secondary: "bg-white/5 text-white border border-white/10 hover:bg-white/10",
    ghost: "bg-transparent text-brand hover:bg-brand/10",
    danger: "bg-error text-error-foreground hover:bg-error/70",
  };

  const states: Record<ButtonState, string> = {
    default: "",
    loading: "cursor-wait opacity-80",
    success: "bg-success text-success-foreground",
    error: "bg-error text-error-foreground",
    disabled: "bg-muted text-white/40 border border-border cursor-not-allowed opacity-50",
  };

  return (
    <button
      disabled={isDisabled}
      className={cn(
        base,
        sizes[size],
        variants[variant],
        states[state],
        isDisabled && "pointer-events-none active:scale-100",
        className,
      )}
      {...props}
    >
      {state === "loading" && <Spinner />}
      {state === "success" && <CheckIcon size={14} />}
      {state !== "loading" && state !== "success" && children}
    </button>
  );
}
