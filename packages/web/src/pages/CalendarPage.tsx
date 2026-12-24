import { useState } from "react";
import { addDays, FIRST_DAY, weekday, type DayStatus } from "@sudoku-race/shared";
import { useT } from "../i18n/index.js";
import { api } from "../lib/api.js";
import { formatDay, formatTime } from "../lib/format.js";
import { useApi } from "../hooks/useApi.js";
import { ChevronIcon } from "../components/Icons.js";
import { Link } from "../components/Link.js";

const monthOf = (day: string) => day.slice(0, 7);
function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}
function daysInMonth(month: string): string[] {
  const out: string[] = [];
  for (let d = `${month}-01`; monthOf(d) === month; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Toutes les grilles, mois par mois : niveau, grilles finies (avec le temps) et commencées. */
export function CalendarPage() {
  const t = useT();
  const days = useApi(() => api.days(), []);
  const today = days.data?.today;
  const [month, setMonth] = useState<string | null>(null);
  const current = month ?? (today ? monthOf(today) : null);

  if (!days.data || !current || !today) {
    return (
      <main className="page narrow-page">
        <h1>{t.calendarTitle}</h1>
        <p className={days.error ? "error" : "muted"}>{days.error ? t.networkError : t.loading}</p>
      </main>
    );
  }
  const byDay = new Map<string, DayStatus>(days.data.days.map((d) => [d.day, d]));
  const list = daysInMonth(current);
  const playable = list.filter((d) => byDay.has(d));
  const done = playable.filter((d) => byDay.get(d)!.state === "done").length;
  const first = monthOf(FIRST_DAY);
  const label = new Intl.DateTimeFormat(t.locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${current}-01T00:00:00Z`));

  return (
    <main className="page narrow-page calendar-page">
      <h1>{t.calendarTitle}</h1>
      <section className="card">
        <div className="month-head">
          <button type="button" className="icon-btn subtle" onClick={() => setMonth(shiftMonth(current, -1))} disabled={current <= first} aria-label={t.calendarPrev}>
            <ChevronIcon dir="left" />
          </button>
          <div className="month-title">
            <h2>{label}</h2>
            <span className="muted small">{t.calendarMonthDone(done, playable.length)}</span>
          </div>
          <button type="button" className="icon-btn subtle" onClick={() => setMonth(shiftMonth(current, 1))} disabled={current >= monthOf(today)} aria-label={t.calendarNext}>
            <ChevronIcon dir="right" />
          </button>
        </div>
        <ol className="month" role="list">
          {t.weekdaysShort.map((w, i) => (
            <li key={`h${i}`} className="month-wd" aria-hidden>
              {w}
            </li>
          ))}
          {Array.from({ length: weekday(list[0]!) }, (_, i) => (
            <li key={`b${i}`} aria-hidden />
          ))}
          {list.map((d) => {
            const s = byDay.get(d);
            const n = Number(d.slice(8));
            if (!s) {
              return (
                <li key={d} className="month-day off" aria-hidden>
                  <span className="md-num">{n}</span>
                </li>
              );
            }
            const state = s.state === "done" ? t.dayStateDone(formatTime(s.timeMs ?? 0)) : s.state === "started" ? t.dayStateStarted : t.dayStateNew;
            return (
              <li key={d}>
                <Link
                  href={d === today ? "/" : `/${d}`}
                  className={`month-day ${s.state} ${s.difficulty}${d === today ? " today" : ""}`}
                  aria-label={`${formatDay(d, t.locale)} · ${t.difficulty[s.difficulty]} · ${state}`}
                  title={`${t.difficulty[s.difficulty]} · ${state}`}
                >
                  <span className="md-num">{n}</span>
                  <span className="md-state" aria-hidden>
                    {s.state === "done" ? formatTime(s.timeMs ?? 0) : s.state === "started" ? "…" : ""}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
        <p className="muted small">{t.calendarLegend}</p>
      </section>
    </main>
  );
}
