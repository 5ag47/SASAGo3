import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createServer } from 'vite';
import { createGame, transition } from '../../src/domain/engine.js';
import { beginWeek } from '../../src/domain/events.js';
import { DEVELOPER_SAVE_KEY } from '../../src/platform/local-save.js';
import { SAVE_KEY } from '../../src/domain/state.js';
import { lastWinter } from '../helpers/task-games.js';

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false },
  esbuild: { jsx: 'automatic' },
  optimizeDeps: { noDiscovery: true, include: [], entries: [] },
  appType: 'custom',
  logLevel: 'error',
});
const { default: EventDialog } = await vite.ssrLoadModule(
  '/src/features/year-game/EventDialog.jsx',
);
const { default: DayCopy } = await vite.ssrLoadModule('/src/features/year-game/DayCopy.jsx');
const { default: YearGame } = await vite.ssrLoadModule('/src/features/year-game/YearGame.jsx');
const { default: TaskGamePanel } = await vite.ssrLoadModule(
  '/src/features/year-game/TaskGamePanel.jsx',
);
const { default: TaskEditor } = await vite.ssrLoadModule('/tools/task-editor/TaskEditor.jsx');
const { default: StoryPanel } = await vite.ssrLoadModule('/src/features/year-game/StoryPanel.jsx');
const { default: Scene } = await vite.ssrLoadModule('/src/features/year-game/Scene.jsx');
const { CoursesPanel } = await vite.ssrLoadModule('/src/features/year-game/CoursesPanel.jsx');
const { default: Setup } = await vite.ssrLoadModule('/src/features/year-game/Setup.jsx');
const { default: SettingsPanel } = await vite.ssrLoadModule(
  '/src/features/year-game/SettingsPanel.jsx',
);
const { availableChapters } = await vite.ssrLoadModule('/src/domain/story.js');
const { default: CalendarEditor } = await vite.ssrLoadModule(
  '/tools/task-editor/CalendarEditor.jsx',
);
const { AdmissionsPanel } = await vite.ssrLoadModule('/src/features/year-game/AdmissionsPanel.jsx');
const { calendar } = await vite.ssrLoadModule('/src/domain/calendar-date.js');
test.after(() => vite.close());
function fresh() {
  return createGame({ name: '화면 테스트', character: 'boy', role: 'steady', major: 'math' });
}
async function mount(t, url = 'https://game.example') {
  const dom = new JSDOM('<div id="root"></div>', { url });
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  for (const name of [
    'window',
    'document',
    'navigator',
    'localStorage',
    'sessionStorage',
    'FormData',
  ])
    Object.defineProperty(globalThis, name, { configurable: true, value: dom.window[name] });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  const root = createRoot(document.getElementById('root'));
  t.after(async () => {
    await act(async () => root.unmount());
    dom.window.close();
    for (const name of [
      'window',
      'document',
      'navigator',
      'localStorage',
      'sessionStorage',
      'FormData',
      'IS_REACT_ACT_ENVIRONMENT',
    ]) {
      if (previous[name]) Object.defineProperty(globalThis, name, previous[name]);
      else delete globalThis[name];
    }
  });
  return async (component, props) =>
    act(async () => root.render(component ? React.createElement(component, props) : null));
}
const click = async (button) => act(async () => button.click());
test('calendar authoring exposes actual dates and known source bindings while an incomplete new record cannot export', async (t) => {
  const render = await mount(t);
  await render(CalendarEditor, {
    initial: {
      ...calendar,
      example_day: { kind: 'entry', name: '일정 예시', type: 'note', date: '2026-04-14' },
    },
  });
  assert.equal(document.querySelector('input[type="date"]').value, '2026-04-14');
  assert.ok(
    [...document.querySelectorAll('option')].some((option) => option.value === 'deadline:thesis'),
  );
  await click(
    [...document.querySelectorAll('button')].find((button) => button.textContent === '일정 추가'),
  );
  assert.equal(document.querySelector('header button').disabled, true);
  assert.match(document.body.textContent, /입력 검사/);
});
test('the common admissions screen shows accumulated evidence and neutral preparation status without blaming the player', async (t) => {
  const render = await mount(t),
    state = fresh();
  state.week = 25;
  state.recommendation = {
    teacher: 'math',
    status: 'preparing',
    progress: 1,
    quality: null,
    dueAt: null,
  };
  let direction;
  await render(AdmissionsPanel, {
    state,
    busy: false,
    onDirection: (value) => {
      direction = value;
    },
  });
  assert.equal(document.querySelectorAll('.route-comparison > article').length, 3);
  assert.match(document.body.textContent, /자료 확인 중/);
  assert.doesNotMatch(document.body.textContent, /생기부가 안 좋|추천서를 잘 안|피드백 관계/);
  await click(document.querySelector('.admission-directions button'));
  assert.equal(direction, 'dream');
});
test('both original characters appear at new-game setup and a failed second image can reload without changing selection', async (t) => {
  const render = await mount(t);
  await render(Setup, { onCreate() {}, busy: false, mode: 'local', loginRequired: false });
  const first = document.querySelector('button[aria-label="캐릭터 1 선택"]');
  const second = document.querySelector('button[aria-label="캐릭터 2 선택"]');
  assert.ok(first && second);
  assert.notEqual(first.querySelector('img').src, second.querySelector('img').src);
  assert.match(second.querySelector('img').src, /character-02\.png/);
  await act(async () => second.querySelector('img').dispatchEvent(new window.Event('error')));
  assert.ok(document.querySelector('[role="alert"]'));
  await click(document.querySelector('button[aria-label="캐릭터 2 이미지 다시 불러오기"]'));
  assert.equal(first.getAttribute('aria-pressed'), 'true');
  assert.match(second.querySelector('img').src, /reload=1/);
  await act(async () => second.querySelector('img').dispatchEvent(new window.Event('load')));
  await click(second);
  assert.equal(second.getAttribute('aria-pressed'), 'true');
  assert.match(second.querySelector('img').src, /character-02\.png/);
  assert.doesNotMatch(document.body.textContent, /남학생|여학생/);
});
test('settings expose no character selector after a game has started', async (t) => {
  const render = await mount(t);
  await render(SettingsPanel, {
    game: { state: fresh(), busy: false, mode: 'local' },
    audio: { playing: false, volume: 30 },
  });
  assert.equal(document.querySelector('[aria-label="캐릭터 선택"]'), null);
  assert.equal(document.querySelectorAll('.avatar-options').length, 0);
});
test('story UI resumes a saved page, allows skipping and replays without changing game state', async (t) => {
  const render = await mount(t);
  let state = fresh(),
    calls = 0,
    closed = 0;
  const chapter = availableChapters(state)[0];
  const props = () => ({
    state,
    chapter,
    onProgress(action) {
      calls++;
      state = transition(state, { type: 'story', chapter: chapter.id, action });
      return state;
    },
    onClose() {
      closed++;
    },
    onNavigate() {},
  });
  await render(StoryPanel, { ...props(), busy: true });
  assert.equal(document.querySelector('.vn-controls .vn-next').disabled, true);
  await render(StoryPanel, props());
  await click(document.querySelector('.vn-controls .vn-next'));
  await render(null);
  state = JSON.parse(JSON.stringify(state));
  await render(StoryPanel, props());
  assert.match(document.querySelector('.vn-progress').textContent, /2 \/ 4/);
  // 이전 shows the earlier line without touching the saved progress.
  const beforeBack = calls;
  await click(document.querySelector('.vn-controls button'));
  assert.match(document.querySelector('.vn-progress').textContent, /1 \/ 4/);
  assert.equal(calls, beforeBack);
  await click(document.querySelector('.vn-controls .vn-next'));
  assert.equal(calls, beforeBack);
  assert.match(document.querySelector('.vn-progress').textContent, /2 \/ 4/);
  await click(document.querySelector('.vn-controls .vn-skip'));
  assert.equal(closed, 1);
  assert.equal(state.story[chapter.id].read, true);
  const priorCalls = calls;
  await render(null);
  await render(StoryPanel, props());
  assert.match(document.querySelector('.vn-progress').textContent, /1 \/ 4/);
  await click(document.querySelector('.vn-controls .vn-next'));
  assert.equal(calls, priorCalls);
});
test('pattern task UI responds immediately, resumes and confirms completion at planned time', async (t) => {
  const render = await mount(t);
  let state = fresh(),
    continued = false;
  state.tasks['practice-report'].target = 1;
  state.tasks['practice-report'].module = { id: 'pattern_v2', params: {} };
  state.plan = Array.from({ length: 21 }, (_, index) =>
    index === 0
      ? { activity: 'task', target: 'practice-report' }
      : { activity: 'sleep', target: null },
  );
  state = transition(state, { type: 'advance' });
  const props = () => ({
    task: state.tasks['practice-report'],
    state,
    draftKey: 'ui-pattern-draft',
    onBack() {},
    onAssign() {
      throw Error('completed work must not ask for scheduling');
    },
    onContinue() {
      continued = true;
    },
    onAction(action) {
      state = transition(state, { type: 'task_game', task: 'practice-report', action });
      return state;
    },
  });
  await render(TaskGamePanel, props());
  await click(document.querySelector('.primary'));
  await render(TaskGamePanel, props());
  const goal = [...state.tasks['practice-report'].moduleData.goal];
  assert.equal(document.querySelectorAll('.task-pattern-grid .lit').length, 4);
  await click(document.querySelector('.primary'));
  await render(TaskGamePanel, props());
  assert.equal(document.querySelectorAll('.task-pattern-grid .lit').length, 0);
  for (const cell of goal) {
    await click(document.querySelectorAll('.task-pattern-grid button')[cell]);
    await render(TaskGamePanel, props());
  }
  await render(null);
  state = JSON.parse(JSON.stringify(state));
  await render(TaskGamePanel, props());
  assert.equal(document.querySelectorAll('.task-pattern-grid .lit').length, 4);
  await click(document.querySelector('.primary'));
  await render(TaskGamePanel, props());
  assert.match(document.body.textContent, /과제 완료/);
  await click(document.querySelector('.primary'));
  assert.equal(continued, true);
});
test('the authoring editor exposes task group membership and the two playable example modules', async (t) => {
  const render = await mount(t);
  const sample = {
    test_task: {
      kind: 'task',
      name: '검증 과제',
      description: '',
      week: 1,
      deadline: 2,
      target: 1,
    },
    test_group: {
      kind: 'group',
      name: '검증 그룹',
      members: ['test_task'],
      module: { id: 'order_v1', params: {} },
    },
  };
  await render(TaskEditor, { initial: sample });
  const groupButton = [...document.querySelectorAll('nav button')].find((button) =>
    button.textContent.includes('검증 그룹'),
  );
  await click(groupButton);
  assert.match(document.body.textContent, /1개 과제에 모듈 적용/);
  assert.equal(document.querySelectorAll('.group-members input:checked').length, 1);
  assert.ok(
    [...document.querySelectorAll('option')].some((option) => option.value === 'pattern_v2'),
  );
  assert.ok([...document.querySelectorAll('option')].some((option) => option.value === 'order_v1'));
});
test('first-week coach advances only when the player does each step, and can be reopened', async (t) => {
  const render = await mount(t),
    state = fresh();
  state.pending = [];
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  await render(YearGame);
  const note = () => document.querySelector('.coach-note')?.textContent ?? '';
  assert.equal(document.querySelector('dialog'), null);
  assert.match(note(), /1\/4.*자습 신청/);
  // Opening another menu is harmless: the coach waits.
  await click(document.querySelector('.game-menu nav button'));
  assert.equal(document.body.textContent.includes('문제가 생겼어요'), false);
  await click(document.querySelector('.modal [aria-label="닫기"]'));
  assert.match(note(), /1\/4/);
  await click(document.querySelector('.lobby-schedule'));
  assert.ok(document.querySelector('.planner2'));
  // The first plan is filled by hand: the math subject is highlighted, three slots needed.
  assert.match(note(), /2\/4.*직접 채워.*0\/3/);
  const math = document.querySelector('.planner2-brushes [data-math]');
  assert.ok(math.classList.contains('coach-target'));
  await click(math);
  const cells = [...document.querySelectorAll('.planner2-cell')].filter(
    (cell) => !cell.disabled && / 1자 /.test(cell.getAttribute('aria-label')),
  );
  const paint = async (cell) =>
    act(async () => {
      cell.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, button: 0 }));
      window.dispatchEvent(new window.MouseEvent('pointerup', { bubbles: true }));
    });
  await paint(cells[0]);
  assert.match(note(), /1\/3/);
  await paint(cells[1]);
  await paint(cells[2]);
  assert.match(note(), /3\/4.*한 주 시작/);
  await click(
    [...document.querySelectorAll('.coach-note button')].find((b) => b.textContent === '안내 끄기'),
  );
  assert.equal(document.querySelector('.coach-note'), null);
  await click(document.querySelector('.planner2-footer .subtle'));
  await click(document.querySelector('.guide-reopen'));
  assert.match(note(), /1\/4/);
});

test('ordinary play automatically completes scheduled report work without a mini-game', async (t) => {
  const render = await mount(t),
    state = transition(lastWinter(fresh()), { type: 'preset', preset: 'balanced' });
  state.pending = [];
  // This test is about task work; the Sunday placement test is covered separately.
  state.flags.eventDeliveries = { ...state.flags.eventDeliveries, story_initial_test: true };
  state.plan[1] = { activity: 'task', target: 'practice-report' };
  state.plan[2] = { activity: 'task', target: 'practice-report' };
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  await render(YearGame);
  await click(document.querySelector('.week-start'));
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  assert.equal(saved.week, 1);
  assert.equal(saved.tasks['practice-report'].status, 'completed');
  assert.equal(document.querySelector('.task-game-panel'), null);
  assert.match(document.querySelector('dialog').textContent, /주간 결과/);
});

test('interview UI resumes the next unanswered question after remount and displays the completed review', async (t) => {
  const render = await mount(t);
  let state = fresh();
  state.week = 36;
  state.pending = ['interview_day'];
  const answers = [];
  const props = () => ({
    state,
    eventId: 'interview_day',
    onDone() {},
    onChoose(command) {
      answers.push(command);
      state = transition(state, { type: 'choose', ...command });
    },
  });
  await render(EventDialog, props());
  await click(document.querySelectorAll('.choice-row')[1]);
  assert.deepEqual(answers[0], { event: 'interview_day', option: 'answer:1' });
  await render(null);
  state = JSON.parse(JSON.stringify(state));
  await render(EventDialog, props());
  assert.match(document.body.textContent, /질문 2 \/ 3/);
  await click(document.querySelectorAll('.choice-row')[2]);
  await render(EventDialog, props());
  await click(document.querySelectorAll('.choice-row')[0]);
  await render(EventDialog, props());
  assert.equal(document.querySelectorAll('.interview-review li').length, 3);
  assert.equal(document.querySelectorAll('.choice-row').length, 0);
  assert.match(document.body.textContent, /내 답변/);
});

test('card UI shows playable hands, disables them during save, and resumes the same board after remount', async (t) => {
  const render = await mount(t);
  let state = fresh();
  state.week = 38;
  state.pending = [];
  beginWeek(state);
  state = transition(state, { type: 'choose', event: 'dorm_cards', option: 'play' });
  let move;
  const props = (busy = false) => ({
    state,
    eventId: 'dorm_cards',
    busy,
    onDone() {},
    onChoose(command) {
      move = command;
      state = transition(state, { type: 'choose', ...command });
    },
  });
  await render(EventDialog, props(true));
  assert.equal(document.querySelectorAll('.card-hand button').length, 3);
  assert.ok([...document.querySelectorAll('.card-hand button')].every((button) => button.disabled));
  await render(EventDialog, props());
  await click(document.querySelector('.card-hand button'));
  assert.match(move.option, /^card:\d+$/);
  await render(null);
  state = JSON.parse(JSON.stringify(state));
  await render(EventDialog, props());
  assert.match(document.body.textContent, /2 \/ 8턴/);
  assert.equal(document.querySelectorAll('.card-move-log li').length, 1);
});

test('day copy UI requires a selected destination and sends a single command including Sunday', async (t) => {
  const render = await mount(t);
  let submitted;
  await render(DayCopy, {
    state: fresh(),
    sourceDay: 0,
    onCopy: async (...args) => {
      submitted = args;
      return true;
    },
  });
  await click(document.querySelector('.day-copy-toggle'));
  assert.equal(document.querySelector('.day-copy-body .primary').disabled, true);
  const sunday = [...document.querySelectorAll('.day-copy-targets label')].find(
    (label) => label.textContent === '일',
  );
  await click(sunday.querySelector('input'));
  assert.match(document.querySelector('.day-copy-body .primary').textContent, /1일 · 4칸/);
  await click(document.querySelector('.day-copy-body .primary'));
  assert.deepEqual(submitted, [0, [6]]);
  assert.equal(document.querySelector('.day-copy-body'), null);
});

test('the complete game keeps the interview result open and supports closing and resuming before the last answer', async (t) => {
  const render = await mount(t);
  const state = fresh();
  state.week = 36;
  state.pending = ['interview_day'];
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  await render(YearGame);
  const openInterview = async () => {
    await click(document.querySelector('button[aria-label="알림"]'));
    await click(document.querySelector('.pending-notices button'));
  };
  await openInterview();
  await click(document.querySelectorAll('dialog .choice-row')[1]);
  assert.match(document.querySelector('dialog').textContent, /질문 2 \/ 3/);
  await click(document.querySelector('dialog button[aria-label="닫기"]'));
  await openInterview();
  assert.match(document.querySelector('dialog').textContent, /질문 2 \/ 3/);
  await click(document.querySelectorAll('dialog .choice-row')[2]);
  await click(document.querySelectorAll('dialog .choice-row')[0]);
  assert.equal(document.querySelectorAll('dialog .interview-review li').length, 3);
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  assert.equal(saved.minigames.interview.phase, 'finished');
  assert.ok(!saved.pending.includes('interview_day'));
  await click(document.querySelector('dialog .interview-game > button'));
  assert.equal(document.querySelector('dialog'), null);
});

test('lobby character and bubble both change dialogue without changing game state', async (t) => {
  const render = await mount(t),
    state = fresh(),
    before = structuredClone(state);
  await render(Scene, { state, night: false, onOpen() {}, onTask() {} });
  // The bubble is hidden until the character is tapped.
  assert.equal(document.querySelector('.lobby-speech.show'), null);
  const first = document.querySelector('.lobby-speech').textContent;
  await click(document.querySelector('.avatar'));
  assert.ok(document.querySelector('.lobby-speech.show'));
  assert.notEqual(document.querySelector('.lobby-speech').textContent, first);
  const second = document.querySelector('.lobby-speech').textContent;
  await click(document.querySelector('.lobby-speech'));
  assert.notEqual(document.querySelector('.lobby-speech').textContent, second);
  assert.deepEqual(state, before);
  assert.equal(document.querySelector('.name-plate'), null);
  assert.doesNotMatch(document.body.textContent, /남학생|여학생|마감 전에 끝내기/);
  assert.deepEqual(
    [...document.querySelectorAll('.stat-line > span')].map((el) => el.textContent),
    ['건강', '집중력', '평판', '스트레스', '수학 능력', '과학'],
  );
});
test('enrolled course panel exposes records without registration inputs', async (t) => {
  const render = await mount(t);
  await render(CoursesPanel, { state: fresh() });
  assert.equal(document.querySelector('input'), null);
  assert.doesNotMatch(document.body.textContent, /추가 신청|다음 학기 신청/);
});

test('extended study and custom preset controls send explicit commands, then show fixed-day locks', async (t) => {
  const { default: CampaignPlanner } = await vite.ssrLoadModule(
    '/src/features/year-game/CampaignPlanner.jsx',
  );
  const render = await mount(t);
  let state = fresh(),
    command;
  const props = () => ({
    state,
    day: 6,
    busy: false,
    send: (c) => {
      command = c;
      state = transition(state, c);
    },
  });
  await render(CampaignPlanner, props());
  const select = document.querySelector('select');
  select.value = 'math_seminar';
  await act(async () => select.dispatchEvent(new window.Event('change', { bubbles: true })));
  assert.deepEqual(command, {
    type: 'night_plan',
    day: 6,
    activity: 'study',
    target: 'math_seminar',
  });
  await render(CampaignPlanner, props());
  assert.match(document.body.textContent, /50%/);
  await click(document.querySelector('.saved-preset button'));
  assert.equal(state.campaign.presets[0].nights[6].target, 'math_seminar');
  state = createGame({ name: '생물', character: 'girl', role: 'steady', major: 'biology' });
  state.week = 12;
  await render(CampaignPlanner, props());
  assert.equal(document.querySelector('select').disabled, true);
});
test('lobby shows the character first and opens a complete planner only through its menu', async (t) => {
  const render = await mount(t),
    state = fresh();
  state.pending = [];
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  await render(YearGame);
  assert.ok(document.querySelector('.avatar img'));
  assert.equal(document.querySelector('.schedule-grid'), null);
  assert.doesNotMatch(document.querySelector('.game-menu').textContent, /진로|동아리|진학실/);
  await click(document.querySelector('.lobby-schedule'));
  const cells = [...document.querySelectorAll('.planner2-cell')];
  assert.equal(cells.length, 28);
  assert.ok(cells.filter((cell) => cell.classList.contains('is-empty')).length >= 14);
  assert.equal(document.querySelector('dialog select'), null);
  assert.ok(document.querySelector('.planner2-presets'));
  assert.equal(document.querySelector('.preset-buttons'), null);
  await click([...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent === '휴식'));
  const rest = [...document.querySelectorAll('.planner2-brushes button')].find((b) =>
    b.textContent.includes('휴식'),
  );
  await click(rest);
  const paint = (cell) =>
    act(async () =>
      cell.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, button: 0 })),
    );
  // DOM order is row by row: Monday 1자 is the 8th cell, Monday 2자 the 15th, Monday 아침 the 1st.
  await paint(cells[7]);
  await paint(cells[14]);
  await paint(cells[0]);
  assert.match(cells[7].textContent, /휴식/);
  assert.doesNotMatch(cells[0].textContent, /휴식/);
  assert.equal(JSON.parse(localStorage.getItem(SAVE_KEY)).plan[1].activity, 'free');
  await click(
    [...document.querySelectorAll('.planner2-footer button')].find((b) =>
      b.textContent.includes('신청 완료'),
    ),
  );
  assert.equal(document.querySelector('.planner2'), null);
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  assert.equal(saved.plan[1].activity, 'sleep');
  assert.equal(saved.plan[2].activity, 'sleep');
  assert.equal(saved.plan[0].activity, 'skip');
});

test('the study recruitment waits out the practice week, then plays a story line before its choices', async (t) => {
  const render = await mount(t);
  const practice = fresh();
  assert.ok(practice.pending.includes('winter_study'));
  localStorage.setItem(SAVE_KEY, JSON.stringify(practice));
  await render(YearGame);
  assert.equal(document.querySelector('.event-stage'), null);
  await render(null);
  localStorage.setItem(SAVE_KEY, JSON.stringify({ ...practice, week: 1 }));
  await render(YearGame);
  assert.ok(document.querySelector('.event-stage'));
  assert.equal(document.querySelectorAll('.event-stage .choice-row').length, 0);
  await click(document.querySelector('.event-stage .event-intro'));
  const before = JSON.parse(localStorage.getItem(SAVE_KEY));
  await click(document.querySelectorAll('.event-stage .choice-row')[0]);
  await click(document.querySelectorAll('.event-stage .choice-row')[3]);
  assert.equal(document.querySelectorAll('.event-stage .choice-row.selected').length, 1);
  assert.deepEqual(JSON.parse(localStorage.getItem(SAVE_KEY)).choices, before.choices);
  await click(document.querySelector('.event-stage .primary'));
  assert.equal(JSON.parse(localStorage.getItem(SAVE_KEY)).choices.winter_study, 'solo');
});

test('only one choice pops up by itself each week, and its outcome plays as a scene', async (t) => {
  const render = await mount(t);
  const state = { ...lastWinter(fresh()), week: 1, pending: ['winter_study', 'academy_offer'] };
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  await render(YearGame);
  await click(document.querySelector('.event-stage .event-intro'));
  const solo = [...document.querySelectorAll('.event-stage .choice-row')].find((b) =>
    b.textContent.includes('혼자'),
  );
  await click(solo);
  await click(document.querySelector('.event-stage .primary'));
  // The study answer has a result line; reading it returns to the lobby.
  while (document.querySelector('.event-stage .event-intro'))
    await click(document.querySelector('.event-stage .event-intro'));
  assert.equal(document.querySelector('.event-stage'), null);
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  assert.ok(saved.pending.includes('academy_offer'));
});

test('an event with a single possible answer is answered with one click', async (t) => {
  const render = await mount(t);
  let state = fresh();
  state.pending = ['story_initial_test'];
  const chosen = [];
  await render(EventDialog, {
    state,
    busy: false,
    onChoose: (command) => chosen.push(command),
    onDone() {},
  });
  assert.equal(document.querySelectorAll('.choice-row').length, 0);
  await click(document.querySelector('.primary'));
  assert.deepEqual(
    chosen.map((c) => c.event),
    ['story_initial_test'],
  );
});

test('latest settings omit the visible ID, local lock screen and music controls', async (t) => {
  const render = await mount(t);
  await render(SettingsPanel, {
    game: { state: fresh(), busy: false, mode: 'local' },
    audio: { playing: false, volume: 25 },
  });
  assert.doesNotMatch(document.body.textContent, /게임 ID|플레이 화면 잠그기|배경음악|BGM/);
});

test('finishing an interview does not suppress the next automatic story scene', async (t) => {
  const render = await mount(t);
  let state = fresh();
  state.week = 36;
  state.pending = ['interview_day'];
  for (let i = 0; i < 3; i++)
    state = transition(state, { type: 'choose', event: 'interview_day', option: 'answer:0' });
  assert.equal(state.minigames.interview.phase, 'finished');
  state.week = 38;
  state.pending = ['dorm_cards'];
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  await render(YearGame);
  assert.ok(document.querySelector('.event-stage'));
  assert.match(document.querySelector('.event-stage').textContent, /고스톱/);
});

test('developer mode applies stats, skips weekly applications and opens actual ending choices', async (t) => {
  const render = await mount(t, 'https://game.example/?developer=1');
  const normal = JSON.stringify(fresh());
  localStorage.setItem(SAVE_KEY, normal);
  localStorage.setItem(DEVELOPER_SAVE_KEY, JSON.stringify(lastWinter(fresh())));
  await render(YearGame);
  await click(document.querySelector('[aria-label="개발자 모드"]'));
  const panel = document.querySelector('.developer-panel');
  assert.ok(panel);
  panel.querySelector('[name="hp"]').value = '85';
  const button = (label) =>
    [...document.querySelectorAll('dialog button')].find(
      (entry) => entry.textContent.trim() === label,
    );
  await click(button('스탯 적용'));
  assert.equal(JSON.parse(localStorage.getItem(DEVELOPER_SAVE_KEY)).stats.hp, 85);
  await click(button('자습신청 건너뛰고 다음 주로'));
  assert.equal(JSON.parse(localStorage.getItem(DEVELOPER_SAVE_KEY)).week, 1);
  await click(button('자동 진행하고 최종 결과 보기'));
  assert.equal(JSON.parse(localStorage.getItem(DEVELOPER_SAVE_KEY)).week, 41);
  assert.equal(button('재도전'), undefined);
  await click(button('결과 확인하기'));
  assert.ok(document.querySelector('.outcome-result'));
  assert.ok(button('재도전'));
  await click(button('재도전'));
  assert.match(document.querySelector('.ending-ribbon').textContent, /재도전/);
  assert.equal(localStorage.getItem(SAVE_KEY), normal);
});
