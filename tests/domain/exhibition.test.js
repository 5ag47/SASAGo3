import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, transition } from '../../src/domain/engine.js';
import { courses, studyCourses } from '../../src/domain/catalog.js';
import { academicTrend, PASS_PROJECTION } from '../../src/domain/exhibition-rules.js';
import { timeSlipStage } from '../../src/domain/exhibition.js';
import { finalOutcome } from '../../src/domain/campaign-outcomes.js';
import { WINTER_WEEKS } from '../../src/domain/winter.js';
import { EVENT_POOL } from '../../src/domain/events.js';

const profile = (exhibition) => ({
  name: '전시',
  character: 'girl',
  role: 'steady',
  major: 'math',
  exhibition,
});
// One played week with every free slot on the given activity, finished in one go.
function playWeek(state, slot) {
  state = transition(state, {
    type: 'plan_week',
    slots: state.plan.map((s, i) =>
      s.fixed
        ? s
        : i % 3 === 0 && slot.activity !== 'study'
          ? { activity: 'skip', target: null }
          : { ...slot },
    ),
    nights: state.campaign.nights,
  });
  state.pending = [];
  state = transition(state, { type: 'advance' });
  while (state.weekRun) {
    state.pending = [];
    state = transition(state, { type: 'advance', skipTask: true });
  }
  state.pending = [];
  return state;
}
function slipAndInterview(state, option) {
  assert.equal(timeSlipStage(state), 'interview');
  state = transition(state, { type: 'time_slip' });
  assert.equal(state.week, 35);
  assert.deepEqual(state.pending, ['story_interview_snu']);
  state = transition(state, { type: 'choose', event: 'story_interview_snu', option });
  assert.equal(timeSlipStage(state), 'results');
  state = transition(state, { type: 'time_slip' });
  assert.equal(state.week, 41);
  return state;
}

// The whole winter prologue, as a visitor who rests through it.
function prologue(state) {
  for (let w = 0; w < WINTER_WEEKS; w++)
    state = playWeek(state, { activity: 'sleep', target: null });
  return state;
}

test('exhibition: the full winter prologue, then March', () => {
  const state = prologue(createGame(profile(true)));
  assert.equal(state.week, 1);
  assert.equal(state.history.length, WINTER_WEEKS);
});

// A week from one of the planner's ready-made timetables, finished in one go.
function presetWeek(state, preset) {
  state = transition(state, { type: 'preset', preset });
  state.pending = [];
  state = transition(state, { type: 'advance' });
  while (state.weekRun) {
    state.pending = [];
    state = transition(state, { type: 'advance', skipTask: true });
  }
  state.pending = [];
  return state;
}
const mathCourse = (state) =>
  studyCourses(state).find((id) => courses[id].ability === 'math' && !courses[id].gradeOnly);

test('exhibition: a rising math trend passes SNU after the interview mini-game', () => {
  let state = presetWeek(prologue(createGame(profile(true))), 'math');
  const trend = academicTrend(state);
  assert.equal(trend.condition, 'good');
  assert.ok(trend.perWeek > 0);
  assert.ok(trend.projected >= PASS_PROJECTION);
  state = slipAndInterview(state, 'aim_good');
  assert.equal(finalOutcome(state).school, '서울대학교');
  assert.equal(state.stats.math, trend.projected);
  assert.ok(state.week > 40);
});

test('exhibition: a flat or falling trend is not accepted even with a great interview', () => {
  let state = prologue(createGame(profile(true)));
  state = playWeek(state, { activity: 'game', target: null });
  assert.ok(academicTrend(state).perWeek <= 0);
  state = slipAndInterview(state, 'aim_perfect');
  assert.equal(finalOutcome(state).best, null);
  const snu = state.admissions.find((a) => a.profile === 'top_interview');
  assert.match(snu.reason, /학업 부족/);
});

test('exhibition: March skips the study recruit and gives one fun event after each week', () => {
  let state = prologue(createGame(profile(true)));
  assert.ok(!state.pending.includes('winter_study'));
  assert.equal(state.week, 1);
  assert.ok(!state.pending.includes('academy_offer'));
  assert.equal(timeSlipStage(state), null);
  state = playWeek(state, { activity: 'sleep', target: null });
  const seen = state.flags.eventDeliveries;
  const pooled = Object.keys(seen).filter((id) => Object.hasOwn(EVENT_POOL, id));
  assert.equal(pooled.length, 1, 'one event after the first week, no year-long spread');
  assert.ok(!seen.winter_study && !seen.academy_offer);
  assert.equal(timeSlipStage(state), 'interview');
});

test('time slip is only for the exhibition build', () => {
  let state = prologue(createGame(profile(false)));
  state = playWeek(state, { activity: 'sleep', target: null });
  assert.equal(timeSlipStage(state), null);
  assert.throws(() => transition(state, { type: 'time_slip' }), /타임슬립/);
});

test('선대 is grade-only: studying it raises the course, not 수학 능력', () => {
  let state = prologue(createGame(profile(false)));
  const before = state.stats.math,
    mastery = state.courseMastery.linear_algebra;
  state = playWeek(state, { activity: 'study', target: 'linear_algebra' });
  assert.ok(state.courseMastery.linear_algebra > mastery);
  assert.ok(state.stats.math <= before);
  assert.ok(!studyCourses(state).includes('tech_english'));
  assert.ok(studyCourses(state).includes('math_seminar'));
});

test('exhibition: the 놀기 card preset exists only in the exhibition build', () => {
  const booth = transition(createGame(profile(true)), { type: 'preset', preset: 'play' });
  assert.ok(booth.plan.some((slot) => slot.activity === 'game'));
  assert.throws(
    () => transition(createGame(profile(false)), { type: 'preset', preset: 'play' }),
    /프리셋/,
  );
});

test('exhibition: cramming every slot burns out, so the trend stops and the visitor fails', () => {
  let state = prologue(createGame(profile(true)));
  state = playWeek(state, { activity: 'study', target: mathCourse(state) });
  const trend = academicTrend(state);
  assert.ok(trend.perWeek > 0, 'the cram week itself still raised math');
  assert.ok(['tired', 'burnout'].includes(trend.condition));
  assert.equal(trend.keep, 0);
  assert.ok(trend.projected < PASS_PROJECTION);
  state = slipAndInterview(state, 'aim_perfect');
  assert.equal(finalOutcome(state).best, null);
  const snu = state.admissions.find((a) => a.profile === 'top_interview');
  assert.match(snu.reason, /피로|번아웃|쓰러짐/);
});

test('exhibition: running out of health sends the visitor to the 보건실 for the rest of the week', () => {
  let state = prologue(createGame(profile(true)));
  const math = mathCourse(state);
  state = playWeek(state, { activity: 'study', target: math });
  state = transition(state, {
    type: 'plan_week',
    slots: state.plan.map((s) => (s.fixed ? s : { activity: 'study', target: math })),
    nights: state.campaign.nights,
  });
  state.pending = [];
  state = transition(state, { type: 'advance' });
  let collapsed = false;
  while (state.weekRun) {
    if (state.pending.includes('story_collapse')) {
      collapsed = true;
      const rest = state.weekRun.plan.slice(state.weekRun.cursor);
      assert.ok(rest.every((s) => s.fixed || ['sleep', 'skip'].includes(s.activity)));
      state = transition(state, { type: 'choose', event: 'story_collapse', option: 'rest' });
    }
    state.pending = state.pending.filter((id) => id === 'story_collapse');
    state = transition(state, { type: 'advance', skipTask: true });
  }
  assert.ok(collapsed);
  assert.equal(state.flags.exhibitionCollapsed, state.history.at(-1).week);
  assert.equal(academicTrend(state).condition, 'collapsed');
});

test('the 보건실 collapse never happens outside the exhibition', () => {
  let state = prologue(createGame(profile(false)));
  state.stats.hp = 1;
  state = playWeek(state, { activity: 'study', target: mathCourse(state) });
  state = playWeek(state, { activity: 'study', target: mathCourse(state) });
  assert.equal(state.flags.exhibitionCollapsed, undefined);
});
