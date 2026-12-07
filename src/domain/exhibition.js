// 전시용 체험판 (2026-12 plan report): play the start and a few fun events, then a time-slip
// button jumps to the final SNU interview and, after it, straight to the results and ending.
// The result follows how the visitor played: lots of math study → almost always accepted,
// lots of games → almost always not. Pure rules over the state; the UI only sends `time_slip`.
import { events, LAST_WEEK } from './catalog.js';
import { EXHIBITION_INTERVIEW_EVENT, playStyle } from './exhibition-rules.js';
import { beginWeek } from './events.js';
import { finalCampaignResults } from './campaign-outcomes.js';
import { secondSemesterCourses } from './enrollment.js';
import { enrollCourses } from './course-progress.js';
import { emptyPlan } from './auto-plan.js';
import { notice } from './notifications.js';
import { announceChapters } from './story.js';
import { clamp } from './random.js';
import { requireRule } from './errors.js';

export const EXHIBITION_INTERVIEW_WEEK = 35;
const INTERVIEW_EVENT = EXHIBITION_INTERVIEW_EVENT;
const DEPARTMENT = {
  math: '수리과학부',
  physics: '물리천문학부',
  chemistry: '화학부',
  biology: '생명과학부',
  information: '컴퓨터공학부',
};
// Which jump the button makes right now, or null when there is none.
export function timeSlipStage(state) {
  if (!state.flags.exhibition || state.ending || state.weekRun) return null;
  if (state.week >= 1 && state.week < EXHIBITION_INTERVIEW_WEEK) return 'interview';
  if (
    state.week >= EXHIBITION_INTERVIEW_WEEK &&
    state.week <= LAST_WEEK &&
    !state.pending.includes(INTERVIEW_EVENT)
  )
    return 'results';
  return null;
}

// Events skipped by the jump are marked delivered so they never fire late.
function skipEventsBefore(state, week, keep = []) {
  state.flags.eventDeliveries ??= {};
  for (const [id, event] of Object.entries(events))
    if (event.week < week && !keep.includes(id)) state.flags.eventDeliveries[id] = true;
}
function closeTasks(state) {
  for (const task of Object.values(state.tasks))
    if (task.status === 'active') task.status = 'expired';
}

function slipToInterview(state) {
  const style = playStyle(state);
  state.flags.exhibitionStyle = style;
  const s = state.stats;
  if (style === 'math') s.math = Math.max(s.math, 72);
  else if (style === 'balanced') s.math = Math.max(s.math, 62);
  else {
    s.math = Math.min(s.math, 48);
    s.stress = clamp(s.stress + 15);
  }
  state.courses = secondSemesterCourses(state.major, state.electives);
  enrollCourses(state);
  state.campaign.applications.snu = DEPARTMENT[state.major];
  // Every visitor gets to play the interview; the interview and play style decide the result.
  state.flags.hannah_first_round_snu = true;
  skipEventsBefore(state, EXHIBITION_INTERVIEW_WEEK + 1, [INTERVIEW_EVENT]);
  state.pending = [];
  closeTasks(state);
  state.week = EXHIBITION_INTERVIEW_WEEK;
  beginWeek(state);
  if (!state.pending.includes(INTERVIEW_EVENT)) {
    state.flags.eventDeliveries[INTERVIEW_EVENT] = true;
    state.pending.unshift(INTERVIEW_EVENT);
  }
  state.plan = emptyPlan(state);
  notice(state, '타임슬립!', '11월, 서울대 면접 날로 시간이 흘렀다.', 'event');
}
function slipToResults(state) {
  skipEventsBefore(state, LAST_WEEK + 1);
  state.pending = [];
  closeTasks(state);
  state.week = LAST_WEEK + 1;
  finalCampaignResults(state);
  announceChapters(state);
}

export function timeSlip(state) {
  const stage = timeSlipStage(state);
  requireRule(stage, 'TIME_SLIP_LOCKED', '지금은 타임슬립할 수 없어요.');
  if (stage === 'interview') slipToInterview(state);
  else slipToResults(state);
  return state;
}
