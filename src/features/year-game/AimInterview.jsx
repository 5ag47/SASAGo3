import { useEffect, useRef, useState } from 'react';
import './aim-interview.css';

// 최종 면접 미니게임 (2026-12 plan report): the professor sways from side to side and a cursor
// runs along the bar. Stop it at the centre to send the answer straight to the professor's heart.
// The player's timing picks one of the event's options; the engine scores the interview.
export const AIM_ROUNDS = 3;
const HIT = 0.85,
  NEAR = 0.55;
const verdict = (accuracy) => (accuracy >= HIT ? 'hit' : accuracy >= NEAR ? 'near' : 'miss');
const LABEL = { hit: '명중!', near: '아깝다!', miss: '빗나감…' };
export function aimOption(accuracies) {
  const mean = accuracies.reduce((sum, value) => sum + value, 0) / accuracies.length;
  return mean >= 0.8 ? 'aim_perfect' : mean >= 0.5 ? 'aim_good' : 'aim_miss';
}
// One sweep across the bar takes longer with more 수학 능력 (수세 공부가 심층면접을 돕는다).
const sweepSeconds = (math) => 0.9 + Math.max(0, Math.min(100, math)) / 100;

export default function AimInterview({ state, event, busy, onFinish }) {
  const [shots, setShots] = useState([]);
  const [flash, setFlash] = useState(null);
  const [cursor, setCursor] = useState(0);
  const [sway, setSway] = useState(0);
  const position = useRef(0);
  const started = useRef(performance.now());
  const done = shots.length >= AIM_ROUNDS;
  const sweep = sweepSeconds(state.stats.math);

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
    <section className="aim-interview" aria-label={event.name}>
      <header>
        <b>{event.name}</b>
        <span>
          {Math.min(shots.length + 1, AIM_ROUNDS)} / {AIM_ROUNDS} 번째 답변
        </span>
      </header>
      <button
        type="button"
        className="aim-stage"
        onClick={shoot}
        disabled={done || busy}
        aria-label="지금 답변하기"
      >
        <span className="aim-professor" style={{ transform: `translateX(${sway * 34}%)` }}>
          <Professor />
          <i className={`aim-heart ${flash ?? ''}`} aria-hidden="true">
            ♥
          </i>
        </span>
        {flash && <span className={`aim-arrow ${flash}`} aria-hidden="true" />}
        {flash && <em className={`aim-verdict ${flash}`}>{LABEL[flash]}</em>}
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
function Professor() {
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
      <path d="M40 48 L55 51 M80 48 L65 51" stroke="#5a5048" strokeWidth="3" />
      <path d="M50 80 Q60 76 70 80" stroke="#7a4b3a" strokeWidth="3" fill="none" />
    </svg>
  );
}
