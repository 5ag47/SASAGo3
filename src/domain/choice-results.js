// What happened right after a choice, written per option (data/choice-results.json), so the
// player sees the result at once: "사감쌤과 눈이 마주쳤다…" rather than a bare "선택 · …".
import results from '../../data/choice-results.json' with { type: 'json' };
import { STATS } from './catalog.js';

// Repeated events (story_dinner_3, story_breakup_21…) share their base event's lines.
const baseId = (id) => id.replace(/_\d+$/, '');
export function choiceResultText(id, optionId, success) {
  const entry = results[id]?.[optionId] ?? results[baseId(id)]?.[optionId];
  if (entry === undefined) return null;
  if (typeof entry === 'string') return entry;
  if (success === undefined) return null;
  return success ? entry.success : entry.failure;
}
const signed = (value) => (value > 0 ? `+${value}` : `−${Math.abs(value)}`);
// "스트레스 −12 · 평판 +5 · 돈 −3,000원" from the stats before and after the choice.
export function statChangeText(before, after, moneyBefore, moneyAfter) {
  // 집중력 follows health and stress by itself, so it is not listed separately.
  const parts = Object.entries(STATS)
    .filter(([key]) => key !== 'focus')
    .map(([key, stat]) => [stat.name, Math.round((after[key] ?? 0) - (before[key] ?? 0))])
    .filter(([, delta]) => delta !== 0)
    .map(([name, delta]) => `${name} ${signed(delta)}`);
  const money = moneyAfter - moneyBefore;
  if (money) parts.push(`돈 ${money > 0 ? '+' : '−'}${Math.abs(money).toLocaleString('ko-KR')}원`);
  return parts.join(' · ');
}
export const CHOICE_RESULTS = results;
