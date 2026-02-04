import { cn } from "@/lib/utils";
import { type InputHTMLAttributes, forwardRef, useId } from "react";
import { CheckIcon } from "../icons";

interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  error?: boolean;
  errorMessage?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ label, error, errorMessage, className, ...props }, ref) => {
    const id = useId();

    return (
      <label
        htmlFor={id}
        className={cn("flex items-start gap-3 cursor-pointer group", className)}
      >
        <div className="relative flex-shrink-0 mt-0.5">
          <input
            ref={ref}
            id={id}
            type="checkbox"
            className="peer sr-only"
            {...props}
          />
          <div
            className={cn(
              "w-[18px] h-[18px] rounded-[4px] border-2 flex items-center justify-center transition-all duration-200",
              "bg-surface border-border",
              "peer-focus:ring-2 peer-focus:ring-brand/20",
              "group-hover:border-brand-dark",
              "peer-checked:bg-brand peer-checked:border-brand-dark",
              "[&_svg]:opacity-0 peer-checked:[&_svg]:opacity-100",
              error && "border-error bg-error-bg"
            )}
          >
            <CheckIcon
              size={12}
              className="text-black transition-opacity duration-200"
            />
          </div>
        </div>
        <div className="flex flex-col">
          <span
            className={cn(
              "text-sm select-none transition-colors",
              error
                ? "text-error"
                : "text-text-secondary group-hover:text-text-primary"
            )}
          >
            {label}
          </span>
          {errorMessage && (
            <span className="text-[10px] text-error font-medium mt-1">
              {errorMessage}
            </span>
          )}
        </div>
      </label>
    );
  },
);