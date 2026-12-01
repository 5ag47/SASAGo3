// Winter break (January–February) is played as several sub-weeks of week 0 before March.
// Week numbers for the school year stay unchanged: week 0 is winter, week 1 is March.
import { balance } from './balance.js';
import { addDays, weekDate } from './calendar-date.js';

export const WINTER_WEEKS = balance.winter.weeks;

// 0-based winter sub-week. Saves from before winter sub-weeks have no flag and are treated
// as already in the last winter week, so they continue exactly as before.
export function winterIndex(state) {
  if (state.week !== 0) return WINTER_WEEKS - 1;
  const index = state.flags?.winterWeek;
  return Number.isInteger(index) ? Math.min(index, WINTER_WEEKS - 1) : WINTER_WEEKS - 1;
}
export const winterRemaining = (state) => state.week === 0 && winterIndex(state) < WINTER_WEEKS - 1;

// Display date of a winter sub-week: spaced back from the last winter week (just before March).
export function winterDate(index, day = 0) {
  const back = (WINTER_WEEKS - 1 - index) * balance.winter.spacingDays;
  return addDays(weekDate(0, day), -back);
}
export function winterLabel(index) {
  const date = winterDate(index);
  const month = Number(date.slice(5, 7));
  const weekOfMonth = Math.floor((Number(date.slice(8, 10)) - 1) / 7) + 1;
  return `겨울방학 · ${month}월 ${weekOfMonth}주차`;
}
