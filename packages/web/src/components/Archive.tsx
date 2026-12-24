import { useEffect, useRef } from "react";
import type { DayStatus } from "@sudoku-race/shared";
import { useT } from "../i18n/index.js";
import { formatDay, formatShortDay, formatTime, formatWeekday } from "../lib/format.js";
import { CalendarIcon } from "./Icons.js";
import { Link } from "./Link.js";

/** Jours montrés dans le bandeau ; les autres sont dans le calendrier. */
const RECENT_DAYS = 14;

/**
 * Bandeau des deux dernières semaines, du plus ancien au plus récent
 * (aujourd'hui à droite), plus le jour affiché s'il est plus ancien ; la
 * puce « Tout » ouvre le calendrier.
 */
export function Archive({ days, today, current }: { days: DayStatus[]; today: string; current: string }) {
  const t = useT();
  const ref = useRef<HTMLOListElement>(null);
  const recent = days.slice(0, RECENT_DAYS);
  const shown = recent.some((d) => d.day === current) ? recent : [...recent, ...days.filter((d) => d.day === current)];
  const list = [...shown].sort((a, b) => a.day.localeCompare(b.day));
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-current="date"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [current, days.length]);
  return (
    <nav className="archive" aria-label={t.archive}>
      <ol ref={ref}>
        {days.length > list.length && (
          <li>
            <Link href="/calendar" className="chip all" title={t.calendarTitle}>
              <CalendarIcon />
              <span className="chip-day">{t.allDays}</span>
            </Link>
          </li>
        )}
        {list.map((d) => {
          const state = d.state === "done" ? t.dayStateDone(formatTime(d.timeMs ?? 0)) : d.state === "started" ? t.dayStateStarted : t.dayStateNew;
          const label = `${formatDay(d.day, t.locale)} · ${t.difficulty[d.difficulty]} · ${state}`;
          return (
            <li key={d.day}>
              <Link
                href={d.day === today ? "/" : `/${d.day}`}
                className={`chip ${d.state} ${d.difficulty}`}
                aria-current={d.day === current ? "date" : undefined}
                aria-label={label}
                title={label}
              >
                <span className="chip-wd">{d.day === today ? t.today : formatWeekday(d.day, t.locale)}</span>
                <span className="chip-day">{formatShortDay(d.day, t.locale)}</span>
                <span className="chip-state" aria-hidden>
                  {d.state === "done" ? formatTime(d.timeMs ?? 0) : d.state === "started" ? "…" : " "}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
