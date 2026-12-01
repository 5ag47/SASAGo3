import { events } from './catalog.js';
import { requireRule } from './errors.js';
import {
  answerPoints,
  INTERVIEW_LENGTH,
  INTERVIEW_QUESTIONS,
  interviewScore,
  interviewSpec,
} from './interview.js';
import {
  AIM_LIMIT_MS,
  createInterviewChallenge,
  INTERVIEW_ROUNDS,
  timingScore,
  writtenCorrect,
  writtenQuestions,
} from './interview-challenge.js';
import { interviewGame } from './minigames.js';
import { notice } from './notifications.js';
import { applyEffects } from './random.js';
import { refreshDocuments } from './admission-documents.js';

function recordInterviewChoice(state, event, choice) {
  state.choices[event] = choice;
  state.pending = state.pending.filter((id) => id !== event);
  if (state.weekRun?.waiting?.event === event) state.weekRun.waiting = null;
}

function finishInterview(state, event, game) {
  const good = game.questions
    ? game.answers.filter((answer, i) => answerPoints(game.questions[i], answer) >= 0.8).length
    : game.answers.filter((answer, i) => answer === INTERVIEW_QUESTIONS[i].correct).length;
  const conversation = game.questions
    ? interviewScore(game.questions, game.answers, state.stats.speech)
    : Math.round((good / INTERVIEW_LENGTH) * 70 + state.stats.speech * 0.3);
  const challenge = game.challenge;
  game.score = conversation;
  if (challenge) {
    const written = writtenCorrect(challenge);
    const timing = timingScore(challenge);
    const before = state.stats[challenge.subject];
    applyEffects(state, { [challenge.subject]: timing * 0.06 }, 1, { growth: false });
    challenge.gain = Math.round((state.stats[challenge.subject] - before) * 10) / 10;
    game.score = Math.round(conversation * 0.3 + (written / INTERVIEW_ROUNDS) * 35 + timing * 0.35);
  }
  game.phase = 'finished';
  if (event === 'interview_day') state.interviewScore = game.score;
  else state.flags[event + '_score'] = game.score;
  applyEffects(state, { speech: good * 2, stress: good >= 2 ? -8 : 5 });
  notice(
    state,
    event === 'interview_day' ? '실전 면접 기록' : events[event].name + ' 결과',
    `면접 ${game.score}점`,
    'event',
    { event },
  );
  recordInterviewChoice(state, event, [...game.answers]);
  refreshDocuments(state);
}

export function chooseInterview(state, { event, option, answers }) {
  let game = interviewGame(state, event);
  requireRule(!game || game.phase === 'active', 'EVENT_INVALID', '이미 종료된 면접입니다.');
  if (!game && option === 'skip' && answers === undefined) {
    recordInterviewChoice(state, event, 'skipped');
    notice(state, events[event].name, '면접에 응시하지 않았어요.', 'event');
    return state;
  }
  const enter = option === 'enter' && answers === undefined && !game;
  const dialogue = !game || game.answers.length < INTERVIEW_LENGTH;
  if (dialogue) {
    const single =
      typeof option === 'string' && /^answer:[0-2]$/.test(option) && answers === undefined;
    const batch =
      !game?.answers.length &&
      Array.isArray(answers) &&
      answers.length === INTERVIEW_LENGTH &&
      answers.every((answer) => Number.isInteger(answer) && answer >= 0 && answer < 3);
    requireRule(enter || single || batch, 'ANSWERS_INVALID', '현재 질문의 답변을 선택해 주세요.');
    if (!game) {
      game = {
        answers: [],
        phase: 'active',
        score: null,
        questions: interviewSpec(state),
        challenge: createInterviewChallenge(state),
      };
      if (event === 'interview_day') state.minigames.interview = game;
      else state.minigames.admissionInterviews[event] = game;
    }
    if (enter) return state;
    game.answers.push(...(single ? [Number(option.slice(7))] : answers));
    if (!game.challenge && game.answers.length === INTERVIEW_LENGTH)
      finishInterview(state, event, game);
    return state;
  }

  const { challenge } = game;
  const action = typeof option === 'string' ? option : '';
  if (challenge.responses.length < INTERVIEW_ROUNDS) {
    const question = writtenQuestions(challenge)[challenge.responses.length];
    const answer = /^quiz:[0-9]$/.test(action) ? Number(action.slice(5)) : -1;
    requireRule(
      answers === undefined && answer >= 0 && answer < question.options.length,
      'INTERVIEW_QUIZ_ANSWER',
      '현재 문제의 답을 선택해 주세요.',
    );
    challenge.responses.push(answer);
    return state;
  }

  const shot = action.match(/^shot:([0-2]):([0-9]{1,4})$/);
  requireRule(
    answers === undefined &&
      shot &&
      Number(shot[1]) === challenge.shots.length &&
      Number(shot[2]) <= AIM_LIMIT_MS,
    'INTERVIEW_SHOT',
    '현재 시도의 타이밍을 확인해 주세요.',
  );
  challenge.shots.push(Number(shot[2]));
  if (challenge.shots.length === INTERVIEW_ROUNDS) finishInterview(state, event, game);
  return state;
}
