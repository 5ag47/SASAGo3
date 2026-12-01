// Rules added in the 2026-12-01 session (docs/session-2026-12-01-requirements.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, transition } from '../../src/domain/engine.js';
import { letterGrade } from '../../src/domain/academic-grades.js';
import { classRank, snuCutoff, cumulativeGpa } from '../../src/domain/campaign-outcomes.js';
import { planOutlook } from '../../src/domain/week-forecast.js';
import { effectText } from '../../src/domain/catalog.js';
import { balance } from '../../src/domain/balance.js';

const profile = { name: '규칙', character: 'boy', role: 'steady', major: 'math', electives: [] };

test('R05 a new game starts with an empty application form', () => {
  const state = createGame(profile, 7);
  assert.ok(state.plan.every((slot, i) => slot.activity === (i % 3 === 0 ? 'skip' : 'free')));
});

test('R06 morning slots accept only study, skip or empty', () => {
  const state = createGame(profile, 7);
  assert.throws(() => transition(state, { type: 'plan', index: 0, activity: 'sleep' }), {
    code: 'MORNING_STUDY_ONLY',
  });
  const studied = transition(state, {
    type: 'plan',
    index: 0,
    activity: 'study',
    target: state.courses[0],
  });
  assert.equal(studied.plan[0].activity, 'study');
});

test('R04 plan_week submits the whole form once and rejects an invalid slot atomically', () => {
  const state = createGame(profile, 7);
  const slots = state.plan.map((slot, i) =>
    i % 3 === 1 ? { activity: 'study', target: state.courses[0] } : slot,
  );
  const nights = state.campaign.nights.map((n, day) =>
    day === 0 ? { activity: 'study', target: state.courses[0] } : n,
  );
  const next = transition(state, { type: 'plan_week', slots, nights });
  assert.equal(next.revision, state.revision + 1);
  assert.equal(next.plan.filter((s) => s.activity === 'study').length, 7);
  assert.equal(next.campaign.nights[0].activity, 'study');
  const bad = slots.map((s, i) => (i === 0 ? { activity: 'game', target: null } : s));
  assert.throws(() => transition(state, { type: 'plan_week', slots: bad, nights }));
  assert.throws(() => transition(state, { type: 'plan_week', slots: slots.slice(1), nights }), {
    code: 'PLAN_INVALID',
  });
});

test('R15 the outlook reacts to the draft: studying raises math, overwork warns, nights risk mornings', () => {
  const state = createGame(profile, 7);
  const empty = planOutlook(state, state.plan);
  const study = state.plan.map((s, i) =>
    i % 3 ? { activity: 'study', target: 'linear_algebra' } : s,
  );
  const busy = planOutlook(
    state,
    study,
    state.campaign.nights.map(() => ({ activity: 'study', target: 'linear_algebra' })),
  );
  assert.ok(busy.delta.math > empty.delta.math);
  assert.ok(busy.delta.stress > empty.delta.stress);
  assert.ok(busy.lateMornings > 0);
});

test('R16 grades use the 영재학교 4.3 scale with minus steps', () => {
  assert.deepEqual(letterGrade(96), ['A+', 4.3]);
  assert.deepEqual(letterGrade(87), ['A-', 3.7]);
  assert.deepEqual(letterGrade(72), ['B-', 2.7]);
});

test('R16 rank follows the class curve and SNU cuts vary by department within ±yearShift', () => {
  assert.ok(classRank(4.2) <= 5);
  assert.ok(classRank(3.55) > 35 && classRank(3.55) < 55);
  assert.ok(classRank(3.0) > 80);
  const state = createGame(profile, 11);
  const base = balance.admissions.snuFirstRound.cutoffs;
  for (const department of Object.keys(base))
    assert.ok(Math.abs(snuCutoff(state, department) - base[department]) <= 0.05 + 1e-9);
  assert.ok(snuCutoff(state, '수리과학부') > snuCutoff(state, '농생대'));
  assert.equal(cumulativeGpa(state), state.campaign.priorGpa);
});

test('R02 effect text shows direction only, never exact numbers', () => {
  const text = effectText({ stress: -12, hp: 2, math: 5 });
  assert.doesNotMatch(text, /\d/);
  assert.match(text, /스트레스 ▼▼▼/);
  assert.match(text, /수학 ▲▲/);
});
