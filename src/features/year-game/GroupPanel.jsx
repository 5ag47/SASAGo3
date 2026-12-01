import { Check, Users } from 'lucide-react';
import { GROUPS } from '../../domain/catalog.js';

export function GroupPanel({ state, onRecruit }) {
  return (
    <>
      <div className="group-intro">
        <Users size={35} />
        <h3>
          {state.group
            ? GROUPS[state.group].name
            : state.studyApplication
              ? '지원 결과 대기'
              : '가입한 스터디 없음'}
        </h3>
      </div>
      {state.studyApplication && (
        <p className="dialog-lead">
          {GROUPS[state.studyApplication.group].name} · 다음날 결과 도착
        </p>
      )}
      {!state.group && state.pending.includes('winter_study') && (
        <button className="primary full" onClick={onRecruit}>
          모집 공고 보기
        </button>
      )}
      <ul className="group-options">
        {Object.entries(GROUPS).map(([id, group]) => (
          <li key={id} data-member={state.group === id || undefined}>
            <div>
              <h4>{group.name}</h4>
              <small>{group.description}</small>
            </div>
            {state.group === id && (
              <span>
                <Check size={18} /> 가입 중
              </span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
