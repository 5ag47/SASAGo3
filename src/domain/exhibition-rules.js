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
// undefined: normal timing. null: never in the exhibition.
export function exhibitionTiming(state, id) {
  if (!state.flags?.exhibition) return undefined;
  return SKIPPED.has(id) ? null : undefined;
}

// "이대로 하면": a pace that ends the week worn out cannot be kept up for a year.
// Ending the week 피로 or 번아웃 means the same plan collapses the next week (measured:
// a crammed week leaves health ~40 and stress 75+, the next one ends in the 보건실), so
// the visitor's math stops growing. A little strain only slows it.
const KEEP_BY_STRAIN = [1, 0.5, 0, 0];
export function conditionKeep(state) {
  const last = state.history.at(-1)?.week;
  if (state.flags.exhibitionCollapsed !== undefined && state.flags.exhibitionCollapsed === last)
    return { keep: 0, condition: 'collapsed' };
  const stage = state.fatigue ?? 0;
  return {
    keep: KEEP_BY_STRAIN[stage] ?? 1,
    condition: ['good', 'strain', 'tired', 'burnout'][stage],
  };
}

// Math trend over the weeks played since March, projected to the interview week.
export function academicTrend(state) {
  const played = state.history.filter((entry) => entry.week >= 1);
  const now = state.stats.math;
  const { keep, condition } = conditionKeep(state);
  if (!played.length)
    return { start: now, now, perWeek: 0, weeks: 0, keep, condition, projected: Math.round(now) };
  const start = played[0].beforeStats.math;
  const perWeek = (now - start) / played.length;
  const remaining = Math.max(0, EXHIBITION_INTERVIEW_WEEK - state.week);
  return {
    start: Math.round(start * 10) / 10,
    now: Math.round(now * 10) / 10,
    perWeek: Math.round(perWeek * 10) / 10,
    weeks: played.length,
    stress: Math.round(state.stats.stress),
    keep,
    condition,
    // A falling trend keeps falling; only growth is held back by a worn-out body.
    projected: Math.round(clamp(now + perWeek * remaining * TREND_KEEP * (perWeek > 0 ? keep : 1))),
  };
}

const trendOf = (state) => state.flags.exhibitionTrend ?? academicTrend(state);
const interviewOf = (state) => state.flags[`${EXHIBITION_INTERVIEW_EVENT}_score`] ?? 0;
export function exhibitionPasses(state) {
  const { projected, keep = 1 } = trendOf(state),
    score = interviewOf(state);
  if (projected >= PASS_PROJECTION) return score >= MIN_INTERVIEW;
  // A great interview cannot rescue a body that has already given out.
  return keep > 0 && projected >= BORDER_PROJECTION && score >= BORDER_INTERVIEW;
}
// The other schools a visitor can apply to at the 9월 원서 step. They follow the same "이대로
//하면" projection with lower bars: 카이스트 also weighs the interview (the SNU one stands in for
// it), 연세대 논술 needs no interview.
export const EXHIBITION_APPLY_EVENTS = [
  'story_apply_snu',
  'story_apply_yonsei',
  'story_apply_kaist',
];
const OTHER_SCHOOLS = {
  kaist: { projection: 55, interview: 40 },
  yonsei: { projection: 50, interview: 0 },
};
export function exhibitionSchoolPasses(state, school) {
  if (school === 'snu') return exhibitionPasses(state);
  const rule = OTHER_SCHOOLS[school];
  return trendOf(state).projected >= rule.projection && interviewOf(state) >= rule.interview;
}
export function exhibitionSchoolReason(state, school) {
  if (school === 'snu') return exhibitionReason(state);
  const { projected, condition } = trendOf(state),
    rule = OTHER_SCHOOLS[school];
  if (projected >= rule.projection) return '면접 부족';
  if (condition === 'collapsed') return '공부만 하다 쓰러짐 · 이대로면 1년을 못 버팀';
  if (condition === 'burnout') return '번아웃 · 이대로면 실력이 더 오르지 않음';
  if (condition === 'tired') return '피로 누적 · 이대로면 곧 쓰러짐';
  return `이대로면 11월 수학 ${projected} · 학업 부족`;
}
export function exhibitionReason(state) {
  const { projected, condition } = trendOf(state);
  if (projected < PASS_PROJECTION && condition === 'collapsed')
    return '공부만 하다 쓰러짐 · 이대로면 1년을 못 버팀';
  if (projected < PASS_PROJECTION && condition === 'burnout')
    return '번아웃 · 이대로면 실력이 더 오르지 않음';
  if (projected < PASS_PROJECTION && condition === 'tired') return '피로 누적 · 이대로면 곧 쓰러짐';
  if (projected < BORDER_PROJECTION) return `이대로면 11월 수학 ${projected} · 학업 부족`;
  if (projected < PASS_PROJECTION) return `11월 수학 ${projected} · 면접으로 뒤집기 실패`;
  return '면접 부족';
}
