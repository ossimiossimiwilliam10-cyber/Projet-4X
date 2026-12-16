import type { Season } from '../contract';

/**
 * The calendar of the world: twelve months of thirty days, 360 days a year, the year beginning in
 * spring. Day 0 is the first day of the first month of START_YEAR. The month names are the
 * screen's (src/ui/lifeLabels.ts): the engine only counts.
 */
export const DAYS_PER_MONTH = 30;
export const MONTHS_PER_YEAR = 12;
export const DAYS_PER_YEAR = DAYS_PER_MONTH * MONTHS_PER_YEAR;
/** Fast-forward's shortest span. Weeks run from day 0, every seven days. */
export const DAYS_PER_WEEK = 7;
/** The year of day 0. */
export const START_YEAR = 412;

/** The season of each month, from the first. */
export const MONTH_SEASONS: readonly Season[] = [
  'spring', 'spring', 'spring',
  'summer', 'summer', 'summer',
  'autumn', 'autumn', 'autumn',
  'winter', 'winter', 'winter',
];
