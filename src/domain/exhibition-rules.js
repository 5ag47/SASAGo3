// 전시용 체험판 rules, kept free of engine imports so events and admissions can use them.
// The result follows the visitor's stat trend: if their March weeks keep math rising fast
// enough to be ready by the November interview, they pass; otherwise they do not.
import { clamp } from './random.js';

export const EXHIBITION_INTERVIEW_EVENT = 'story_interview_snu';
export const EXHIBITION_INTERVIEW_WEEK = 35;
// The trend needs at least one March week after the prologue.
export const EXHIBITION_FIRST_SLIP_WEEK = 2;
// Growth slows over a long year (fatigue, harder material), so only part of the trend holds.
const TREND_KEEP = 0.6;
export const PASS_PROJECTION = 60;
// Just below the line, a great interview can still carry the visitor.
const BORDER_PROJECTION = 52;
const BORDER_INTERVIEW = 55;
const MIN_INTERVIEW = 30;

// System events the visitor would not understand in a short visit.
const SKIPPED = new Set(['winter_study', 'academy_offer']);
// Fun school moments pulled into the first March week: [week, day].
const SCHEDULE = {
  story_delivery: [1, 1],
  story_blackout: [1, 3],
  story_lobster: [1, 5],
};
// undefined: normal timing. null: never in the exhibition. Otherwise the exhibition timing.
export function exhibitionTiming(state, id) {
  if (!state.flags?.exhibition) return undefined;
  if (SKIPPED.has(id)) return null;
  const at = SCHEDULE[id];
  return at ? { week: at[0], day: at[1] } : undefined;
}

// Math trend over the weeks played since March, projected to the interview week.
export function academicTrend(state) {
  const played = state.history.filter((entry) => entry.week >= 1);
  const now = state.stats.math;
  if (!played.length) return { start: now, now, perWeek: 0, weeks: 0, projected: Math.round(now) };
  const start = played[0].beforeStats.math;
  const perWeek = (now - start) / played.length;
  const remaining = Math.max(0, EXHIBITION_INTERVIEW_WEEK - state.week);
  return {
    start: Math.round(start * 10) / 10,
    now: Math.round(now * 10) / 10,
    perWeek: Math.round(perWeek * 10) / 10,
    weeks: played.length,
    stress: Math.round(state.stats.stress),
    projected: Math.round(clamp(now + perWeek * remaining * TREND_KEEP)),
  };
}

const trendOf = (state) => state.flags.exhibitionTrend ?? academicTrend(state);
const interviewOf = (state) => state.flags[`${EXHIBITION_INTERVIEW_EVENT}_score`] ?? 0;
export function exhibitionPasses(state) {
  const { projected } = trendOf(state),
    score = interviewOf(state);
  if (projected >= PASS_PROJECTION) return score >= MIN_INTERVIEW;
  return projected >= BORDER_PROJECTION && score >= BORDER_INTERVIEW;
}
export function exhibitionReason(state) {
  const { projected } = trendOf(state);
  if (projected < BORDER_PROJECTION) return `이대로면 11월 수학 ${projected} · 학업 부족`;
  if (projected < PASS_PROJECTION) return `11월 수학 ${projected} · 면접으로 뒤집기 실패`;
  return '면접 부족';
}
