import test from 'node:test';
import assert from 'node:assert/strict';
import { rollPriorGpa, validPriorGpa } from '../../src/domain/prior-gpa.js';
import { createGame } from '../../src/domain/engine.js';

test('1·2학년 학점 is usually above 4.0 and never above 4.30', () => {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const rolls = Array.from({ length: 2000 }, () => rollPriorGpa(random));
  assert.ok(rolls.every((gpa) => gpa >= 3.9 && gpa <= 4.3));
  assert.ok(rolls.filter((gpa) => gpa >= 4).length / rolls.length > 0.85);
});

test('a typed 학점 is used as given, and out-of-range values are refused', () => {
  const profile = { name: '학점', character: 'girl', role: 'steady', major: 'math' };
  assert.equal(createGame({ ...profile, priorGpa: 3.12 }).campaign.priorGpa, 3.12);
  assert.ok(!validPriorGpa(4.31) && !validPriorGpa(-1) && !validPriorGpa(NaN));
  assert.throws(() => createGame({ ...profile, priorGpa: 4.5 }), /학점/);
});
