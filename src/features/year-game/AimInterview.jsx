import { useEffect, useRef, useState } from 'react';
import './aim-interview.css';

// 최종 면접 미니게임 (2026-12 plan report): the professor sways from side to side and a cursor
// runs along the bar. Stop it at the centre to send the answer straight to the professor's heart.
// The player's timing picks one of the event's options; the engine scores the interview.
export const AIM_ROUNDS = 3;
const HIT = 0.86,
  NEAR = 0.6;
const verdict = (accuracy) => (accuracy >= HIT ? 'hit' : accuracy >= NEAR ? 'near' : 'miss');
const LABEL = { hit: '명중!', near: '아깝다!', miss: '빗나감…' };
export function aimOption(accuracies) {
  const mean = accuracies.reduce((sum, value) => sum + value, 0) / accuracies.length;
  // "완벽" needs the average of a hit, so three 아깝다 never add up to a perfect answer.
  return mean >= HIT ? 'aim_perfect' : mean >= 0.55 ? 'aim_good' : 'aim_miss';
}
// One sweep across the bar takes longer with more 수학 능력 (수세 공부가 심층면접을 돕는다).
// 12-08: a little harder (about 15% faster, slightly tighter marks).
const sweepSeconds = (math) => 0.78 + (0.85 * Math.max(0, Math.min(100, math))) / 100;
// 전시 모드 연출: the professor asks out loud and reacts to every answer.
const QUESTIONS = [
  '자네, 왜 이 학과에 오고 싶나?',
  '이 문제, 칠판에 한번 풀어 보겠나?',
  '마지막으로… 수학은 왜 좋아하나?',
];
const MOOD = { hit: 'happy', near: 'hmm', miss: 'sweat' };
const REACTION = {
  hit: '오호, 훌륭하군!',
  near: '음… 나쁘지 않네.',
  miss: '흠흠… 다음 질문.',
};
const BURST = Array.from({ length: 8 }, (_, i) => i);

export default function AimInterview({ state, event, busy, onFinish }) {
  const [shots, setShots] = useState([]);
  const [flash, setFlash] = useState(null);
  const [cursor, setCursor] = useState(0);
  const [sway, setSway] = useState(0);
  const position = useRef(0);
  const started = useRef(performance.now());
  const done = shots.length >= AIM_ROUNDS;
  const sweep = sweepSeconds(state.stats.math);
  const showy = Boolean(state.flags.exhibition);
  const last = shots.length ? verdict(shots.at(-1)) : null;
  const mood = showy ? (MOOD[flash ?? last] ?? 'calm') : 'calm';

  useEffect(() => {
    if (done) return;
    let frame;
    const tick = (now) => {
      const t = (now - started.current) / 1000;
      if (!flash) {
        const phase = (t / sweep) % 2;
        position.current = phase <= 1 ? phase : 2 - phase;
        setCursor(position.current);
      }
      setSway(Math.sin(t * 2.2));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [done, flash, sweep]);

  function shoot() {
    if (done || flash || busy) return;
    const accuracy = Math.max(0, 1 - Math.abs(position.current - 0.5) * 2);
    setFlash(verdict(accuracy));
    setTimeout(() => {
      setShots((list) => [...list, accuracy]);
      setFlash(null);
      started.current = performance.now();
    }, 900);
  }
  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        shoot();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const result = done ? aimOption(shots) : null;
  return (
    <section className={`aim-interview ${showy ? 'showy' : ''}`} aria-label={event.name}>
      <header>
        <b>{event.name}</b>
        <span>
          {Math.min(shots.length + 1, AIM_ROUNDS)} / {AIM_ROUNDS} 번째 답변
        </span>
      </header>
      <button
        type="button"
        className={`aim-stage ${showy && flash ? `react-${flash}` : ''}`}
        onClick={shoot}
        disabled={done || busy}
        aria-label="지금 답변하기"
      >
        <span className="aim-professor" style={{ transform: `translateX(${sway * 34}%)` }}>
          <Professor mood={mood} />
          <i className={`aim-heart ${flash ?? ''}`} aria-hidden="true">
            ♥
          </i>
        </span>
        {flash && <span className={`aim-arrow ${flash}`} aria-hidden="true" />}
        {flash && <em className={`aim-verdict ${flash}`}>{LABEL[flash]}</em>}
        {showy && (
          <span className="aim-bubble" aria-live="polite">
            {flash
              ? REACTION[flash]
              : done
                ? '수고했네. 결과는 곧 알려 주지.'
                : QUESTIONS[shots.length]}
          </span>
        )}
        {showy && flash === 'hit' && (
          <span className="aim-burst" aria-hidden="true">
            {BURST.map((i) => (
              <i key={i} style={{ '--a': `${i * 45}deg` }}>
                ♥
              </i>
            ))}
          </span>
        )}
      </button>
      <div className="aim-bar" aria-hidden="true">
        <span className="zone near" />
        <span className="zone hit" />
        <i className="aim-cursor" style={{ left: `${cursor * 100}%` }} />
      </div>
      <ol className="aim-shots" aria-label="답변 결과">
        {Array.from({ length: AIM_ROUNDS }, (_, i) => (
          <li key={i} className={shots[i] === undefined ? '' : verdict(shots[i])}>
            {shots[i] === undefined ? '·' : LABEL[verdict(shots[i])]}
          </li>
        ))}
      </ol>
      {done ? (
        <button className="primary full" disabled={busy} onClick={() => onFinish(result)}>
          {result === 'aim_perfect'
            ? '완벽한 답변! 면접 마치기'
            : result === 'aim_good'
              ? '괜찮은 답변. 면접 마치기'
              : '아쉬운 답변… 면접 마치기'}
        </button>
      ) : (
        <p className="aim-help">가운데 초록 칸에서 화면을 누르거나 스페이스바!</p>
      )}
    </section>
  );
}

// A placeholder professor until the illustrated one arrives.
function Professor({ mood = 'calm' }) {
  return (
    <svg viewBox="0 0 120 150" width="120" height="150" aria-hidden="true">
      <path d="M18 150 Q20 100 60 96 Q100 100 102 150Z" fill="#3a3f4b" />
      <path d="M50 98 L60 128 L70 98Z" fill="#f4f1ea" />
      <path d="M57 104 L60 132 L63 104Z" fill="#2c3e66" />
      <ellipse cx="60" cy="58" rx="30" ry="36" fill="#f2c9a4" />
      <ellipse cx="31" cy="60" rx="5" ry="8" fill="#e9b892" />
      <ellipse cx="89" cy="60" rx="5" ry="8" fill="#e9b892" />
      <path d="M32 52 Q34 40 40 36 M88 52 Q86 40 80 36" stroke="#b9b3aa" strokeWidth="5" />
      <circle cx="48" cy="60" r="9" fill="none" stroke="#2b2b2b" strokeWidth="3" />
      <circle cx="72" cy="60" r="9" fill="none" stroke="#2b2b2b" strokeWidth="3" />
      <path d="M57 60 H63" stroke="#2b2b2b" strokeWidth="3" />
      <path
        d={mood === 'happy' ? 'M40 45 L55 47 M80 45 L65 47' : 'M40 48 L55 51 M80 48 L65 51'}
        stroke="#5a5048"
        strokeWidth="3"
      />
      <path d={MOUTH[mood] ?? MOUTH.calm} stroke="#7a4b3a" strokeWidth="3" fill="none" />
      {mood === 'happy' && (
        <>
          <ellipse cx="40" cy="74" rx="6" ry="3" fill="#f39a9a" opacity="0.8" />
          <ellipse cx="80" cy="74" rx="6" ry="3" fill="#f39a9a" opacity="0.8" />
        </>
      )}
      {mood === 'sweat' && <path d="M90 34 Q96 44 90 48 Q84 44 90 34Z" fill="#8fd3ff" />}
    </svg>
  );
}
const MOUTH = {
  calm: 'M50 80 Q60 76 70 80',
  happy: 'M48 78 Q60 90 72 78',
  hmm: 'M50 80 H70',
  sweat: 'M50 82 Q55 78 60 82 Q65 86 70 82',
};
