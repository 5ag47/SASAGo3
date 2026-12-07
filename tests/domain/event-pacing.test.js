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
