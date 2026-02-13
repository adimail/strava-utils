import { cn } from "@/lib/utils";

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  className?: string;
}

export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  className,
}: SliderProps) {
  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex justify-between text-[10px] font-bold uppercase">
        <span className="text-white/40">{label}</span>
        <span className="text-brand">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-brand h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
      />
    </div>
  );
}
