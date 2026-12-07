import test from 'node:test';
import assert from 'node:assert/strict';
import { events } from '../../src/domain/catalog.js';
import { CHOICE_RESULTS, choiceResultText } from '../../src/domain/choice-results.js';
import { createGame, transition } from '../../src/domain/engine.js';

test('every written choice result belongs to a real event option', () => {
  for (const [base, options] of Object.entries(CHOICE_RESULTS)) {
    const ids = Object.keys(events).filter((id) => id === base || id.startsWith(`${base}_`));
    assert.ok(ids.length, `${base} is not an event`);
    const known = new Set(ids.flatMap((id) => (events[id].options ?? []).map((o) => o.id)));
    for (const [option, text] of Object.entries(options)) {
      assert.ok(known.has(option), `${base}.${option} is not an option`);
      const chance = ids.some((id) =>
        events[id].options?.some((o) => o.id === option && o.chanceResult),
      );
      if (chance) assert.ok(text.success && text.failure, `${base}.${option} needs both lines`);
      else assert.equal(typeof text, 'string');
    }
  }
});

test('a choice shows its result and the stat change at once', () => {
  const profile = { name: '결과', character: 'girl', role: 'steady', major: 'math' };
  let state = createGame(profile);
  state.pending.push('story_delivery');
  state = transition(state, { type: 'choose', event: 'story_delivery', option: 'try' });
  const result = state.notices.find((n) => n.title.startsWith('미션 임파서블 · 배달음식 · '));
  assert.ok(result, 'a success or failure line');
  const success = result.title.endsWith('성공!');
  assert.ok(result.text.startsWith(choiceResultText('story_delivery', 'try', success)));
  assert.match(result.text, /스트레스|평판/);
  assert.match(result.text, /돈 −3,000원/);
});

test('older saves drop the thesis subtitle, and 해냄 recruits on the first Tuesday of March', async () => {
  const { migrateState } = await import('../../src/domain/state.js');
  const profile = { name: '논문', character: 'girl', role: 'steady', major: 'math' };
  const old = createGame(profile);
  old.tasks.thesis = { ...(old.tasks.thesis ?? {}), name: '졸업논문: 첫 질문부터 최종 발표까지' };
  assert.equal(migrateState(old).tasks.thesis.name, '졸업논문');
  assert.equal(events.academy_offer.week, 1);
  assert.equal(events.academy_offer.day, 1);
});
