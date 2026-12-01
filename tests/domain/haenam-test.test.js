import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, transition } from '../../src/domain/engine.js';

const profile = { name: '해냄', character: 'boy', role: 'steady', major: 'math' };

// Plays week 0 command by command until the Sunday placement test asks for an answer.
function untilTest(state) {
  for (let i = 0; i < 60 && !state.pending.includes('story_initial_test'); i++)
    state = transition(state, { type: 'advance' });
  return state;
}

test('a new game starts with an empty week and a reachable placement-test goal', () => {
  const state = createGame(profile);
  assert.equal(state.flags.haenamGoal, Math.round(state.stats.math) + 5);
  assert.ok(!state.plan.some((slot) => ['study', 'task'].includes(slot.activity)));
  assert.ok(!state.pending.includes('story_initial_test'));
});

test('the placement test comes on Sunday evening and rewards a week of math study', () => {
  let studied = transition(createGame(profile), { type: 'preset', preset: 'math' });
  studied = untilTest(studied);
  assert.ok(studied.pending.includes('story_initial_test'));
  studied = transition(studied, { type: 'choose', event: 'story_initial_test', option: 'take' });
  assert.equal(studied.flags.haenam_pass, true);
  assert.ok(studied.notices.some((n) => n.title === '해냄학원 심층반 합격!'));
  for (let i = 0; i < 20 && studied.week === 0; i++)
    studied = transition(studied, { type: 'advance' });
  assert.ok(studied.history[0].messages.some((m) => m.startsWith('해냄학원 심층반 합격!')));

  let rested = transition(createGame(profile), { type: 'preset', preset: 'rest' });
  rested = untilTest(rested);
  rested = transition(rested, { type: 'choose', event: 'story_initial_test', option: 'take' });
  assert.equal(rested.flags.haenam_pass, false);
});
