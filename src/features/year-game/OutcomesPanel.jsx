import { useState } from 'react';
import { finalOutcome, cumulativeGpa } from '../../domain/campaign-outcomes.js';
import { ENDINGS, endingAvailable } from '../../domain/endings.js';
import { gpa } from '../../domain/grades.js';
import { characterImage } from '../../assets.js';
import { STATS } from '../../domain/catalog.js';
import './outcomes.css';

const SHOWN = ['hp', 'stress', 'reputation', 'math', 'science'];

export default function OutcomesPanel({ state, busy, onEnding }) {
  const outcome = finalOutcome(state);
  const [life, lifeLine] = outcome.life.split(' · ');
  const [revealed, setRevealed] = useState(false);
  const applied = state.admissions.filter(
    (a) => !a.exam && a.applied !== false && a.name !== '중간대학',
  );
  const exams = state.admissions.filter((a) => a.exam && a.applied !== false);
  const passed = Boolean(outcome.best);
  return (
    <section className={`outcomes ${revealed ? 'revealed' : ''}`}>
      <header className="outcome-hero">
        <img src={characterImage(state.character)} alt="" draggable={false} />
        <div>
          <p className="outcome-thanks">수고하셨습니다, {state.name}</p>
          {!revealed ? (
            <button className="primary outcome-open" onClick={() => setRevealed(true)}>
              결과 확인하기
            </button>
          ) : (
            <div className={`outcome-result ${passed ? 'pass' : 'retry'}`}>
              <b>{outcome.school}</b>
              {outcome.department && <span>{outcome.department}</span>}
              <em>{passed ? '합격' : '다시 한 번'}</em>
            </div>
          )}
        </div>
      </header>

      {revealed && (
        <>
          <div className="outcome-grid">
            <article className="outcome-card">
              <h3>지원 결과</h3>
              {applied.length ? (
                <ul className="outcome-list">
                  {applied.map((a) => (
                    <li key={`${a.name}-${a.week}`}>
                      <span>
                        <b>{a.school ?? a.name}</b>
                        {a.department && <small>{a.department}</small>}
                      </span>
                      <i className={a.accepted ? 'pass' : 'fail'}>
                        {a.accepted ? '합격' : '불합격'}
                      </i>
                      {!a.accepted && a.reason && !/기준|점|%/.test(a.reason) && (
                        <small className="why">{a.reason}</small>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="outcome-empty">지원한 곳이 없어요.</p>
              )}
              {exams.map((a) => (
                <p className="outcome-exam" key={a.name}>
                  {a.name} <b>{a.grade ? `${a.grade}등급` : '—'}</b>
                </p>
              ))}
            </article>

            <article className="outcome-card">
              <h3>인생</h3>
              <p className="outcome-life">
                <b>{life}</b>
                <span>{lifeLine}</span>
              </p>
              <h3>내 성적</h3>
              <dl className="outcome-gpa">
                <div>
                  <dt>1학기</dt>
                  <dd>{gpa(state, 1) ? gpa(state, 1).toFixed(2) : '—'}</dd>
                </div>
                <div>
                  <dt>2학기</dt>
                  <dd>{gpa(state, 2) ? gpa(state, 2).toFixed(2) : '—'}</dd>
                </div>
                <div>
                  <dt>누적</dt>
                  <dd>{cumulativeGpa(state).toFixed(2)}</dd>
                </div>
              </dl>
              <div className="outcome-stats">
                {SHOWN.map((key) => (
                  <div key={key}>
                    <span>{STATS[key].name.replace(' 능력', '')}</span>
                    <i>
                      <u
                        style={{
                          width: `${Math.max(0, Math.min(100, state.stats[key]))}%`,
                          background: STATS[key].color,
                        }}
                      />
                    </i>
                    <b>{Math.round(state.stats[key])}</b>
                  </div>
                ))}
              </div>
            </article>
          </div>

          {state.week > 40 && (
            <div className="outcome-next">
              <h3>다음 길</h3>
              <div>
                {Object.entries(ENDINGS)
                  .filter(([id]) => id !== 'leave' && endingAvailable(state, id))
                  .map(([id, e]) => (
                    <button
                      key={id}
                      className={id === 'university' ? 'primary' : 'subtle'}
                      disabled={busy}
                      onClick={() => onEnding(id)}
                    >
                      {id === 'university' ? `${outcome.school} 입학` : e.title}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
