import type { ReactNode } from "react";

interface FormItemProps {
    label: string;
    children: ReactNode;
    error?: string;
    hint?: string;
    hasError?: boolean;
    errorId?: string;
}

export function FormItem({
    label,
    children,
    error,
    hint,
    errorId,
}: FormItemProps) {
    return (
        <div className="space-y-1.5 w-full">
            <div className="flex justify-between items-center">
                <label className="text-[11px] font-bold text-white/40 uppercase tracking-widest ml-1">
                    {label}
                </label>
                {hint && (
                    <span className="text-[10px] text-white/20 font-mono">{hint}</span>
                )}
            </div>
            {children}
            {error && (
                <p
                    id={errorId}
                    role="alert"
                    className="text-[10px] text-error font-medium ml-1 animate-in fade-in slide-in-from-top-1"
                >
                    {error}
                </p>
            )}
        </div>
    );
}