// 전시용 체험판 (2026-12 plan report): play the start and a few fun events, then a time-slip
// button jumps to the final SNU interview and, after it, straight to the results and ending.
// The result follows the visitor's stat trend (exhibition-rules.js): the jump plays the year
// out at that pace. Pure rules over the state; the UI only sends `time_slip`.
import { events, LAST_WEEK } from './catalog.js';
import {
  academicTrend,
  EXHIBITION_APPLY_EVENTS,
  EXHIBITION_FIRST_SLIP_WEEK,
  EXHIBITION_INTERVIEW_EVENT,
  EXHIBITION_INTERVIEW_WEEK,
} from './exhibition-rules.js';
import { beginWeek } from './events.js';
import { finalCampaignResults } from './campaign-outcomes.js';
import { secondSemesterCourses } from './enrollment.js';
import { enrollCourses } from './course-progress.js';
import { emptyPlan } from './auto-plan.js';
import { notice } from './notifications.js';
import { announceChapters } from './story.js';
import { requireRule } from './errors.js';

export { EXHIBITION_INTERVIEW_WEEK };
// 9월 원서 시즌: the visitor writes their own applications before the interview.
export const EXHIBITION_APPLY_WEEK = 25;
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
  if (state.week >= EXHIBITION_FIRST_SLIP_WEEK && state.week < EXHIBITION_APPLY_WEEK)
    return 'applications';
  if (state.week >= EXHIBITION_APPLY_WEEK && state.week < EXHIBITION_INTERVIEW_WEEK)
    return state.pending.some((id) => EXHIBITION_APPLY_EVENTS.includes(id)) ? null : 'interview';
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

// The months in between pass at the visitor's own pace: the March trend is fixed here.
function passMonths(state) {
  if (state.flags.exhibitionTrend) return;
  const trend = academicTrend(state);
  state.flags.exhibitionTrend = trend;
  state.stats.math = trend.projected;
  state.courses = secondSemesterCourses(state.major, state.electives);
  enrollCourses(state);
}
function slipToApplications(state) {
  passMonths(state);
  // Only the department choices: no 지원 전략 card and no 자소서·원서 tasks in a short visit.
  skipEventsBefore(state, EXHIBITION_APPLY_WEEK + 1, EXHIBITION_APPLY_EVENTS);
  state.pending = [];
  closeTasks(state);
  state.week = EXHIBITION_APPLY_WEEK;
  beginWeek(state);
  state.pending = state.pending.filter((id) => EXHIBITION_APPLY_EVENTS.includes(id));
  closeTasks(state);
  state.plan = emptyPlan(state);
  notice(
    state,
    '타임슬립!',
    '9월, 원서 접수 시즌이 왔다. 지원할 학교와 학과를 골라 보자.',
    'event',
  );
}
function slipToInterview(state) {
  passMonths(state);
  // Old saves that slipped straight from March: apply to the major's department.
  state.campaign.applications.snu ??= DEPARTMENT[state.major];
  // Every visitor gets to play the interview; the interview and the stat trend decide the result.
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
  if (stage === 'applications') slipToApplications(state);
  else if (stage === 'interview') slipToInterview(state);
  else slipToResults(state);
  return state;
}
