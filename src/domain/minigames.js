import { validCardGame } from './card-game.js';
import { validInterview } from './interview.js';
import { events } from './catalog.js';

export const emptyMinigames = () => ({ cards: null, interview: null, admissionInterviews: {} });
export const interviewGame = (state, event) =>
  event === 'interview_day'
    ? state.minigames.interview
    : (state.minigames.admissionInterviews?.[event] ?? null);
export const pendingInterview = (state) =>
  state.pending.find((id) => events[id]?.kind === 'interview');

export function validMinigames(games) {
  return Boolean(
    games &&
    typeof games === 'object' &&
    !Array.isArray(games) &&
    Object.keys(games).length === 3 &&
    validCardGame(games.cards) &&
    validInterview(games.interview) &&
    games.admissionInterviews &&
    typeof games.admissionInterviews === 'object' &&
    !Array.isArray(games.admissionInterviews) &&
    Object.entries(games.admissionInterviews).every(
      ([id, game]) =>
        id !== 'interview_day' &&
        events[id]?.kind === 'interview' &&
        game?.challenge &&
        validInterview(game),
    ),
  );
}
export function abandonMinigame(state, event) {
  if (event === 'dorm_cards' && ['play', 'decision'].includes(state.minigames.cards?.phase)) {
    state.minigames.cards.phase = 'abandoned';
    state.minigames.cards.reason = 'deadline';
  }
  if (events[event]?.kind === 'interview') {
    const game = interviewGame(state, event);
    if (game?.phase === 'active') game.phase = 'abandoned';
  }
}
