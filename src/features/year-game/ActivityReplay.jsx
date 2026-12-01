import { characterImage } from '../../assets.js';
import { useEffect, useState } from 'react';
import { DAYS, STATS } from '../../domain/catalog.js';
import { ActivityIcon, activityName, Delta, SESSIONS } from './ui.jsx';
import { publicText } from './public-text.js';

const SHOWN = ['hp', 'stress', 'math', 'science', 'reputation'];
const OUTCOME = { failure: '실패…', rest: '휴식', success: '완료!' };

// Week replay in the style of a raising sim: one big card for the slot being played,
// its stat changes as large badges, and a strip of the whole week underneath.
export default function ActivityReplay({ actions = [], character = 'boy', startAt = 0 }) {
  const first = Math.min(Math.max(0, startAt), Math.max(0, actions.length - 1));
  const [index, setIndex] = useState(first);
  useEffect(() => {
    if (index >= actions.length - 1) return;
    const timer = setTimeout(() => setIndex((i) => i + 1), 650);
    return () => clearTimeout(timer);
  }, [index, actions.length]);
  const a = actions[index];
  if (!a) return null;
  const done = index >= actions.length - 1;
  const changes = Object.entries(a.delta ?? {}).filter(
    ([k, v]) => SHOWN.includes(k) && Math.abs(v) >= 0.1,
  );
  const outcome = a.outcome ?? 'success';
  return (
    <section className="activity-replay" aria-label="일정 진행">
      <div className="replay-card" key={index}>
        <div className={`replay-figure activity-${a.activity}`}>
          <img src={characterImage(character)} alt="" />
          <span className="replay-icon">
            <ActivityIcon id={a.activity} size={30} />
          </span>
        </div>
        <div className="replay-body">
          <small className="replay-when">
            {DAYS[Math.floor(a.index / 3)]}요일 · {a.night ? '연장 자습' : SESSIONS[a.index % 3]}
          </small>
          <h3>
            {activityName(a.activity)}
            <b className={`replay-stamp ${outcome}`}>{OUTCOME[outcome] ?? OUTCOME.success}</b>
          </h3>
          {a.note && <p className="replay-note">{publicText(a.note)}</p>}
          <div className="replay-deltas">
            {changes.length ? (
              changes.map(([k, v]) => (
                <span key={k} className="replay-delta">
                  {STATS[k].name} <Delta value={v} stat={k} />
                </span>
              ))
            ) : (
              <span className="replay-delta neutral">변화 없음</span>
            )}
          </div>
        </div>
        {!done && (
          <button className="replay-skip" onClick={() => setIndex(actions.length - 1)}>
            빨리 보기 ▶▶
          </button>
        )}
      </div>
      <ol className="replay-strip" aria-label="이번 주 진행">
        {actions.map((item, i) => (
          <li
            key={`${item.index}-${item.night ? 'n' : 'd'}`}
            className={`${i < index ? 'past' : i === index ? 'now' : ''} ${item.outcome ?? 'success'}`}
            title={`${DAYS[Math.floor(item.index / 3)]} ${activityName(item.activity)}`}
          >
            <button onClick={() => setIndex(i)} aria-label={activityName(item.activity)}>
              <ActivityIcon id={item.activity} size={14} />
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
