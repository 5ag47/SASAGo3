import {
  bestInterviewAnswers,
  INTERVIEW_LENGTH,
  INTERVIEW_QUESTIONS,
} from '../../src/domain/interview.js';
import {
  INTERVIEW_ROUNDS,
  timingDifficulty,
  writtenQuestions,
} from '../../src/domain/interview-challenge.js';
import { interviewGame } from '../../src/domain/minigames.js';

export function nextInterviewOption(state, event) {
  const game = interviewGame(state, event);
  if (!game) return 'enter';
  if (game.answers.length < INTERVIEW_LENGTH) {
    const answers = game.questions
      ? bestInterviewAnswers(game.questions)
      : INTERVIEW_QUESTIONS.map((question) => question.correct);
    return 'answer:' + answers[game.answers.length];
  }
  const { challenge } = game;
  if (challenge.responses.length < INTERVIEW_ROUNDS)
    return 'quiz:' + writtenQuestions(challenge)[challenge.responses.length].correct;

  const round = challenge.shots.length;
  const { period } = timingDifficulty(challenge);
  const offset = challenge.offsets[round] / 1000;
  const elapsed = Math.round(((0.25 - offset + 1) % 1) * period);
  return 'shot:' + round + ':' + elapsed;
}
