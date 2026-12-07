// 전시용 체험판 result rules, kept free of engine imports so admissions can use them.
import { courses } from './catalog.js';

export const EXHIBITION_INTERVIEW_EVENT = 'story_interview_snu';
// Interview score the visitor needs, by play style.
const PASS_SCORE = { math: 35, balanced: 55, game: 90 };

// How the visitor spent the weeks they actually played.
export function playStyle(state) {
  let math = 0,
    game = 0;
  for (const week of state.history)
    for (const action of [...week.actions, ...(week.nightActions ?? [])]) {
      if (action.activity === 'study' && courses[action.target]?.ability === 'math') math++;
      if (action.activity === 'game') game++;
    }
  return game > math ? 'game' : math > 0 ? 'math' : 'balanced';
}
export const exhibitionPassScore = (style) => PASS_SCORE[style] ?? PASS_SCORE.balanced;
export function exhibitionPasses(state) {
  const style = state.flags.exhibitionStyle ?? playStyle(state);
  return (state.flags[`${EXHIBITION_INTERVIEW_EVENT}_score`] ?? 0) >= exhibitionPassScore(style);
}
