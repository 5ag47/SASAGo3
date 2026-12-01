import { Check, Minus, X } from 'lucide-react';
import {
  answerFeedback,
  answerPoints,
  INTERVIEW_LENGTH,
  INTERVIEW_QUESTIONS,
  interviewView,
} from '../../domain/interview.js';
import {
  INTERVIEW_ROUNDS,
  professor,
  subjects,
  timingScore,
  writtenCorrect,
  writtenQuestions,
} from '../../domain/interview-challenge.js';
import { ChoiceButton } from './ui.jsx';
import InterviewAim, { InterviewArtwork } from './InterviewAim.jsx';
import './interview.css';

function InterviewReview({ game, onDone }) {
  const { answers, questions, challenge } = game;
  const finished = game.phase === 'finished';
  const views = questions ? interviewView(questions) : INTERVIEW_QUESTIONS;
  const written = challenge ? writtenQuestions(challenge) : [];
  return (
    <>
      <h3 className="event-title">
        {finished ? '면접 ' + game.score + '점' : '면접 기한이 끝났어요.'}
      </h3>
      {finished && challenge && (
        <dl className="interview-result">
          <div>
            <dt>전공 문제</dt>
            <dd>
              {writtenCorrect(challenge)} / {INTERVIEW_ROUNDS}
            </dd>
          </div>
          <div>
            <dt>조준 점수</dt>
            <dd>{timingScore(challenge)}점</dd>
          </div>
          <div>
            <dt>{subjects[challenge.subject].label} 능력치</dt>
            <dd>+{challenge.gain}</dd>
          </div>
        </dl>
      )}
      <details className="interview-review-details" open={!challenge || undefined}>
        <summary>답변 돌아보기</summary>
        <ol className="interview-review">
          {answers.map((answer, index) => {
            const view = views[index];
            const good = questions
              ? answerPoints(questions[index], answer) >= 0.8
              : answer === view.correct;
            return (
              <li key={view.text}>
                <b>
                  {good ? <Check size={16} /> : <Minus size={16} />} 질문 {index + 1}
                </b>
                <p>{view.text}</p>
                <span>내 답변 · {view.options[answer]}</span>
                <p>{questions ? answerFeedback(questions[index], answer) : view.explanation}</p>
              </li>
            );
          })}
          {challenge?.responses.map((answer, index) => {
            const question = written[index];
            return (
              <li key={question.prompt}>
                <b>
                  전공 {index + 1} · {answer === question.correct ? '정답' : '오답'}
                </b>
                <p>{question.prompt}</p>
                <span>내 답변 · {question.options[answer]}</span>
                <p>{question.explanation}</p>
              </li>
            );
          })}
        </ol>
      </details>
      <button className="interview-action" onClick={onDone}>
        확인
      </button>
    </>
  );
}

export default function InterviewPanel({ title, game, busy, onAction, onDone, onPause }) {
  const challenge = game?.challenge;
  const finished = game && game.phase !== 'active';
  const conversation = game && !finished && game.answers.length < INTERVIEW_LENGTH;
  const quiz =
    challenge && !finished && !conversation && challenge.responses.length < INTERVIEW_ROUNDS;
  const timing = challenge && !finished && !conversation && !quiz;
  const questions = game?.questions ? interviewView(game.questions) : INTERVIEW_QUESTIONS;
  const question = conversation ? questions[game.answers.length] : null;
  const written = quiz ? writtenQuestions(challenge) : [];
  const problem = quiz ? written[challenge.responses.length] : null;
  return (
    <section className="interview-game">
      <header className="interview-header">
        <b>{title}</b>
        <div>
          <span>
            {finished
              ? '결과'
              : timing
                ? '집중력 시험'
                : quiz
                  ? subjects[challenge.subject].label + ' 제시문'
                  : '면접실'}
          </span>
          {onPause && (
            <button className="interview-close" aria-label="닫기" disabled={busy} onClick={onPause}>
              <X size={19} />
            </button>
          )}
        </div>
      </header>
      {timing ? (
        <InterviewAim
          key={challenge.shots.length}
          challenge={challenge}
          busy={busy}
          onAction={onAction}
        />
      ) : (
        <div className="interview-layout">
          <InterviewArtwork />
          <div className="interview-dialogue">
            <span className="interview-speaker">{professor.name}</span>
            {!game && (
              <>
                <h3 className="event-title">{professor.opening}</h3>
                <button
                  className="interview-action"
                  disabled={busy}
                  onClick={() => onAction('enter')}
                >
                  면접 시작
                </button>
                <button className="interview-skip" disabled={busy} onClick={() => onAction('skip')}>
                  이번 면접 건너뛰기
                </button>
              </>
            )}
            {finished && (
              <>
                {game.phase === 'finished' && <p>{professor.finish}</p>}
                <InterviewReview game={game} onDone={onDone} />
              </>
            )}
            {conversation && (
              <>
                <span className="interview-progress-label">
                  대화 {game.answers.length + 1} / {INTERVIEW_LENGTH}
                </span>
                <h3 className="event-title">{question.text}</h3>
                <div className="choices">
                  {question.options.map((option, index) => (
                    <ChoiceButton
                      key={option}
                      title={option}
                      disabled={busy}
                      onClick={() => onAction('answer:' + index)}
                    />
                  ))}
                </div>
              </>
            )}
            {problem && (
              <>
                {challenge.responses.length === 0 && <p>{professor.written}</p>}
                <span className="interview-progress-label">
                  문제 {challenge.responses.length + 1} / {INTERVIEW_ROUNDS}
                </span>
                <h3 className="event-title">{problem.prompt}</h3>
                <div className="choices">
                  {problem.options.map((option, index) => (
                    <ChoiceButton
                      key={option}
                      title={option}
                      disabled={busy}
                      onClick={() => onAction('quiz:' + index)}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
