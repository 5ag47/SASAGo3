import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, transition } from '../../src/domain/engine.js';
import { courses, studyCourses } from '../../src/domain/catalog.js';
import { academicTrend, PASS_PROJECTION } from '../../src/domain/exhibition-rules.js';
import { timeSlipStage } from '../../src/domain/exhibition.js';
import { finalOutcome } from '../../src/domain/campaign-outcomes.js';
import { WINTER_WEEKS } from '../../src/domain/winter.js';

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

test('exhibition: the prologue is one winter week, then March', () => {
  assert.equal(WINTER_WEEKS, 1);
  const state = playWeek(createGame(profile(true)), { activity: 'sleep', target: null });
  assert.equal(state.week, 1);
});

test('exhibition: a rising math trend passes SNU after the interview mini-game', () => {
  let state = createGame(profile(true));
  const math = studyCourses(state).find(
    (id) => courses[id].ability === 'math' && !courses[id].gradeOnly,
  );
  state = playWeek(state, { activity: 'study', target: math });
  state = playWeek(state, { activity: 'study', target: math });
  const trend = academicTrend(state);
  assert.ok(trend.perWeek > 0);
  assert.ok(trend.projected >= PASS_PROJECTION);
  state = slipAndInterview(state, 'aim_good');
  assert.equal(finalOutcome(state).school, '서울대학교');
  assert.equal(state.stats.math, trend.projected);
  assert.ok(state.week > 40);
});

test('exhibition: a flat or falling trend is not accepted even with a great interview', () => {
  let state = createGame(profile(true));
  state = playWeek(state, { activity: 'game', target: null });
  state = playWeek(state, { activity: 'game', target: null });
  assert.ok(academicTrend(state).perWeek <= 0);
  state = slipAndInterview(state, 'aim_perfect');
  assert.equal(finalOutcome(state).best, null);
  const snu = state.admissions.find((a) => a.profile === 'top_interview');
  assert.match(snu.reason, /학업 부족/);
});

test('exhibition: March skips the study recruit and plays the fun school events', () => {
  let state = createGame(profile(true));
  assert.ok(!state.pending.includes('winter_study'));
  state = playWeek(state, { activity: 'sleep', target: null });
  assert.equal(state.week, 1);
  assert.ok(!state.pending.includes('academy_offer'));
  assert.equal(timeSlipStage(state), null);
  state = playWeek(state, { activity: 'sleep', target: null });
  const seen = state.flags.eventDeliveries;
  assert.ok(seen.story_delivery && seen.story_blackout && seen.story_lobster);
  assert.ok(!seen.winter_study && !seen.academy_offer);
  assert.equal(timeSlipStage(state), 'interview');
});

test('time slip is only for the exhibition build', () => {
  let state = playWeek(createGame(profile(false)), { activity: 'sleep', target: null });
  state = playWeek(state, { activity: 'sleep', target: null });
  assert.equal(timeSlipStage(state), null);
  assert.throws(() => transition(state, { type: 'time_slip' }), /타임슬립/);
});

test('선대 is grade-only: studying it raises the course, not 수학 능력', () => {
  let state = createGame(profile(false));
  state = playWeek(state, { activity: 'sleep', target: null });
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
