import { useCalendar } from "@/hooks/useCalendar";
import { cn } from "@/lib/utils";
import { format, isSameDay, isSameMonth } from "date-fns";
import { ArrowLeftIcon, ArrowRightIcon } from "../icons";

export function Calendar() {
  const {
    days,
    currentMonth,
    selectedDate,
    setSelectedDate,
    nextMonth,
    prevMonth,
    monthLabel,
  } = useCalendar();

  return (
    <div className="p-4 bg-surface border border-border rounded-xl w-full">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-text-primary font-semibold">{monthLabel}</h2>
        <div className="flex gap-2">
          <button onClick={prevMonth} className="p-2 hover:bg-muted rounded-lg">
            <ArrowLeftIcon />
          </button>
          <button onClick={nextMonth} className="p-2 hover:bg-muted rounded-lg">
            <ArrowRightIcon />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((day, idx) => (
          <button
            key={idx}
            onClick={() => setSelectedDate(day)}
            className={cn(
              "h-10 rounded-lg text-sm transition-all",
              !isSameMonth(day, currentMonth) && "text-text-dim",
              isSameDay(day, selectedDate)
                ? "bg-brand text-black font-bold"
                : "hover:bg-muted",
            )}
          >
            {format(day, "d")}
          </button>
        ))}
      </div>
    </div>
  );
}
