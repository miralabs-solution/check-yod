"use client";

import * as React from "react";
import { CalendarIcon, Clock } from "lucide-react";
import { formatEventDate } from "@nab-toh/core";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Calendar } from "./calendar";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

interface DateTimePickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
}

function parseIsoDateTime(value: string): { date?: Date; time: string } {
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!match) {
    return { date: undefined, time: "18:00" };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const time = match[4] && match[5] ? `${match[4]}:${match[5]}` : "18:00";
  return {
    date: new Date(year, month - 1, day),
    time,
  };
}

function toIsoDateTime(date: Date, time: string): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const safeTime = /^\d{2}:\d{2}$/.test(time) ? time : "18:00";
  return `${yyyy}-${mm}-${dd}T${safeTime}`;
}

export function DateTimePicker({
  value,
  onChange,
  placeholder = "เลือกวันที่และเวลาจัดงาน",
  disabled,
  id,
}: DateTimePickerProps) {
  const [open, setOpen] = React.useState(false);
  const parsed = React.useMemo(() => parseIsoDateTime(value), [value]);
  const [time, setTime] = React.useState(parsed.time);

  React.useEffect(() => {
    setTime(parsed.time);
  }, [parsed.time]);

  function handleSelectDate(day: Date | undefined) {
    if (!day) return;
    onChange(toIsoDateTime(day, time));
  }

  function handleTimeChange(nextTime: string) {
    setTime(nextTime);
    if (parsed.date) {
      onChange(toIsoDateTime(parsed.date, nextTime));
    }
  }

  const displayLabel = value ? formatEventDate(value) : "";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            "h-10 w-full justify-start text-left font-normal",
            !displayLabel && "text-muted-foreground"
          )}
        >
          <CalendarIcon className="h-4 w-4 text-slate-500" />
          <span className="truncate">{displayLabel || placeholder}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={parsed.date}
          onSelect={handleSelectDate}
          defaultMonth={parsed.date}
        />
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            เวลาเริ่มงาน
          </label>
          <div className="flex items-center gap-2">
            <input
              type="time"
              value={time}
              onChange={(e) => handleTimeChange(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-sm font-medium text-slate-900 outline-none focus:border-emerald-600"
            />
            <Button
              type="button"
              size="sm"
              onClick={() => setOpen(false)}
              disabled={!parsed.date}
            >
              ตกลง
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
