import test from 'node:test';
import assert from 'node:assert/strict';
import { events } from '../../src/domain/catalog.js';
import { CHOICE_RESULTS } from '../../src/domain/choice-results.js';
import { createGame, transition } from '../../src/domain/engine.js';
import { EVENT_POOL, beginWeek, weeklyEvent } from '../../src/domain/events.js';
import { isVacation } from '../../src/domain/senior-year.js';

const profile = { name: '이벤트', character: 'girl', role: 'steady', major: 'math' };
const at = (state, week) => {
  state.week = week;
  state.pending = [];
  beginWeek(state);
  return state;
};

test('every pool event exists and the 좋아하는 애 series runs March to October in order', () => {
  for (const id of Object.keys(EVENT_POOL)) assert.ok(events[id], `${id} is not an event`);
  assert.ok(!Object.keys(events).some((id) => id.startsWith('fun_')), 'no invented fun events');
  const series = ['story_crush', 'story_smile', 'story_drink', 'story_rival', 'story_avoid'];
  const weeks = series.map((id) => events[id].week);
  assert.deepEqual(
    [...weeks].sort((a, b) => a - b),
    weeks,
  );
  assert.ok(weeks[0] <= 4 && events.story_confession.week <= 32);
});

test('pool events never arrive on their calendar day, only one after the week', () => {
  const state = at(createGame(profile, 7), 3);
  for (const id of Object.keys(EVENT_POOL)) assert.ok(!state.pending.includes(id), id);
  const id = weeklyEvent(state);
  assert.ok(Object.hasOwn(EVENT_POOL, id));
  assert.ok(events[id].week <= 3);
});

test('the weekly draw follows the seed, never repeats and skips decided or vacation weeks', () => {
  const draw = (seed) => {
    let state = createGame(profile, seed);
    const seen = [];
    for (let week = 2; week <= 39; week++) {
      at(state, week);
      state.flags.choiceWeek = undefined;
      const id = weeklyEvent(state);
      if (isVacation(week)) assert.equal(id, null);
      if (id) seen.push(id);
      // Answer the drawn event the cheap way; other weeks' decisions are not under test.
      const option = id && events[id].options?.find((o) => !o.cost);
      if (option && state.pending.includes(id))
        state = transition(state, { type: 'choose', event: id, option: option.id });
      state.pending = [];
    }
    return seen;
  };
  const first = draw(11);
  assert.deepEqual(first, draw(11));
  assert.equal(new Set(first).size, first.length);
  assert.ok(first.length >= 15, `only ${first.length} events`);
  const state = at(createGame(profile, 3), 5);
  Object.assign(state.flags, { choiceWeek: 5, choicesThisWeek: 2 });
  assert.equal(weeklyEvent(state), null, 'a week with two decisions gets no extra event');
});

test('romance moves fail more often than not', () => {
  for (const [id, option] of [
    ['story_crush', 'continue'],
    ['story_smile', 'smile'],
    ['story_drink', 'buy'],
    ['story_avoid', 'snack'],
  ]) {
    const chance = events[id].options.find((o) => o.id === option).chanceResult.chance;
    assert.ok(chance < 0.5, `${id}.${option}`);
  }
  assert.ok(!/옆자리|옆에 앉/.test(JSON.stringify(CHOICE_RESULTS.story_crush)));
});

test('saves from the test build drop the removed fun events', async () => {
  const { migrateState } = await import('../../src/domain/state.js');
  const old = createGame(profile, 4);
  old.pending = ['fun_bug', 'academy_offer'];
  assert.deepEqual(migrateState(old).pending, ['academy_offer']);
});

test('quizzes are answered by typing, ignoring spaces, and a blank answer is refused', async () => {
  const { offerPoolEvent } = await import('../../src/domain/events.js');
  const quiz = (answer) => {
    const state = at(createGame(profile, 5), 6);
    offerPoolEvent(state, 'dad_joke');
    return transition(state, { type: 'choose', event: 'dad_joke', option: answer });
  };
  assert.match(quiz(' 열 바다 ').notices[0].title, /정답!/);
  assert.match(quiz('동해').notices[0].title, /오답/);
  assert.throws(() => quiz('   '), /정답을 입력/);
  assert.ok(!/머리를 식힐/.test(JSON.stringify(events)));
});

test('a random event with nothing to answer plays as a scene line with its changes', () => {
  // The booth draws every week, so the one event left is sure to come.
  let state = at(createGame(profile, 2), 3);
  state.pending = [];
  state.flags.exhibition = true;
  Object.assign(state.stats, { hp: 50, stress: 50 });
  state.flags.eventDeliveries = Object.fromEntries(
    Object.keys(EVENT_POOL)
      .filter((id) => id !== 'story_lobster')
      .map((id) => [id, true]),
  );
  state = transition(state, { type: 'preset', preset: 'balanced' });
  state = transition(state, { type: 'advance', skipTask: true });
  while (state.weekRun && !state.weekRun.waiting?.scene)
    state = transition(state, { type: 'advance', skipTask: true });
  assert.equal(state.weekRun.waiting.title, events.story_lobster.name);
  assert.match(state.weekRun.waiting.text, /스트레스/);
});
