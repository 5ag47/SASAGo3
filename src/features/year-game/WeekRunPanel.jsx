import ActivityReplay from './ActivityReplay.jsx';
import { DAYS } from '../../domain/catalog.js';
import { developerTime } from '../../domain/game-time.js';
import { SESSIONS } from './ui.jsx';
export default function WeekRunPanel({
  state,
  busy,
  onContinue,
  onTask,
  onSkip,
  onEvent,
  developer,
}) {
  const run = state.weekRun;
  if (!run) return null;
  // An event alert the player has already answered has nothing left to show.
  const waiting =
    run.waiting?.event && !state.pending.includes(run.waiting.event) ? null : run.waiting;
  const actions = [...run.actions, ...(run.nightActions ?? [])].sort((a, b) => a.index - b.index);
  return (
    <section className="week-run-panel">
      <ActivityReplay
        key={run.cursor}
        character={state.character}
        actions={actions}
        startAt={actions.length - 4}
      />
      {developer && !waiting && (
        <span className="event-kicker">
          {`${DAYS[Math.max(0, run.lastDay)]}요일 · ${developerTime(state).slice(11)}`}
        </span>
      )}
      {waiting && (
        <div className="run-alert">
          <small>
            {DAYS[Math.min(6, Math.floor(run.cursor / 3))]}요일 ·{' '}
            {run.cursor >= 21 ? '하루 마무리' : SESSIONS[run.cursor % 3]}
          </small>
          <h3>{waiting.kind === 'task' ? state.tasks[waiting.task].name : waiting.title}</h3>
          <p>{waiting.kind === 'task' ? '배정한 작업 시간입니다.' : waiting.text}</p>
        </div>
      )}
      {waiting?.kind === 'notice' && waiting.task && (
        <button className="subtle full" onClick={onTask}>
          할 일 보기
        </button>
      )}
      {waiting?.kind === 'notice' && waiting.event && (
        <button className="subtle full" onClick={() => onEvent(waiting.event)}>
          알림 열기
        </button>
      )}
      {waiting?.kind === 'task' ? (
        <>
          <button className="primary full" disabled={busy} onClick={onTask}>
            작업 이어하기
          </button>
          <details>
            <summary>이번 작업 중단</summary>
            <p>건너뛰면 이번 칸의 진척은 없어요.</p>
            <button className="subtle full" disabled={busy} onClick={onSkip}>
              작업을 중단하고 계속
            </button>
          </details>
        </>
      ) : (
        <button className="primary full sticky-confirm" disabled={busy} onClick={onContinue}>
          확인하고 계속
        </button>
      )}
    </section>
  );
}
