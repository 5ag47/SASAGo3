// 1·2학년 학점, dealt when a new game starts (2026-12 feedback: usually above 4.0).
// The player may roll again or type their own; the engine only checks the range.
export const PRIOR_GPA_MIN = 0;
export const PRIOR_GPA_MAX = 4.3;
const ROLL_FLOOR = 3.9;
const ROLL_SPAN = 0.4;
// Mean of three draws leans to the middle: about 4.1, and below 4.0 only now and then.
export function rollPriorGpa(random = Math.random) {
  const roll = (random() + random() + random()) / 3;
  return Math.round((ROLL_FLOOR + roll * ROLL_SPAN) * 100) / 100;
}
export const validPriorGpa = (value) =>
  Number.isFinite(value) && value >= PRIOR_GPA_MIN && value <= PRIOR_GPA_MAX;
