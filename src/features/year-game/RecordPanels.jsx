import ActivityReplay from './ActivityReplay.jsx';
import { useEffect, useState } from 'react';
import { ArrowRight, Check, ChevronDown, Clock, Sparkles } from 'lucide-react';
import { courses, DAYS, events, period, STATS } from '../../domain/catalog.js';
import { Delta, Empty, activityName, SESSIONS, PUBLIC_STATS } from './ui.jsx';
import './academic.css';
import { StoryLibrary } from './StoryPanel.jsx';
import { publicText } from './public-text.js';

const EXAM_KIND = { quiz: '퀴즈', midterm: '중간고사', final: '기말고사', project: '수행평가' };
export function WeekResult({ entry, exams = [], character, onContinue, onRead, children }) {
  useEffect(() => {
    onRead?.();
  }, [entry.week, onRead]);
  const number = (value) => (Number.isFinite(value) ? Math.round(value * 10) / 10 : '—');
  // Key lines first: completed work, tests and results; routine lines stay in the log.
  const key = entry.messages.filter((text) => /완료|테스트|합격|결과|마감|피로|번아웃/.test(text));
  // The stat that improved the most this week gets a star (stress counts when it drops).
  const gains = Object.entries(entry.delta)
    .filter(([k]) => PUBLIC_STATS.includes(k))
    .map(([k, v]) => [k, k === 'stress' ? -v : v]);
  const best = gains.reduce((top, item) => (item[1] > (top?.[1] ?? 0) ? item : top), null)?.[0];
  return (
    <>
      <div className="result-banner">
        <small>{entry.label}</small>
        <b>이번 주 결과</b>
      </div>
      <div className="stat-chips" role="list" aria-label="이번 주 능력치 변화">
        {Object.entries(entry.delta)
          .filter(([key]) => PUBLIC_STATS.includes(key))
          .map(([key, value]) => (
            <div className={`stat-chip ${key === best ? 'best' : ''}`} role="listitem" key={key}>
              <span>
                {key === best && '★ '}
                {STATS[key].name}
              </span>
              <b>
                <Delta value={value} stat={key} />
              </b>
              <small>
                {number(entry.beforeStats?.[key])} → {number(entry.afterStats?.[key])}
              </small>
            </div>
          ))}
        <div className="stat-chip money" role="listitem">
          <span>용돈</span>
          <b>
            {entry.moneyDelta > 0 ? '+' : ''}
            {entry.moneyDelta.toLocaleString()}
          </b>
          <small>원</small>
        </div>
      </div>
      {exams.length > 0 && (
        <div className="exam-cards" aria-label="이번 주 시험">
          {exams.map((exam) => (
            <div
              key={exam.id ?? `${exam.course}-${exam.kind}`}
              className={`exam-card ${exam.score >= 90 ? 'great' : exam.score < 60 ? 'low' : ''}`}
            >
              <small>
                {courses[exam.course]?.short ?? courses[exam.course]?.name} · {EXAM_KIND[exam.kind]}
              </small>
              <b>{Math.round(exam.score)}점</b>
            </div>
          ))}
        </div>
      )}
      {key.length > 0 && (
        <div className="result-messages">
          {key.slice(0, 4).map((text, i) => (
            <p key={i}>
              <span>{text.startsWith('완료') ? <Check size={14} /> : <Clock size={13} />}</span>
              {publicText(text)}
            </p>
          ))}
        </div>
      )}
      <details className="action-log">
        <summary>
          자세한 기록 보기 <ChevronDown size={14} />
        </summary>
        {entry.messages.map((text, i) => (
          <p key={`m${i}`} className="log-message">
            {publicText(text)}
          </p>
        ))}
        <ActivityReplay
          character={character}
          actions={[...entry.actions, ...(entry.nightActions ?? [])].sort(
            (a, b) => a.index - b.index,
          )}
        />
        {entry.actions.map((a) => (
          <div key={a.index}>
            <small>
              {DAYS[Math.floor(a.index / 3)]} · {SESSIONS[a.index % 3]}
            </small>
            <b>{activityName(a.activity)}</b>
            <span>
              {publicText(a.note)}
              <em className="action-deltas">
                {Object.entries(a.delta)
                  .filter(([key, v]) => PUBLIC_STATS.includes(key) && v !== 0)
                  .map(([stat, value]) => (
                    <span key={stat}>
                      {STATS[stat].name} <Delta value={value} stat={stat} />
                    </span>
                  ))}
              </em>
            </span>
          </div>
        ))}
      </details>
      {children}
      <button className="primary full sticky-confirm" onClick={onContinue}>
        확인 <ArrowRight size={16} />
      </button>
    </>
  );
}
export function RecordsPanel({ state, onRead, onStory }) {
  const [selected, setSelected] = useState(null);
  if (!state.history.length)
    return (
      <>
        <StoryLibrary state={state} onOpen={onStory} />
        <Empty>아직 진행 기록이 없습니다.</Empty>
      </>
    );
  // Winter has several entries for week 0, so records are picked by position.
  const entry = selected === null ? null : state.history[selected];
  return (
    <>
      {entry ? (
        <>
          <button className="subtle" onClick={() => setSelected(null)}>
            ← 전체 기록
          </button>
          <WeekResult
            entry={entry}
            character={state.character}
            onContinue={() => setSelected(null)}
            onRead={entry.week === 0 ? onRead : undefined}
          />
        </>
      ) : (
        <>
          <StoryLibrary state={state} onOpen={onStory} />
          <p className="dialog-lead">
            내가 보낸 {state.history.length}주의 기록. 한 주를 눌러 활동별 결과와 이유를 확인하세요.
          </p>
          <div className="records-list">
            {[...state.history.entries()].reverse().map(([position, h]) => (
              <button key={position} onClick={() => setSelected(position)}>
                <span className="record-week">
                  {String(position + 1).padStart(2, '0')}
                  <small>WEEK</small>
                </span>
                <span>
                  <b>{h.label}</b>
                  <small>
                    수학 {h.delta.math >= 0 ? '+' : ''}
                    {h.delta.math} · 스트레스 {h.delta.stress >= 0 ? '+' : ''}
                    {h.delta.stress} · {h.messages.filter((m) => m.startsWith('완료')).length}개
                    완료
                  </small>
                </span>
                <ArrowRight size={15} />
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
export function NoticesPanel({ state, onReview, onTask, onStory }) {
  const notices = state.notices.filter(
    (n) =>
      n.week === state.week &&
      (n.kind !== 'choice' || !state.pending.some((id) => events[id]?.name === n.title)),
  );
  return (
    <div className="notices-list">
      {notices.length
        ? notices.map((n) => (
            <article key={n.id} className={`kind-${n.kind ?? 'info'}`}>
              <small>
                {period(n.week).label} ·{' '}
                {n.kind === 'choice'
                  ? '선택 이벤트'
                  : n.kind === 'event'
                    ? '결과'
                    : n.kind === 'rumor'
                      ? '소문'
                      : '안내'}
              </small>
              <h3>{n.title}</h3>
              <p>{publicText(n.text)}</p>
              {n.chapter && onStory && (
                <button className="subtle" onClick={() => onStory(n.chapter)}>
                  이야기 읽기
                </button>
              )}
              {n.task && state.tasks[n.task] && onTask && (
                <button className="subtle" onClick={() => onTask(n.task)}>
                  할 일 보기
                </button>
              )}
              {onReview &&
                n.title === '실전 면접 기록' &&
                state.minigames.interview?.phase === 'finished' && (
                  <button className="subtle" onClick={() => onReview('interview_day')}>
                    답변 돌아보기
                  </button>
                )}
              {onReview &&
                n.title === '기숙사 고스톱 결과' &&
                state.minigames.cards?.phase === 'finished' && (
                  <button className="subtle" onClick={() => onReview('dorm_cards')}>
                    판 결과 보기
                  </button>
                )}
            </article>
          ))
        : !state.pending.length && <Empty>알림이 없습니다.</Empty>}
    </div>
  );
}
