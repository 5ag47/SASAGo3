import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, transition } from '../../src/domain/engine.js';
import { courses, studyCourses } from '../../src/domain/catalog.js';
import { playStyle } from '../../src/domain/exhibition-rules.js';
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

test('exhibition: math-heavy play passes SNU after the interview mini-game', () => {
  let state = createGame(profile(true));
  const math = studyCourses(state).find((id) => courses[id].ability === 'math');
  state = playWeek(state, { activity: 'study', target: math });
  state = playWeek(state, { activity: 'study', target: math });
  assert.equal(playStyle(state), 'math');
  state = slipAndInterview(state, 'aim_good');
  assert.equal(finalOutcome(state).school, '서울대학교');
  assert.ok(state.week > 40);
});

test('exhibition: game-heavy play is not accepted even with a decent interview', () => {
  let state = createGame(profile(true));
  state = playWeek(state, { activity: 'game', target: null });
  state = playWeek(state, { activity: 'game', target: null });
  assert.equal(playStyle(state), 'game');
  state = slipAndInterview(state, 'aim_good');
  assert.equal(finalOutcome(state).best, null);
});

test('time slip is only for the exhibition build', () => {
  const state = playWeek(createGame(profile(false)), { activity: 'sleep', target: null });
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
