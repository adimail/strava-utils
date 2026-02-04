import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { useState } from "react";

export function useCalendar(initialDate: Date = new Date()) {
  const [currentMonth, setCurrentMonth] = useState(initialDate);
  const [selectedDate, setSelectedDate] = useState(initialDate);

  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(currentMonth)),
    end: endOfWeek(endOfMonth(currentMonth)),
  });

  return {
    currentMonth,
    selectedDate,
    days,
    setSelectedDate,
    nextMonth: () => setCurrentMonth(addMonths(currentMonth, 1)),
    prevMonth: () => setCurrentMonth(subMonths(currentMonth, 1)),
    monthLabel: format(currentMonth, "MMMM yyyy"),
  };
}
