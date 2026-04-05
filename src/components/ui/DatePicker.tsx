import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * 日本式日付ピッカー。
 *
 * - 表示フォーマット: YYYY年M月D日
 * - 内部値 (value / onChange): YYYY-MM-DD (ISO)
 * - カレンダーは日曜始まり、日曜は赤、土曜は青
 */
interface DatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

const WEEK_DAYS = ["日", "月", "火", "水", "木", "金", "土"] as const;

function parseIso(iso: string): Date | null {
  if (!iso) return null;
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const [, y, m, d] = match;
  return new Date(Number(y), Number(m) - 1, Number(d));
}

function formatIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatJa(iso: string): string {
  const d = parseIso(iso);
  if (!d) return "";
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getCalendarDays(year: number, month: number): Date[] {
  const firstOfMonth = new Date(year, month, 1);
  const startDayOfWeek = firstOfMonth.getDay(); // 0 = Sunday
  const start = new Date(firstOfMonth);
  start.setDate(start.getDate() - startDayOfWeek);

  const days: Date[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    days.push(d);
  }
  return days;
}

export function DatePicker({
  value,
  onChange,
  id,
  placeholder = "日付を選んでください",
  disabled,
  className,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const selectedDate = useMemo(() => parseIso(value), [value]);
  const today = useMemo(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }, []);

  // カレンダーで表示中の年月
  const [viewYear, setViewYear] = useState<number>(() => {
    const d = selectedDate ?? today;
    return d.getFullYear();
  });
  const [viewMonth, setViewMonth] = useState<number>(() => {
    const d = selectedDate ?? today;
    return d.getMonth();
  });

  // 開いた時に選択日（or 今日）に追従して月を合わせる
  useEffect(() => {
    if (open) {
      const d = selectedDate ?? today;
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // 外側クリック / ESC で閉じる
  useEffect(() => {
    if (!open) return;
    function handleMouseDown(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKey(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const days = useMemo(
    () => getCalendarDays(viewYear, viewMonth),
    [viewYear, viewMonth],
  );

  function goPrevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }
  function goNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }
  function goToday() {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    onChange(formatIso(today));
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleSelect(d: Date) {
    onChange(formatIso(d));
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleTriggerKey(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setOpen((v) => !v);
    }
  }

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={handleTriggerKey}
        className={cn(
          "flex h-10 w-full items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm text-text",
          "hover:bg-sidebar-hover",
          "focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary",
          "disabled:cursor-not-allowed disabled:opacity-60",
          !value && "text-text-muted",
        )}
      >
        <CalendarIcon size={16} className="text-text-muted" />
        <span className="tabular">
          {value ? formatJa(value) : placeholder}
        </span>
      </button>

      {open && (
        <div
          className="absolute left-0 top-full z-50 mt-2 w-72 rounded-xl border border-border bg-surface shadow-cardHover"
          role="dialog"
        >
          {/* ヘッダ: 年月ナビゲーション */}
          <div className="flex items-center justify-between px-3 py-2.5 border-b border-border">
            <button
              type="button"
              onClick={goPrevMonth}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-sidebar-hover"
              aria-label="前の月"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="text-sm font-semibold text-text tabular">
              {viewYear} 年 {viewMonth + 1} 月
            </div>
            <button
              type="button"
              onClick={goNextMonth}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-sidebar-hover"
              aria-label="次の月"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* 曜日ヘッダ */}
          <div className="grid grid-cols-7 gap-px px-2 pt-2">
            {WEEK_DAYS.map((w, i) => (
              <div
                key={w}
                className={cn(
                  "flex h-6 items-center justify-center text-xs font-medium",
                  i === 0 && "text-negative",
                  i === 6 && "text-primary",
                  i > 0 && i < 6 && "text-text-muted",
                )}
              >
                {w}
              </div>
            ))}
          </div>

          {/* 日付グリッド */}
          <div className="grid grid-cols-7 gap-0.5 px-2 pb-2 pt-0.5">
            {days.map((d) => {
              const isCurrentMonth = d.getMonth() === viewMonth;
              const isSelected =
                selectedDate !== null && isSameDay(d, selectedDate);
              const isToday = isSameDay(d, today);
              const dow = d.getDay();
              return (
                <button
                  key={d.toISOString()}
                  type="button"
                  onClick={() => handleSelect(d)}
                  className={cn(
                    "flex h-8 w-full items-center justify-center rounded-md text-xs tabular transition-colors",
                    !isCurrentMonth && "text-text-muted/50",
                    isCurrentMonth && dow === 0 && "text-negative",
                    isCurrentMonth && dow === 6 && "text-primary",
                    isCurrentMonth && dow > 0 && dow < 6 && "text-text",
                    !isSelected && "hover:bg-sidebar-hover",
                    isSelected &&
                      "bg-primary text-white hover:bg-primary-hover font-semibold",
                    isToday &&
                      !isSelected &&
                      "border border-primary font-semibold",
                  )}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>

          {/* フッタ: 今日ボタン */}
          <div className="flex items-center justify-between border-t border-border px-3 py-2">
            <button
              type="button"
              onClick={goToday}
              className="text-xs font-medium text-primary hover:underline"
            >
              今日に戻る
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-text-muted hover:text-text"
            >
              閉じる
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
