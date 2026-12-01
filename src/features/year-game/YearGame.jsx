import './hannah.css';
import { useState } from 'react';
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
import { roomBackground } from '../../assets.js';
import { DAYS, events, LAST_WEEK, period } from '../../domain/catalog.js';
import { ENDINGS } from '../../domain/engine.js';
import { pendingInterview } from '../../domain/minigames.js';
import { availableChapters, chapterProgress } from '../../domain/story.js';
import { weekDate } from '../../domain/calendar-date.js';
import { developerTime } from '../../domain/game-time.js';
import useGame from './useGame.js';
import useAudio from './useAudio.js';
import useWorldClock from './useWorldClock.js';
import useTutorial from './useTutorial.js';
import Setup from './Setup.jsx';
import Scene from './Scene.jsx';
import Planner from './Planner.jsx';
import SettingsPanel from './SettingsPanel.jsx';
import EventScene from './EventScene.jsx';
import { GamePanel, panelDefinition, NAV } from './panels/index.jsx';

export default function YearGame() {
  const game = useGame();
  const { state, busy, send, notify } = game;
  const audio = useAudio();
  const clock = useWorldClock();
  const testHour = Number(developerTime(state).slice(11, 13));
  const night = game.developer ? testHour < 7 || testHour >= 19 : clock.night;
  const tutorial = useTutorial(state, game.developer ? 'developer' : game.user);
  const [modal, setModal] = useState(null);
  const [guideStep, setGuideStep] = useState(null);
  const [pausedInterview, setPausedInterview] = useState(null);
  const canGuide =
    !state.weekRun && !state.ending && state.week <= LAST_WEEK && !game.issue && !game.conflict;
  const automaticGuide =
    !game.developer &&
    state.week === 0 &&
    !state.flags.tutorialStudy &&
    !tutorial.visited.includes('guide-dismissed');
  const guide = canGuide ? (guideStep ?? (automaticGuide ? 'open' : null)) : null;

  function dismissGuide() {
    tutorial.observe('guide-dismissed');
    setGuideStep('off');
  }

  function close() {
    if (modal?.type === 'planner' && guide === 'assign') setGuideStep('open');
    setModal(null);
  }
  function open(type) {
    if (['schedule', 'slot', 'planner'].includes(type)) type = 'planner';
    if (type === 'tutorial') {
      if (canGuide) setGuideStep('open');
      setModal(null);
      return;
    }
    if (type === 'planner') {
      tutorial.observe('schedule');
      if (guide === 'open') setGuideStep('assign');
    }
    tutorial.observe(type);
    setModal({ type });
  }
  const p = period(state.week);
  const gameDay = Math.min(6, Math.floor((state.weekRun?.cursor ?? 0) / 3));
  const gameDate = weekDate(state.week, gameDay).slice(5).replace('-', '.');
  function showRun(next) {
    const interview = pendingInterview(next);
    if (interview && next.weekRun?.waiting?.event === interview) openEvent(interview);
    else if (!next.weekRun) open('result');
    else if (['task', 'task_result'].includes(next.weekRun.waiting?.kind))
      setModal({ type: 'taskGame', taskId: next.weekRun.waiting.task });
    else open('running');
  }
  async function advance(skipTask = false) {
    const next = await send({ type: 'advance', ...(skipTask === true ? { skipTask: true } : {}) });
    if (next) {
      if (guide === 'start') dismissGuide();
      audio.cue();
      showRun(next);
    }
  }
  async function create(profile) {
    const next = await send({ type: 'create', profile });
    if (next) {
      tutorial.reset();
      setGuideStep(null);
      setModal({ type: 'story', chapterId: availableChapters(next)[0].id });
    }
  }
  function continueWeek() {
    const chapter = availableChapters(state).find(
      (c) => c.week === state.week && !chapterProgress(state, c.id).read,
    );
    if (chapter) setModal({ type: 'story', chapterId: chapter.id });
    else close();
  }
  async function choose(command) {
    const next = await send({ type: 'choose', ...command });
    if (!next) return;
    audio.cue();
    if (
      (command.event === 'dorm_cards' && next.minigames.cards) ||
      (events[command.event]?.kind === 'interview' && command.option !== 'skip')
    )
      setModal({ type: 'events', eventId: command.event });
    else if (!next.pending.includes(command.event)) next.weekRun ? open('running') : close();
  }
  const openEvent = (eventId) => setModal({ type: 'events', eventId });
  const assign = () => open('planner');
  const slot = () => open('planner');
  async function copyDay(sourceDay, days) {
    return Boolean(await send({ type: 'copy_day', sourceDay, days }));
  }
  function finishDeveloperAdvance(next) {
    const interview = pendingInterview(next);
    if (next.ending || next.week > LAST_WEEK) open('admissions');
    else if (interview) openEvent(interview);
    else open('developer');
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
    state.ending || state.week > LAST_WEEK
      ? open('admissions')
      : state.weekRun
        ? showRun(state)
        : advance();
  const interviewEvent =
    modal?.type === 'events' && events[modal.eventId]?.kind === 'interview' ? modal.eventId : null;
  const reviewingGame =
    modal?.type === 'events' &&
    ((modal.eventId === 'dorm_cards' && state.minigames.cards) || interviewEvent);
  const newEvent =
    !game.developer &&
    !state.ending &&
    state.pending.length &&
    state.pending[0] !== pausedInterview &&
    (!modal || ['running', 'events'].includes(modal.type)) &&
    !reviewingGame
      ? state.pending[0]
      : null;
  const activeEvent = interviewEvent ?? newEvent;
  const guiding = !activeEvent && ['open', 'assign', 'start'].includes(guide);
  const lobbyGuide = guiding && !modal;
  const plannerGuide =
    modal?.type === 'planner' && ['assign', 'start'].includes(guide) ? guide : null;
  const panel = panelDefinition(modal?.type);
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
          <Modal title="저장 설정" variant="settings" onClose={close} feedback={game.message}>
            <SettingsPanel game={game} audio={audio} onClose={close} />
          </Modal>
        )}
        {game.message && !modal && (
          <div className="toast" role="status">
            {game.message}
          </div>
        )}
      </>
    );
  return (
    <div
      className={`year-app immersive game-hud v2-game ${night ? 'world-night' : ''} ${state.week === 0 ? 'winter-home' : ''}`}
      style={{ '--world-bg': `url("${roomBackground(state.week, night)}")` }}
    >
      <main className="game-main">
        <section className={`game-window ${state.week >= 37 ? 'christmas' : ''}`}>
          <header className="window-toolbar">
            <div className="player-heading">
              <strong>{state.name}</strong>
              <span>{p.label}</span>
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
              <button disabled={guiding} onClick={() => open('notices')} aria-label="알림">
                <Bell size={22} />
                {state.pending.length > 0 && <i>!</i>}
              </button>
              {game.developer && (
                <button
                  disabled={guiding}
                  onClick={() => open('developer')}
                  aria-label="개발자 모드"
                >
                  <Code2 size={22} />
                </button>
              )}
              <button disabled={guiding} onClick={fullScreen} aria-label="전체 화면 전환">
                <Maximize2 size={21} />
              </button>
              <button disabled={guiding} onClick={() => open('settings')} aria-label="설정">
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
              inactive={guiding}
              onOpen={open}
              onTask={(taskId) => setModal({ type: 'tasks', taskId })}
            />
            <aside className="lobby-actions">
              <button
                className={`lobby-schedule ${lobbyGuide && guide === 'open' ? 'guide-target' : ''}`}
                data-tutorial="schedule"
                disabled={busy || (guiding && !(lobbyGuide && guide === 'open'))}
                onClick={() => open('planner')}
              >
                <PencilLine size={27} />
                <span>
                  자습 신청<small>이번 주 시간표</small>
                </span>
                <ChevronRight size={21} />
              </button>
              <button disabled={guiding} onClick={() => open('calendar')}>
                <CalendarDays size={24} />
                <span>학사 달력</span>
              </button>
              <div className="lobby-space" />
              <button
                className={`week-start ${lobbyGuide && guide === 'start' ? 'guide-target' : ''}`}
                disabled={busy || (guiding && !(lobbyGuide && guide === 'start'))}
                onClick={start}
              >
                <Play size={26} fill="currentColor" />
                <span>
                  {state.ending
                    ? '결말 보기'
                    : state.week > LAST_WEEK
                      ? '입시 결과'
                      : state.weekRun
                        ? '이어서 진행'
                        : '한 주 시작'}
                </span>
              </button>
            </aside>
            {lobbyGuide && (
              <div className="lobby-guide" role="region" aria-label="자습 연습">
                <span>
                  {guide === 'open'
                    ? '자습 신청을 눌러 첫 시간표를 만들어요.'
                    : '한 주 시작을 눌러 활동 결과를 확인해요.'}
                </span>
                <button className="subtle" onClick={dismissGuide}>
                  안내 건너뛰기
                </button>
              </div>
            )}
          </div>
          <footer className="game-menu">
            <nav aria-label="게임 메뉴">
              {NAV.map(([type, Icon, label]) => (
                <button key={type} disabled={guiding} onClick={() => open(type)}>
                  <Icon size={23} />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
            <button
              className="guide-reopen"
              disabled={!canGuide || guiding}
              onClick={() => open('tutorial')}
            >
              조작 안내
            </button>
          </footer>
        </section>
      </main>
      {game.message && !modal && !newEvent && (
        <div role="status" className="toast">
          {game.message}
        </div>
      )}
      {state.ending && !modal && !newEvent && (
        <section className="ending-ribbon">
          <strong>{ENDINGS[state.ending.id].title}</strong>
          <span>{state.ending.school}</span>
          <button onClick={() => open('admissions')}>결말 다시 보기</button>
        </section>
      )}
      {activeEvent && (
        <EventScene
          state={state}
          busy={busy}
          night={night}
          eventId={activeEvent}
          onChoose={choose}
          onDone={close}
          onPause={() => {
            setPausedInterview(activeEvent);
            close();
          }}
          feedback={game.message}
        />
      )}
      {modal && !activeEvent && (
        <div className={['story', 'events'].includes(modal.type) ? 'narrative-overlay' : ''}>
          <Modal
            key={modal.type === 'admissions' && state.ending ? 'ending' : modal.type}
            title={
              modal.type === 'planner'
                ? '자습 신청'
                : state.ending && modal.type === 'admissions'
                  ? '결말'
                  : panel.title
            }
            onClose={plannerGuide ? undefined : close}
            wide={modal.type === 'planner' || panel.wide}
            variant={modal.type}
            feedback={game.message}
          >
            {modal.type === 'planner' ? (
              <Planner
                state={state}
                busy={busy}
                send={send}
                onStart={start}
                onClose={close}
                guideStep={plannerGuide}
                onPractice={() => setGuideStep('start')}
                onSkipGuide={dismissGuide}
              />
            ) : (
              <GamePanel
                context={{
                  state,
                  modal,
                  game,
                  audio,
                  night,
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
            )}
          </Modal>
        </div>
      )}
    </div>
  );
}
