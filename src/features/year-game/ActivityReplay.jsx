import { characterImage } from '../../assets.js';
import { useEffect, useState } from 'react';
import { DAYS, STATS } from '../../domain/catalog.js';
import { ActivityIcon, activityName, Delta, PUBLIC_STATS, SESSIONS } from './ui.jsx';
import { publicText } from './public-text.js';
export default function ActivityReplay({ actions = [], character = 'boy' }) {
  const [index, setIndex] = useState(0),
    [playing, setPlaying] = useState(true);
  useEffect(() => {
    if (!playing || index >= actions.length - 1) return;
    const timer = setTimeout(() => setIndex((i) => i + 1), 450);
    return () => clearTimeout(timer);
  }, [playing, index, actions.length]);
  const a = actions[index];
  if (!a) return null;
  return (
    <section className="activity-replay" aria-label="일정별 활동 재생">
      <div className={`activity-animation activity-${a.activity}`} key={index}>
        <img src={characterImage(character)} alt="" />
        <ActivityIcon id={a.activity} size={32} />
      </div>
      <div className="replay-details">
        <small>
          {DAYS[Math.floor(a.index / 3)]} · {a.night ? '연장 자습' : SESSIONS[a.index % 3]}
        </small>
        <h3>{activityName(a.activity)}</h3>
        <strong className={`activity-outcome ${a.outcome ?? 'success'}`}>
          {a.outcome === 'failure'
            ? 'FAIL · 예정 활동 미진행'
            : a.activity === 'skip'
              ? '아침 자습 미신청'
              : 'SUCCESS · 활동 완료'}
        </strong>
        {a.note && <small className="activity-note">{publicText(a.note)}</small>}
        <p>
          {Object.entries(a.delta ?? {})
            .filter(([key, value]) => PUBLIC_STATS.includes(key) && value !== 0)
            .map(([k, v]) => (
              <span key={k}>
                {STATS[k].name} <Delta value={v} stat={k} />{' '}
              </span>
            ))}
        </p>
      </div>
      <div className="replay-controls">
        <input
          type="range"
          min="0"
          max={actions.length - 1}
          value={index}
          aria-label="활동 기록 시점"
          onChange={(event) => {
            setIndex(Number(event.target.value));
            setPlaying(false);
          }}
        />
        <button
          className="subtle"
          onClick={() => {
            if (index === actions.length - 1) setIndex(0);
            setPlaying(!playing || index === actions.length - 1);
          }}
        >
          {playing && index < actions.length - 1 ? '일시정지' : '재생'}
        </button>
        <button
          className="subtle"
          onClick={() => {
            setIndex(actions.length - 1);
            setPlaying(false);
          }}
        >
          넘기기
        </button>
      </div>
    </section>
  );
}
