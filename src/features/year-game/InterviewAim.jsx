import { useEffect, useRef, useState } from 'react';
import { Crosshair, Heart, MoveUp } from 'lucide-react';
import {
  AIM_LIMIT_MS,
  INTERVIEW_ROUNDS,
  professor,
  shotScore,
  timingDifficulty,
  timingPosition,
} from '../../domain/interview-challenge.js';
import professorImage from '../../assets/interview-professor.webp';
import roomImage from '../../assets/backgrounds/interview-room.webp';

export function InterviewArtwork({ aiming = false, firing = false }) {
  return (
    <div className="interview-art" style={{ '--interview-room': 'url("' + roomImage + '")' }}>
      <div className="interview-professor">
        <img src={professorImage} alt={professor.name} draggable={false} />
        {aiming && <Heart className="interview-badge" size={22} fill="currentColor" />}
      </div>
      {aiming && (
        <div className="interview-crosshair" aria-hidden="true">
          <Crosshair size={34} />
        </div>
      )}
      {firing && <MoveUp className="interview-flight" size={34} aria-hidden="true" />}
    </div>
  );
}

export default function InterviewAim({ challenge, busy, onAction }) {
  const round = challenge.shots.length;
  const difficulty = timingDifficulty(challenge);
  const board = useRef(null);
  const startedAt = useRef(0);
  const submitted = useRef(false);
  const shotTimer = useRef(null);
  const [aiming, setAiming] = useState(false);
  const [sending, setSending] = useState(false);

  function fire(elapsed) {
    if (submitted.current || busy) return;
    submitted.current = true;
    setSending(true);
    setAiming(false);
    board.current.style.setProperty(
      '--aim-position',
      timingPosition(challenge, round, elapsed) * 100 + '%',
    );
    shotTimer.current = window.setTimeout(async () => {
      await onAction('shot:' + round + ':' + elapsed);
      submitted.current = false;
      if (board.current) setSending(false);
    }, 180);
  }
  useEffect(() => () => window.clearTimeout(shotTimer.current), []);

  useEffect(() => {
    if (!aiming) return;
    let frame;
    const element = board.current;
    function animate(now) {
      const elapsed = Math.min(AIM_LIMIT_MS, Math.max(0, Math.round(now - startedAt.current)));
      element.style.setProperty(
        '--aim-position',
        timingPosition(challenge, round, elapsed) * 100 + '%',
      );
      element.style.setProperty('--aim-time', (1 - elapsed / AIM_LIMIT_MS) * 100 + '%');
      if (elapsed === AIM_LIMIT_MS) void fire(elapsed);
      else frame = window.requestAnimationFrame(animate);
    }
    frame = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frame);
  }, [aiming, challenge, round, onAction, busy]);

  function handleClick() {
    if (aiming) {
      void fire(
        Math.min(
          AIM_LIMIT_MS,
          Math.max(0, Math.round(window.performance.now() - startedAt.current)),
        ),
      );
    } else {
      startedAt.current = window.performance.now();
      setAiming(true);
    }
  }

  const previous = challenge.shots.at(-1);
  const feedback = previous === undefined ? null : shotScore(challenge, round - 1, previous);
  return (
    <section
      className="interview-aim"
      ref={board}
      style={{ '--aim-zone': difficulty.radius * 200 + '%' }}
    >
      <InterviewArtwork aiming firing={sending} />
      <div className="interview-controls">
        <div className="interview-aim-heading">
          <b>
            화살 {round + 1} / {INTERVIEW_ROUNDS}
          </b>
          <span>{difficulty.label}</span>
        </div>
        <p>
          {round === 0
            ? professor.timing
            : feedback === 100
              ? '정중앙이에요. 다음 화살도 준비해 보세요.'
              : feedback === 55
                ? '가까웠어요. 한 번 더 조준해 보세요.'
                : '놓쳤어요. 중앙 눈금에 닿을 때 눌러 보세요.'}
        </p>
        <div className="interview-rail" aria-label="중앙 조준 범위">
          <div className="interview-hit-zone" />
          <div className="interview-center-mark" />
          <div className="interview-arrow" aria-hidden="true">
            <MoveUp size={22} />
          </div>
        </div>
        <div className="interview-time" aria-hidden="true" />
        <button className="interview-action" disabled={busy || sending} onClick={handleClick}>
          {sending ? '기록하는 중' : aiming ? '화살 발사' : '조준 시작'}
        </button>
      </div>
    </section>
  );
}
