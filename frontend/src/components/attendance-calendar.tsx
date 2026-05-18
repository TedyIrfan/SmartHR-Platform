"use client";

import { cn } from "@/lib/utils";

interface CalendarProps {
  month: number; // 0-11
  year: number;
  records: Array<{ date: string; status: string }>;
}

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const DAY_HEADERS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const statusDot: Record<string, string> = {
  present: "bg-emerald-500",
  late: "bg-amber-500",
  absent: "bg-red-400",
};

const statusLabel: Record<string, string> = {
  present: "Hadir",
  late: "Terlambat",
  absent: "Tidak Hadir",
};

function getDaysInMonth(month: number, year: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(month: number, year: number): number {
  return new Date(year, month, 1).getDay();
}

export default function AttendanceCalendar({ month, year, records }: CalendarProps) {
  const daysInMonth = getDaysInMonth(month, year);
  const firstDay = getFirstDayOfMonth(month, year);
  const today = new Date();

  const recordMap = new Map<string, string>();
  records.forEach((r) => recordMap.set(r.date, r.status));

  const days: { day: number; status: string | null; isToday: boolean }[] = [];
  for (let i = 0; i < firstDay; i++) {
    days.push({ day: 0, status: null, isToday: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const isToday =
      d === today.getDate() && month === today.getMonth() && year === today.getFullYear();
    days.push({ day: d, status: recordMap.get(dateStr) || null, isToday });
  }

  return (
    <div>
      <div className="grid grid-cols-7 mb-1">
        {DAY_HEADERS.map((d) => (
          <div key={d} className="text-center text-[11px] font-medium text-slate-400 uppercase tracking-wider py-2">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px bg-slate-100 rounded-xl overflow-hidden border border-slate-200">
        {days.map((d, i) => (
          <div
            key={i}
            className={cn(
              "aspect-square flex flex-col items-center justify-center bg-white p-1",
              d.day === 0 && "cursor-default",
              d.isToday && "ring-1 ring-inset ring-teal-400 bg-teal-50/30"
            )}
          >
            {d.day > 0 && (
              <>
                <span
                  className={cn(
                    "text-xs font-medium",
                    d.isToday
                      ? "text-teal-700"
                      : "text-slate-600"
                  )}
                >
                  {d.day}
                </span>
                {d.status && (
                  <div
                    className={cn(
                      "mt-1 w-2 h-2 rounded-full",
                      statusDot[d.status]
                    )}
                  />
                )}
              </>
            )}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 mt-4 justify-center">
        {Object.entries(statusLabel).map(([key, label]) => (
          <div key={key} className="flex items-center gap-1.5 text-xs text-slate-500">
            <div className={cn("w-2.5 h-2.5 rounded-full", statusDot[key])} />
            {label}
          </div>
        ))}
      </div>
    </div>
  );
}

export { MONTHS };