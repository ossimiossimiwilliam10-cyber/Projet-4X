import type { CalendarDate, Span } from './contract';
import { DAYS_PER_MONTH, DAYS_PER_WEEK, DAYS_PER_YEAR, MONTH_SEASONS, START_YEAR } from './rules/calendar';

function floorDiv(a: number, b: number): number {
  return Math.floor(a / b);
}

/** The calendar date of a day (negative days are before the game began). */
export function dateOf(day: number): CalendarDate {
  const yearIndex = floorDiv(day, DAYS_PER_YEAR);
  const dayOfYear = day - yearIndex * DAYS_PER_YEAR;
  const monthIndex = floorDiv(dayOfYear, DAYS_PER_MONTH);
  return {
    year: START_YEAR + yearIndex,
    month: monthIndex + 1,
    dayOfMonth: dayOfYear - monthIndex * DAYS_PER_MONTH + 1,
    season: MONTH_SEASONS[monthIndex] ?? 'spring',
  };
}

/** Whole years lived on `day` by someone born on `birthDay` (0 for a newborn). */
export function ageOn(birthDay: number, day: number): number {
  return floorDiv(day - birthDay, DAYS_PER_YEAR);
}

/** The exact age in years, with its fraction, for the rates that change with age. */
export function exactAgeOn(birthDay: number, day: number): number {
  return (day - birthDay) / DAYS_PER_YEAR;
}

const SPAN_DAYS: Readonly<Record<Span, number>> = {
  week: DAYS_PER_WEEK,
  month: DAYS_PER_MONTH,
  season: 3 * DAYS_PER_MONTH,
  year: DAYS_PER_YEAR,
};

/** The first day after `day` that begins a new week, month, season or year. */
export function nextBoundary(day: number, span: Span): number {
  const length = SPAN_DAYS[span];
  return (floorDiv(day, length) + 1) * length;
}

/** True on the first day of a month: the monthly rules (skills, renown, notables) run then. */
export function isFirstOfMonth(day: number): boolean {
  return day - floorDiv(day, DAYS_PER_MONTH) * DAYS_PER_MONTH === 0;
}

/** The chance that something with yearly rate `rate` happens on a given day. */
export function dailyChance(rate: number): number {
  return 1 - Math.exp(-rate / DAYS_PER_YEAR);
}
