import './hannah.css';
import { useEffect, useState } from 'react';
import {
  Bell,
  CalendarDays,
  ChevronRight,
  Code2,
  Maximize2,
  PencilLine,
  Play,
  Settings,
  Wallet,
} from 'lucide-react';
import Modal from '../../components/Modal.jsx';
import { dayRoom, nightRoom } from '../../assets.js';
import { choiceDeadline, DAYS, period } from '../../domain/catalog.js';
import { ENDINGS } from '../../domain/engine.js';
import { availableChapters, chapterProgress, currentChapters } from '../../domain/story.js';
import { weekDate } from '../../domain/calendar-date.js';
import { winterDate, winterIndex, winterLabel } from '../../domain/winter.js';
import { seasonAt } from '../../domain/senior-year.js';
import { developerTime } from '../../domain/game-time.js';
import useGame from './useGame.js';
import useAudio from './useAudio.js';
import useWorldClock from './useWorldClock.js';
import useTutorial from './useTutorial.js';
import Setup from './Setup.jsx';
import Scene from './Scene.jsx';
import Planner from './Planner.jsx';
import SettingsPanel from './SettingsPanel.jsx';
import EventScene, { AftermathScene, StoryScene } from './EventScene.jsx';
import { GamePanel, panelDefinition, NAV } from './panels/index.jsx';

export default function YearGame() {
  const game = useGame();
  const { state, busy, send, notify } = game;
  const audio = useAudio();
  const clock = useWorldClock();
  const testHour = Number(developerTime(state).slice(11, 13));
  const night = game.developer ? testHour < 7 || testHour >= 19 : clock.night;
  const tutorial = useTutorial(state, game.user);
  const [modal, setModal] = useState(null);
  // First-week coach: each step advances when the player actually does it, never through
  // a "next" button. `undefined` means "not decided yet": a fresh game starts the coach.
  const [coachStep, setCoachStep] = useState(undefined);
  const coach =
    coachStep !== undefined
      ? coachStep
      : state.created &&
          state.week === 0 &&
          winterIndex(state) === 0 &&
          !state.history.length &&
          !state.weekRun
        ? 'open'
        : null;
  // What happened right after a choice, shown as a short scene before play resumes.
  const [aftermath, setAftermath] = useState(null);
  // At most one choice pops up by itself per week, so choices do not come back to back.
  // Others wait in 알림; one that is due this week still shows.
  const [autoShown, setAutoShown] = useState({});
  useCoachTarget(modal ? null : coach === 'open' ? '.lobby-schedule' : null);
  useCoachTarget(
    modal?.type !== 'planner'
      ? null
      : coach === 'fill'
        ? '.palette-items [data-math]'
        : coach === 'start'
          ? '.schedule-footer .primary'
          : null,
  );
  const close = () => {
    if (coach === 'result' && modal?.type === 'result') setCoachStep(null);
    setModal(null);
  };
  function open(type) {
    if (['schedule', 'slot', 'planner'].includes(type)) type = 'planner';
    if (type === 'tutorial') {
      setCoachStep('open');
      return setModal(null);
    }
    if (type === 'planner' && coach === 'open') setCoachStep('fill');
    tutorial.observe(type);
    setModal({ type });
  }
  // The first plan is filled by hand: three slots placed one by one, not a preset.
  const [placed, setPlaced] = useState(0);
  async function plannerSend(command) {
    const next = await send(command);
    if (next && coach === 'fill' && command.type === 'plan') {
      setPlaced(placed + 1);
      if (placed + 1 >= COACH_SLOTS) setCoachStep('start');
    }
    return next;
  }
  const winter = state.week === 0;
  const weekKey = `${state.week}-${winterIndex(state)}`;
  const weekLabel = winter ? winterLabel(winterIndex(state)) : period(state.week).label;
  // Season mood: exam and application weeks look tense, vacations relaxed.
  const season = seasonAt(state.week);
  const mood = season.vacation ? 'vacation' : season.pressure >= 1.4 ? 'crunch' : 'normal';
  const gameDay = Math.min(6, Math.floor((state.weekRun?.cursor ?? 0) / 3));
  const gameDate = (
    winter ? winterDate(winterIndex(state), gameDay) : weekDate(state.week, gameDay)
  )
    .slice(5)
    .replace('-', '.');
  function showRun(next) {
    if (!next.weekRun) open('result');
    else if (['task', 'task_result'].includes(next.weekRun.waiting?.kind))
      setModal({ type: 'taskGame', taskId: next.weekRun.waiting.task });
    else open('running');
  }
  async function advance(skipTask = false) {
    const next = await send({ type: 'advance', ...(skipTask === true ? { skipTask: true } : {}) });
    if (next && ['open', 'fill', 'start'].includes(coach)) setCoachStep('result');
    if (next) {
      audio.cue();
      showRun(next);
    }
  }
  async function create(profile) {
    const next = await send({ type: 'create', profile });
    if (next) {
      tutorial.reset();
      setCoachStep(undefined);
      setPlaced(0);
      setModal({ type: 'story', chapterId: availableChapters(next)[0].id });
    }
  }
  function continueWeek() {
    const chapter = currentChapters(state).find((c) => !chapterProgress(state, c.id).read);
    if (chapter) setModal({ type: 'story', chapterId: chapter.id });
    else close();
  }
  async function choose(command) {
    const seen = new Set(state.notices.map((n) => n.id));
    const next = await send({ type: 'choose', ...command });
    if (!next) return;
    audio.cue();
    if (
      (command.event === 'dorm_cards' && next.minigames.cards) ||
      (command.event === 'interview_day' && next.minigames.interview)
    )
      return setModal({ type: 'events', eventId: command.event });
    if (next.pending.includes(command.event)) return;
    // Real outcomes only; "선택 · …" entries just log which option was picked.
    const results = next.notices.filter(
      (n) => !seen.has(n.id) && n.kind === 'event' && !n.text.startsWith('선택 · '),
    );
    if (results.length) setAftermath({ lines: results, resume: Boolean(next.weekRun) });
    else if (next.weekRun) open('running');
    else close();
  }
  function finishAftermath() {
    const resume = aftermath?.resume;
    setAftermath(null);
    resume ? open('running') : close();
  }
  const openEvent = (eventId) => setModal({ type: 'events', eventId });
  const assign = () => open('planner');
  const slot = () => open('planner');
  async function copyDay(sourceDay, days) {
    return Boolean(await send({ type: 'copy_day', sourceDay, days }));
  }
  function finishDeveloperAdvance(next) {
    next.ending || next.week > 40 ? open('admissions') : open('developer');
  }
  async function fullScreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      notify('이 브라우저에서는 전체 화면을 사용할 수 없어요.');
    }
  }
  const start = () =>
    state.ending || state.week > 40
      ? open('admissions')
      : state.weekRun
        ? showRun(state)
        : advance();
  const reviewingGame =
    modal?.type === 'events' &&
    ((modal.eventId === 'dorm_cards' && state.minigames.cards) ||
      (modal.eventId === 'interview_day' && state.minigames.interview));
  // The winter practice week is for learning to plan; the study-group recruitment waits
  // until March (it stays answerable from 알림, and its deadline is week 4).
  const deferred = (id) => state.week === 0 && id === 'winter_study';
  const spaced = (id) =>
    !autoShown[weekKey] || autoShown[weekKey] === id || choiceDeadline(id) <= state.week;
  const firstEvent = state.pending.find((id) => !deferred(id) && spaced(id));
  const newEvent =
    !game.developer &&
    !aftermath &&
    firstEvent &&
    (!modal || ['running', 'events'].includes(modal.type)) &&
    !reviewingGame
      ? firstEvent
      : null;
  useEffect(() => {
    if (newEvent && !autoShown[weekKey])
      setAutoShown((shown) => ({ ...shown, [weekKey]: newEvent }));
  }, [newEvent, weekKey, autoShown]);
  if (!state.created || (game.mode === 'server' && !game.user))
    return (
      <>
        <Setup
          onCreate={create}
          seed={state.seed}
          busy={busy}
          mode={game.mode}
          onLogin={game.login}
          loginRequired={game.mode === 'server' && !game.user}
          developer={game.developer}
          developerAvailable={game.developerAvailable}
        />
        {game.issue && (
          <div className="boot-issue" role="alert">
            {game.issue}
            <button onClick={() => open('settings')}>저장 설정</button>
          </div>
        )}
        {modal?.type === 'settings' && (
          <Modal title="저장 설정" onClose={close}>
            <SettingsPanel game={game} audio={audio} onClose={close} />
          </Modal>
        )}
        {game.message && (
          <div className="toast" role="status">
            {game.message}
          </div>
        )}
      </>
    );
  return (
    <div
      className={`year-app immersive game-hud v2-game season-${mood} ${night ? 'world-night' : ''}`}
      style={{ '--world-bg': `url("${night ? nightRoom : dayRoom}")` }}
    >
      <main className="game-main">
        <section className={`game-window ${state.week >= 37 ? 'christmas' : ''}`}>
          <header className="window-toolbar">
            <div className="player-heading">
              <strong>{state.name}</strong>
              <span>{weekLabel}</span>
              {mood !== 'normal' && season.label && (
                <em className={`season-badge ${mood}`}>{season.label}</em>
              )}
              <b>
                {gameDate} {DAYS[gameDay]}
              </b>
              {game.developer && <em>TEST · {developerTime(state).slice(11)}</em>}
            </div>
            <div className="hud-tools">
              <span className="wallet">
                <Wallet size={19} />
                <b>{state.money.toLocaleString()}원</b>
              </span>
              <button onClick={() => open('notices')} aria-label="알림">
                <Bell size={22} />
                {state.pending.length > 0 && <i>!</i>}
              </button>
              {game.developer && (
                <button onClick={() => open('developer')} aria-label="개발자 모드">
                  <Code2 size={22} />
                </button>
              )}
              <button onClick={fullScreen} aria-label="전체 화면 전환">
                <Maximize2 size={21} />
              </button>
              <button onClick={() => open('settings')} aria-label="설정">
                <Settings size={22} />
              </button>
            </div>
          </header>
          {(game.issue || game.conflict) && (
            <div role="alert" className="save-alert">
              {game.issue ?? '다른 창에서 기록이 바뀌었습니다.'}
              <button onClick={game.updateRequired ? game.refreshClient : game.reload}>
                최신 기록 불러오기
              </button>
              <button onClick={() => open('settings')}>저장 설정</button>
            </div>
          )}
          <div className="game-content">
            <Scene
              state={state}
              night={night}
              onOpen={open}
              onTask={(taskId) => setModal({ type: 'tasks', taskId })}
            />
            <aside className="lobby-actions">
              <button
                className="lobby-schedule"
                data-tutorial="schedule"
                onClick={() => open('planner')}
              >
                <PencilLine size={27} />
                <span>
                  자습 신청<small>이번 주 시간표</small>
                </span>
                <ChevronRight size={21} />
              </button>
              <button onClick={() => open('calendar')}>
                <CalendarDays size={24} />
                <span>학사 달력</span>
              </button>
              <div className="lobby-space" />
              <button className="week-start" disabled={busy} onClick={start}>
                <Play size={26} fill="currentColor" />
                <span>
                  {state.ending || state.week > 40
                    ? '한 해 결산'
                    : state.weekRun
                      ? '이어서 진행'
                      : '한 주 시작'}
                </span>
              </button>
            </aside>
            {!modal && !newEvent && (
              <WeekSplash
                key={weekKey}
                title={weekLabel}
                season={mood !== 'normal' && season.label}
              />
            )}
            {coach && COACH[coach].lobby && !modal && !newEvent && (
              <CoachNote step={coach} onSkip={() => setCoachStep(null)} />
            )}
          </div>
          <footer className="game-menu">
            <nav aria-label="게임 메뉴">
              {NAV.map(([type, Icon, label]) => (
                <button key={type} onClick={() => open(type)}>
                  <Icon size={23} />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
            <button className="guide-reopen" onClick={() => open('tutorial')}>
              조작 안내
            </button>
          </footer>
        </section>
      </main>
      {game.message && (
        <div role="status" className="toast">
          {game.message}
        </div>
      )}
      {state.ending && !modal && (
        <section className="ending-ribbon">
          <strong>{ENDINGS[state.ending.id].title}</strong>
          <span>{state.ending.school}</span>
          <button onClick={() => open('yearReport')}>결산 보기</button>
        </section>
      )}
      {aftermath && (
        <AftermathScene
          state={state}
          night={night}
          lines={aftermath.lines}
          onDone={finishAftermath}
        />
      )}
      {newEvent && (
        <EventScene
          state={state}
          busy={busy}
          night={night}
          eventId={newEvent}
          onChoose={choose}
          onDone={close}
        />
      )}
      {modal?.type === 'story' && !newEvent && (
        <StoryScene
          state={state}
          busy={busy}
          night={night}
          chapterId={modal.chapterId}
          onProgress={(action) => send({ type: 'story', chapter: modal.chapterId, action })}
          onNavigate={(target) => open(target === 'tutorial' ? 'planner' : target)}
          onClose={close}
        />
      )}
      {modal && modal.type !== 'story' && !newEvent && (
        <div className={modal.type === 'events' ? 'narrative-overlay' : ''}>
          <Modal
            title={modal.type === 'planner' ? '자습 신청' : panelDefinition(modal.type).title}
            onClose={close}
            wide={modal.type === 'planner' || panelDefinition(modal.type).wide}
          >
            {modal.type === 'planner' ? (
              <>
                {['fill', 'start'].includes(coach) && (
                  <CoachNote
                    step={coach}
                    progress={coach === 'fill' ? `${placed}/${COACH_SLOTS}` : null}
                    onSkip={() => setCoachStep(null)}
                  />
                )}
                <Planner
                  state={state}
                  busy={busy}
                  initialTab={coach === 'fill' ? 'study' : 'task'}
                  send={plannerSend}
                  onStart={start}
                  onClose={close}
                />
              </>
            ) : (
              <>
                {modal.type === 'result' && coach === 'result' && (
                  <CoachNote step="result" onSkip={() => setCoachStep(null)} />
                )}
                <GamePanel
                  context={{
                    state,
                    modal,
                    game,
                    audio,
                    tutorial,
                    ui: {
                      copyDay,
                      slot,
                      assign,
                      choose,
                      close,
                      advance,
                      open,
                      openEvent,
                      continueWeek,
                      lesson: (lesson) => {
                        tutorial.visit(lesson.id);
                        close();
                      },
                      setModal,
                      finishDeveloperAdvance,
                    },
                  }}
                />
              </>
            )}
          </Modal>
        </div>
      )}
    </div>
  );
}

const COACH = {
  open: { n: 1, lobby: true, text: '자습 신청을 눌러 이번 주 계획을 짜 보자!' },
  fill: { n: 2, text: '칸을 고르고 오른쪽 수학 과목을 눌러 직접 채워 보자!' },
  start: { n: 3, text: '준비 끝! 한 주 시작!' },
  result: { n: 4, text: '+, − 가 이번 주 능력치 변화예요.' },
};
// A title card that sweeps across the lobby when a new week begins, then gets out of the way.
function WeekSplash({ title, season }) {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setShown(false), 1900);
    return () => clearTimeout(timer);
  }, []);
  if (!shown) return null;
  return (
    <div className="week-splash" aria-hidden="true">
      <b>{title.replace('겨울방학 · ', '')}</b>
      {season && <small>{season}</small>}
    </div>
  );
}
const COACH_SLOTS = 3;
function CoachNote({ step, progress, onSkip }) {
  return (
    <div className={`coach-note ${COACH[step].lobby ? 'lobby' : ''}`} role="status">
      <b>첫 주 {COACH[step].n}/4</b>
      <span>
        {COACH[step].text}
        {progress && <em className="coach-progress"> {progress}</em>}
      </span>
      <button onClick={onSkip}>{step === 'result' ? '확인' : '안내 끄기'}</button>
    </div>
  );
}
// Outlines the element the coach is pointing at. Clicking anything else is harmless:
// the coach just waits until the player does the step.
function useCoachTarget(selector) {
  useEffect(() => {
    if (!selector) return;
    const node = document.querySelector(selector);
    node?.classList.add('coach-target');
    return () => node?.classList.remove('coach-target');
  }, [selector]);
}
