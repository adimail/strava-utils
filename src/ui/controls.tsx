import { type ButtonHTMLAttributes, type ReactNode, useEffect, useId, useState } from "react";
import { cn } from "./cn";

export function Button({ variant = "secondary", className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
}) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg px-3.5 text-[13px] font-medium transition-colors duration-150 disabled:opacity-40",
        variant === "primary" && "bg-brand text-black hover:bg-brand-strong",
        variant === "secondary" && "bg-raised text-ink hover:bg-hover",
        variant === "ghost" && "text-soft hover:bg-raised hover:text-ink",
        className,
      )}
      {...props}
    />
  );
}

export function IconButton({ label, className, active, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }) {
  return (
    <button
      type="button" aria-label={label} title={label} aria-pressed={active}
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-soft transition-colors duration-150 hover:bg-raised hover:text-ink disabled:pointer-events-none disabled:opacity-35",
        active && "bg-raised text-brand hover:text-brand", className,
      )}
      {...props}
    />
  );
}

export function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-t border-line px-5 py-5 first:border-t-0">
      <div className="mb-3.5 flex min-h-6 items-center justify-between gap-3">
        <h2 className="text-[13px] font-semibold text-ink">{title}</h2>
        {aside}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  /** Double-click the slider to return to this. */
  reset?: number;
  /** Multiplies the value for display, e.g. 100 for percentages. */
  display?: number;
  hint?: string;
  aside?: ReactNode;
  onChange: (v: number) => void;
}

export function Slider({ label, value, min, max, step, unit = "", reset, display = 1, hint, aside, onChange }: SliderProps) {
  const id = useId();
  const digits = Math.max(0, -Math.floor(Math.log10(step * display) + 1e-9));
  const shown = (value * display).toFixed(digits);
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const v = Number.parseFloat(draft ?? "") / display;
    if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v)));
    setDraft(null);
  };
  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-[13px]">
        <label htmlFor={id} className="text-soft">{label}</label>
        <span className="flex items-center gap-2">
          {aside}
          <span className="flex items-baseline rounded-md bg-raised px-2 py-0.5 tabular-nums focus-within:ring-1 focus-within:ring-brand">
            <input
              aria-label={`${label} value`} inputMode="decimal" value={draft ?? shown}
              style={{ width: `${Math.max(2, (draft ?? shown).length)}ch` }}
              className="bg-transparent text-right outline-none"
              onFocus={(e) => e.target.select()}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => draft !== null && commit()}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
                if (e.key === "Escape") setDraft(null);
              }}
            />
            {unit && <span className="pl-1 text-faint">{unit}</span>}
          </span>
        </span>
      </div>
      <input
        id={id} type="range" className="slider" min={min} max={max} step={step} value={value}
        style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={() => reset !== undefined && onChange(reset)}
      />
      {hint && <p className="text-[12px] text-faint">{hint}</p>}
    </div>
  );
}

export function Segmented<T extends string | number>({ label, value, options, onChange }: {
  label: string; value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-raised p-1">
      <legend className="sr-only">{label}</legend>
      {options.map((o) => (
        <label
          key={o.value} title={o.title}
          className="flex min-h-8 items-center justify-center rounded-md px-1 text-center text-[13px] text-soft transition-colors duration-150 hover:text-ink has-checked:bg-ground has-checked:font-medium has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-brand"
        >
          <input type="radio" name={name} className="sr-only" aria-label={o.title} checked={o.value === value} onChange={() => onChange(o.value)} />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}

export function Switch({ label, hint, checked, disabled, onChange, swatch }: {
  label: string; hint?: string; checked: boolean; disabled?: boolean; swatch?: string; onChange: (v: boolean) => void;
}) {
  return (
    <label className={cn("flex items-center gap-3 text-[13px]", disabled && "pointer-events-none opacity-45")}>
      {swatch && <span className="size-3 shrink-0 rounded-full" style={{ background: swatch }} />}
      <span className="min-w-0 flex-1">
        <span className="block text-soft">{label}</span>
        {hint && <span className="block text-[12px] text-faint">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="relative h-5 w-9 shrink-0 rounded-full bg-line transition-colors duration-150 after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-ink after:transition-transform after:duration-150 peer-checked:bg-brand peer-checked:after:translate-x-4 peer-checked:after:bg-black peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand" />
    </label>
  );
}

/** Commits on blur or Enter, so typing never rebuilds on every letter. */
export function TextField({ label, value, placeholder, maxLength = 60, onCommit, className }: {
  label: string; value: string; placeholder?: string; maxLength?: number; onCommit: (v: string) => void; className?: string;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <input
      aria-label={label} value={draft} placeholder={placeholder} maxLength={maxLength}
      className={cn("h-9 w-full rounded-lg bg-raised px-3 text-[13px] text-ink outline-none placeholder:text-faint focus:ring-1 focus:ring-brand", className)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft !== value && onCommit(draft)}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setDraft(value);
      }}
    />
  );
}
