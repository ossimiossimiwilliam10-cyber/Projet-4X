import { describe, expect, it } from 'vitest';
import { ageOn, dailyChance, dateOf, isFirstOfMonth, nextBoundary } from './calendar';
import { DAYS_PER_YEAR, START_YEAR } from './rules/calendar';

describe('le calendrier', () => {
  it('donne la date de chaque jour, le jour 0 étant le premier du premier mois', () => {
    expect(dateOf(0)).toEqual({ year: START_YEAR, month: 1, dayOfMonth: 1, season: 'spring' });
    expect(dateOf(29)).toEqual({ year: START_YEAR, month: 1, dayOfMonth: 30, season: 'spring' });
    expect(dateOf(30)).toEqual({ year: START_YEAR, month: 2, dayOfMonth: 1, season: 'spring' });
    expect(dateOf(359)).toEqual({ year: START_YEAR, month: 12, dayOfMonth: 30, season: 'winter' });
    expect(dateOf(360)).toEqual({ year: START_YEAR + 1, month: 1, dayOfMonth: 1, season: 'spring' });
  });

  it('compte les jours d’avant la partie dans les années d’avant', () => {
    expect(dateOf(-1)).toEqual({ year: START_YEAR - 1, month: 12, dayOfMonth: 30, season: 'winter' });
    expect(dateOf(-360)).toEqual({ year: START_YEAR - 1, month: 1, dayOfMonth: 1, season: 'spring' });
  });

  it('compte l’âge en années entières, même pour les personnes nées avant la partie', () => {
    expect(ageOn(0, 0)).toBe(0);
    expect(ageOn(0, 359)).toBe(0);
    expect(ageOn(0, 360)).toBe(1);
    expect(ageOn(-18 * DAYS_PER_YEAR, 0)).toBe(18);
    expect(ageOn(-18 * DAYS_PER_YEAR + 1, 0)).toBe(17);
  });

  it('trouve la prochaine limite de semaine, de mois, de saison et d’année', () => {
    expect(nextBoundary(0, 'week')).toBe(7);
    expect(nextBoundary(6, 'week')).toBe(7);
    expect(nextBoundary(7, 'week')).toBe(14);
    expect(nextBoundary(0, 'month')).toBe(30);
    expect(nextBoundary(45, 'season')).toBe(90);
    expect(nextBoundary(359, 'year')).toBe(360);
    expect(nextBoundary(360, 'year')).toBe(720);
    expect(nextBoundary(-5, 'month')).toBe(0);
  });

  it('reconnaît le premier jour d’un mois', () => {
    expect(isFirstOfMonth(0)).toBe(true);
    expect(isFirstOfMonth(30)).toBe(true);
    expect(isFirstOfMonth(31)).toBe(false);
    expect(isFirstOfMonth(-30)).toBe(true);
  });

  it('change un taux par an en chance par jour, qui redonne le taux sur une année', () => {
    const daily = dailyChance(0.5);
    expect(1 - (1 - daily) ** DAYS_PER_YEAR).toBeCloseTo(1 - Math.exp(-0.5), 10);
    expect(dailyChance(0)).toBe(0);
  });
});
