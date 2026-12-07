import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, transition } from '../../src/domain/engine.js';
import { availableChapters, currentChapters } from '../../src/domain/story.js';
import { WINTER_WEEKS } from '../../src/domain/winter.js';

const profile = { name: '주간', character: 'boy', role: 'steady', major: 'math' };

// Plays commands until the Sunday weekly test asks for an answer.
function untilTest(state) {
  for (let i = 0; i < 60 && !state.pending.includes('story_initial_test'); i++)
    state = transition(state, { type: 'advance' });
  return state;
}
function finishWeek(state) {
  const start = state.history.length;
  for (let i = 0; i < 60 && state.history.length === start; i++)
    state = transition(state, { type: 'advance' });
  return state;
}

test('a new game starts in the first winter week with an empty plan and a reachable test goal', () => {
  const state = createGame(profile);
  assert.equal(state.week, 0);
  assert.equal(state.flags.winterWeek, 0);
  assert.equal(state.flags.testGoal, Math.round(state.stats.math) + 2);
  assert.ok(!state.plan.some((slot) => ['study', 'task'].includes(slot.activity)));
  assert.ok(!state.pending.includes('story_initial_test'));
  assert.deepEqual(
    currentChapters(state).map((c) => c.title),
    ['겨울방학의 시작'],
  );
});

test('the Sunday weekly test shows score and rank, and rewards a week of math study', () => {
  // The tutorial asks for three math slots by hand; that must be enough to pass.
  let studied = createGame(profile);
  for (const index of [1, 2, 4])
    studied = transition(studied, {
      type: 'plan',
      index,
      activity: 'study',
      target: 'math_seminar',
    });
  studied = untilTest(studied);
  studied = transition(studied, { type: 'choose', event: 'story_initial_test', option: 'take' });
  assert.equal(studied.flags.weekly_test_pass, true);
  const result = studied.notices.find((n) => n.title.startsWith('주간 테스트 '));
  assert.match(result.title, /^주간 테스트 \d+점 · 90명 중 \d+등$/);
  studied = finishWeek(studied);
  assert.ok(studied.history[0].messages.some((m) => m.startsWith('주간 테스트 ')));

  let rested = untilTest(transition(createGame(profile), { type: 'preset', preset: 'rest' }));
  rested = transition(rested, { type: 'choose', event: 'story_initial_test', option: 'take' });
  assert.equal(rested.flags.weekly_test_pass, false);
});

test('winter break plays several weeks with their own chapters before school starts', () => {
  let state = createGame(profile);
  const titles = [];
  for (let w = 0; w < WINTER_WEEKS; w++) {
    assert.equal(state.week, 0);
    titles.push(...currentChapters(state).map((c) => c.title));
    state = finishWeek(transition(state, { type: 'preset', preset: 'rest' }));
  }
  assert.equal(state.week, 1);
  assert.equal(state.history.length, WINTER_WEEKS);
  assert.equal(WINTER_WEEKS, 4);
  assert.ok(state.history[0].label.startsWith('겨울방학 · 1월'));
  assert.deepEqual(titles, ['겨울방학의 시작', '방학 숙제', '멍한 오후', '방학의 끝']);
  assert.deepEqual(
    currentChapters(state).map((c) => c.title),
    ['개학'],
  );
  assert.ok(availableChapters(state).length >= WINTER_WEEKS + 1);
  // The study recruitment is still open when school starts.
  assert.ok(state.pending.includes('winter_study'));
});
