import { useState } from 'react';
import { ArrowRight, BookOpen, Check, GraduationCap } from 'lucide-react';
import { characterImage } from '../../assets.js';
import { LAST_WEEK } from '../../domain/catalog.js';
import { lifeOutcome } from '../../domain/campaign-outcomes.js';
import { bestOffer, ENDINGS, endingAvailable } from '../../domain/endings.js';

function admissionStatus(result) {
  if (result.exam) return result.grade == null ? '미응시' : `${result.grade}등급`;
  if (result.applied === false) return '미지원';
  return result.accepted ? '합격' : '불합격';
}

export default function OutcomesPanel({ state, busy, onEnding, onReport }) {
  const [selected, setSelected] = useState(null);
  const complete = state.week > LAST_WEEK;
  const offer = bestOffer(state);
  const ending = state.ending && ENDINGS[state.ending.id];
  const options =
    ending || !complete ? [] : Object.entries(ENDINGS).filter(([id]) => endingAvailable(state, id));
  const choice = options.find(([id]) => id === selected)?.[1];

  return (
    <section className="outcomes">
      {(complete || ending) && (
        <div className="outcomes-hero">
          <img src={characterImage(state.character)} alt="" />
          <div>
            <span>{ending ? ending.subtitle : `${state.name}의 한 해`}</span>
            <h3>{ending ? ending.title : '한 해를 마쳤어요'}</h3>
            {ending ? <p>{ending.description}</p> : <p>생활 결과 · {lifeOutcome(state)}</p>}
            {state.ending?.school && (
              <p className="outcomes-school">
                <GraduationCap size={20} /> {state.ending.school}
              </p>
            )}
            <button className={ending ? 'primary' : 'subtle'} onClick={onReport}>
              <BookOpen size={19} /> 한 해 결산
            </button>
          </div>
        </div>
      )}
      {options.length > 0 && (
        <section className="ending-options">
          <h3>다음 길 선택</h3>
          <div className="ending-options-grid">
            {options.map(([id, option]) => (
              <button
                key={id}
                aria-pressed={id === selected}
                disabled={busy}
                onClick={() => setSelected(id)}
              >
                <span>
                  <b>{option.title}</b>
                  <small>
                    {id === 'university' && offer ? (offer.school ?? offer.name) : option.subtitle}
                  </small>
                </span>
                {id === selected && <Check size={21} />}
              </button>
            ))}
          </div>
          {choice && <p className="ending-choice-detail">{choice.description}</p>}
          <button className="primary" disabled={busy || !choice} onClick={() => onEnding(selected)}>
            결말 확정 <ArrowRight size={18} />
          </button>
        </section>
      )}
      <section className="admissions-results-section" aria-label="전형 및 시험 결과">
        <h3>전형 및 시험 결과</h3>
        {state.admissions.length ? (
          <ul className="admissions-results-list">
            {state.admissions.map((result, index) => {
              const inactive = result.applied === false || (result.exam && result.grade == null);
              const status = admissionStatus(result);
              const reason = result.reason?.replace(/^미지원 · /, '');
              const repeatsStatus = ['수능 미응시', '지원하지 않은 전형입니다.'].includes(reason);
              return (
                <li key={`${result.name}-${index}`}>
                  <div className="admission-result-heading">
                    <h4>
                      {result.name}
                      {result.department && <small>{result.department}</small>}
                    </h4>
                    <span className="admission-status" data-status={status}>
                      {status}
                    </span>
                  </div>
                  {!inactive && <b className="admission-score">{result.score}점</b>}
                  {reason && !repeatsStatus && <p>{reason}</p>}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="admissions-empty">발표된 결과가 없어요.</p>
        )}
      </section>
    </section>
  );
}
