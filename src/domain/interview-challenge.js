import content from '../../data/interview.json' with { type: 'json' };
import { random } from './random.js';

export const INTERVIEW_ROUNDS = 3;
export const AIM_LIMIT_MS = 8000;
export const { professor, subjects } = content;

const difficulties = [
  { label: '어려움', period: 1040, radius: 0.04 },
  { label: '보통', period: 1320, radius: 0.065 },
  { label: '쉬움', period: 1640, radius: 0.09 },
  { label: '매우 쉬움', period: 2040, radius: 0.12 },
];

export function createInterviewChallenge(state) {
  const subject = ['math', 'information'].includes(state.major) ? 'math' : 'science';
  const pool = subjects[subject].questions.map((_, index) => index);
  return {
    subject,
    questions: Array.from(
      { length: INTERVIEW_ROUNDS },
      () => pool.splice(Math.floor(random(state) * pool.length), 1)[0],
    ),
    responses: [],
    offsets: Array.from({ length: INTERVIEW_ROUNDS }, () => Math.floor(random(state) * 1000)),
    shots: [],
    gain: null,
  };
}

export function writtenQuestions(challenge) {
  return challenge.questions.map((index) => subjects[challenge.subject].questions[index]);
}

export function writtenCorrect(challenge) {
  return writtenQuestions(challenge).filter(
    (question, index) => challenge.responses[index] === question.correct,
  ).length;
}

export function timingDifficulty(challenge) {
  return difficulties[writtenCorrect(challenge)];
}

export function timingPosition(challenge, round, elapsed) {
  const { period } = timingDifficulty(challenge);
  const cycle = (elapsed / period + challenge.offsets[round] / 1000) % 1;
  return 0.14 + 0.72 * (1 - Math.abs(cycle * 2 - 1));
}

export function shotScore(challenge, round, elapsed) {
  if (elapsed >= AIM_LIMIT_MS) return 0;
  const distance = Math.abs(timingPosition(challenge, round, elapsed) - 0.5);
  const { radius } = timingDifficulty(challenge);
  return distance <= radius ? 100 : distance <= radius * 1.8 ? 55 : 0;
}

export function timingScore(challenge) {
  const total = challenge.shots.reduce(
    (sum, elapsed, i) => sum + shotScore(challenge, i, elapsed),
    0,
  );
  return Math.round(total / INTERVIEW_ROUNDS);
}

const integerIn = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
export function validInterviewChallenge(challenge) {
  if (!challenge || !Object.hasOwn(subjects, challenge.subject)) return false;
  const { questions, responses, offsets, shots, gain } = challenge;
  const bank = subjects[challenge.subject].questions;
  return (
    Array.isArray(questions) &&
    questions.length === INTERVIEW_ROUNDS &&
    new Set(questions).size === INTERVIEW_ROUNDS &&
    questions.every((index) => integerIn(index, 0, bank.length - 1)) &&
    Array.isArray(responses) &&
    responses.length <= INTERVIEW_ROUNDS &&
    responses.every((answer, index) =>
      integerIn(answer, 0, bank[questions[index]].options.length - 1),
    ) &&
    Array.isArray(offsets) &&
    offsets.length === INTERVIEW_ROUNDS &&
    offsets.every((offset) => integerIn(offset, 0, 999)) &&
    Array.isArray(shots) &&
    shots.length <= INTERVIEW_ROUNDS &&
    (responses.length === INTERVIEW_ROUNDS || shots.length === 0) &&
    shots.every((elapsed) => integerIn(elapsed, 0, AIM_LIMIT_MS)) &&
    (shots.length === INTERVIEW_ROUNDS
      ? Number.isFinite(gain) && gain >= 0 && gain <= 6
      : gain === null)
  );
}
