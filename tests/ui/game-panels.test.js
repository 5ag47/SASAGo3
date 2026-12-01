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
import { finishInterview } from '../helpers/interview.js';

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
  const dom = new JSDOM('<div id="root"></div>', { url, pretendToBeVisual: true });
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
  dom.window.HTMLDialogElement.prototype.close = function () {
    this.open = false;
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
test('story UI resumes a saved page and allows going back without changing saved progress', async (t) => {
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
  assert.equal(document.querySelector('.story-actions .primary').disabled, true);
  await render(StoryPanel, props());
  await click(document.querySelector('.story-actions .primary'));
  await render(null);
  state = JSON.parse(JSON.stringify(state));
  await render(StoryPanel, props());
  assert.match(document.querySelector('.story-location').textContent, /2 \/ 4/);
  await click(document.querySelector('.story-actions button:first-child'));
  assert.match(document.querySelector('.story-location').textContent, /1 \/ 4/);
  assert.equal(state.story[chapter.id].page, 1);
  await click(document.querySelector('.story-actions .primary'));
  assert.match(document.querySelector('.story-location').textContent, /2 \/ 4/);
  assert.equal(calls, 1);
  await click(document.querySelector('.story-actions .story-skip'));
  assert.equal(closed, 1);
  assert.equal(state.story[chapter.id].read, true);
  const priorCalls = calls;
  await render(null);
  await render(StoryPanel, props());
  assert.match(document.querySelector('.story-location').textContent, /1 \/ 4/);
  await click(document.querySelector('.story-actions .primary'));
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
test('tutorial only enables the current lobby or planner action and can be skipped and reopened', async (t) => {
  const render = await mount(t),
    state = fresh();
  state.pending = [];
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  await render(YearGame);
  assert.equal(document.querySelector('dialog'), null);
  assert.match(document.querySelector('.lobby-guide').textContent, /자습 신청/);
  const settings = document.querySelector('[aria-label="설정"]');
  assert.equal(settings.disabled, true);
  await click(settings);
  assert.equal(document.querySelector('dialog'), null);
  await click(document.querySelector('.lobby-schedule'));
  assert.ok(document.querySelector('.schedule-workspace'));
  assert.match(document.querySelector('.inline-guide').textContent, /오른쪽/);
  assert.equal(document.querySelector('.schedule-footer .primary').disabled, true);
  assert.equal(document.querySelector('.preset-trigger').disabled, true);
  assert.ok([...document.querySelectorAll('.schedule-cell')].every((cell) => cell.disabled));
  assert.ok([...document.querySelectorAll('.palette-tabs button')].every((tab) => tab.disabled));
  const close = document.querySelector('dialog [aria-label="닫기"]');
  assert.equal(close.disabled, true);
  await click(close);
  await click(document.querySelector('.avatar'));
  assert.ok(document.querySelector('.schedule-workspace'));
  await click(document.querySelector('.palette-items button'));
  assert.equal(JSON.parse(localStorage.getItem(SAVE_KEY)).plan[1].activity, 'study');
  assert.match(document.querySelector('.inline-guide').textContent, /한 주 시작/);
  assert.equal(document.querySelector('.schedule-footer .primary').disabled, false);
  assert.ok(
    [...document.querySelectorAll('.palette-items button')].every((button) => button.disabled),
  );
  await click(document.querySelector('.inline-guide button'));
  await click(document.querySelector('.schedule-done'));
  assert.equal(document.querySelector('.lobby-guide'), null);
  await click(document.querySelector('.guide-reopen'));
  assert.match(document.querySelector('.lobby-guide').textContent, /자습 신청/);
});

test('ordinary play automatically completes scheduled report work without a mini-game', async (t) => {
  const render = await mount(t),
    state = fresh();
  state.pending = [];
  state.plan[1] = { activity: 'task', target: 'practice-report' };
  state.plan[2] = { activity: 'task', target: 'practice-report' };
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  await render(YearGame);
  await click(document.querySelector('.lobby-guide button'));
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
  await click(document.querySelector('.interview-action'));
  assert.deepEqual(answers[0], { event: 'interview_day', option: 'enter' });
  await render(EventDialog, props());
  await click(document.querySelectorAll('.choice-row')[1]);
  assert.deepEqual(answers[1], { event: 'interview_day', option: 'answer:1' });
  await render(null);
  state = JSON.parse(JSON.stringify(state));
  await render(EventDialog, props());
  assert.match(document.body.textContent, /대화 2 \/ 3/);
  await click(document.querySelectorAll('.choice-row')[2]);
  await render(EventDialog, props());
  await click(document.querySelectorAll('.choice-row')[0]);
  await render(EventDialog, props());
  assert.match(document.body.textContent, /문제 1 \/ 3/);
  state = finishInterview(state);
  await render(EventDialog, props());
  assert.equal(document.querySelectorAll('.interview-review li').length, 6);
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
  assert.ok(document.querySelector('.interview-stage[open]'));
  await click(document.querySelector('.interview-action'));
  await click(document.querySelectorAll('dialog .choice-row')[1]);
  assert.match(document.querySelector('dialog').textContent, /대화 2 \/ 3/);
  await click(document.querySelector('dialog button[aria-label="닫기"]'));
  await click(document.querySelector('.week-start'));
  const paused = JSON.parse(localStorage.getItem(SAVE_KEY));
  assert.equal(paused.week, state.week);
  assert.equal(paused.weekRun.cursor, 0);
  assert.equal(paused.weekRun.waiting.event, 'interview_day');
  assert.match(document.querySelector('dialog').textContent, /대화 2 \/ 3/);
  await click(document.querySelector('dialog button[aria-label="닫기"]'));
  await openInterview();
  assert.match(document.querySelector('dialog').textContent, /대화 2 \/ 3/);
  await click(document.querySelectorAll('dialog .choice-row')[2]);
  await click(document.querySelectorAll('dialog .choice-row')[0]);
  for (let i = 0; i < 3; i++) await click(document.querySelector('dialog .choice-row'));
  for (let i = 0; i < 3; i++) {
    const aim = document.querySelector('.interview-aim .interview-action');
    await click(aim);
    assert.equal(aim.textContent.trim(), '화살 발사');
    await act(async () => {
      aim.click();
      await new Promise((resolve) => setTimeout(resolve, 210));
    });
  }
  assert.equal(document.querySelectorAll('dialog .interview-review li').length, 6);
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  assert.equal(saved.minigames.interview.phase, 'finished');
  assert.ok(!saved.pending.includes('interview_day'));
  await click(document.querySelector('dialog .interview-dialogue .interview-action'));
  assert.equal(document.querySelector('dialog'), null);
});

test('lobby character and bubble both change dialogue without changing game state', async (t) => {
  const render = await mount(t),
    state = fresh(),
    before = structuredClone(state);
  await render(Scene, { state, night: false, onOpen() {}, onTask() {} });
  const first = document.querySelector('.lobby-speech').textContent;
  await click(document.querySelector('.avatar'));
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
  await click(document.querySelector('.lobby-guide button'));
  await click(document.querySelector('.lobby-schedule'));
  assert.equal(document.querySelectorAll('.schedule-cell').length, 28);
  assert.equal(document.querySelectorAll('.schedule-cell.unassigned').length, 28);
  assert.equal(document.querySelector('dialog select'), null);
  const restTab = [...document.querySelectorAll('.palette-tabs button')].find(
    (b) => b.textContent === '휴식',
  );
  await click(restTab);
  const rest = [...document.querySelectorAll('.palette-items button')].find((b) =>
    b.textContent.includes('휴식'),
  );
  await click(rest);
  assert.match(document.querySelector('.schedule-palette h3').textContent, /월요일 2자/);
  await click(rest);
  assert.match(document.querySelector('.schedule-palette h3').textContent, /월요일 연장/);
  await click(document.querySelector('.palette-items button'));
  assert.match(document.querySelector('.schedule-palette h3').textContent, /화요일 아침/);
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  assert.equal(saved.plan[1].activity, 'sleep');
  assert.equal(saved.plan[2].activity, 'sleep');
  assert.equal(saved.campaign.nights[0].activity, 'sleep');
  const morning = document.querySelector('[aria-label="월요일 아침 빈 칸"]');
  await click(morning);
  assert.equal(restTab.disabled, false);
  await click(restTab);
  await click(document.querySelector('.palette-items button'));
  assert.equal(JSON.parse(localStorage.getItem(SAVE_KEY)).plan[0].activity, 'sleep');
  await click(morning);
  await click(
    [...document.querySelectorAll('.palette-tabs button')].find((b) => b.textContent === '공부'),
  );
  await click(document.querySelector('.palette-items button'));
  assert.equal(JSON.parse(localStorage.getItem(SAVE_KEY)).plan[0].activity, 'study');
  assert.match(document.querySelector('.schedule-palette h3').textContent, /월요일 1자/);
  await click(
    [...document.querySelectorAll('.schedule-footer button')].find((b) =>
      b.textContent.includes('신청 완료'),
    ),
  );
  assert.equal(document.querySelector('.schedule-workspace'), null);
});

test('an important event appears automatically, and selection can change before confirmation', async (t) => {
  const render = await mount(t);
  localStorage.setItem(SAVE_KEY, JSON.stringify(fresh()));
  await render(YearGame);
  assert.ok(document.querySelector('.event-stage'));
  assert.doesNotMatch(
    document.querySelector('.event-stage').textContent,
    /한 해의 이야기|확정 전에는/,
  );
  const before = JSON.parse(localStorage.getItem(SAVE_KEY));
  await click(document.querySelectorAll('.event-stage .choice-row')[0]);
  await click(document.querySelectorAll('.event-stage .choice-row')[3]);
  assert.equal(document.querySelectorAll('.event-stage .choice-row.selected').length, 1);
  assert.deepEqual(JSON.parse(localStorage.getItem(SAVE_KEY)).choices, before.choices);
  await click(document.querySelector('.event-stage .primary'));
  assert.equal(JSON.parse(localStorage.getItem(SAVE_KEY)).choices.winter_study, 'solo');
});

test('graduation work is available only as a task in the morning planner', async (t) => {
  const render = await mount(t);
  const state = fresh();
  state.week = 1;
  beginWeek(state);
  state.pending = [];
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  await render(YearGame);
  await click(document.querySelector('.lobby-schedule'));
  await click(document.querySelector('[aria-label="월요일 아침 빈 칸"]'));
  const tabs = [...document.querySelectorAll('.palette-tabs button')];
  await click(tabs.find((tab) => tab.textContent === '활동'));
  assert.doesNotMatch(
    document.querySelector('.palette-items').textContent,
    /졸업논문|자소서 쓰기|방 청소/,
  );
  await click(tabs.find((tab) => tab.textContent === '할 일'));
  const thesis = [...document.querySelectorAll('.palette-items button')].find((button) =>
    button.textContent.includes('졸업논문'),
  );
  assert.ok(thesis);
  await click(thesis);
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  assert.deepEqual(saved.plan[0], { activity: 'task', target: 'thesis' });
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
  state = finishInterview(state);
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
  localStorage.setItem(DEVELOPER_SAVE_KEY, JSON.stringify(fresh()));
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
  const retry = [...document.querySelectorAll('.ending-options-grid button')].find(
    (entry) => entry.querySelector('b').textContent === '재도전',
  );
  assert.ok(retry);
  await click(retry);
  assert.equal(JSON.parse(localStorage.getItem(DEVELOPER_SAVE_KEY)).ending, null);
  await click(button('결말 확정'));
  assert.match(document.querySelector('.outcomes-hero h3').textContent, /재도전/);
  await click(document.querySelector('dialog button[aria-label="닫기"]'));
  assert.match(document.querySelector('.ending-ribbon').textContent, /재도전/);
  await click(document.querySelector('[aria-label="개발자 모드"]'));
  await click(button('면접 테스트'));
  const interview = JSON.parse(localStorage.getItem(DEVELOPER_SAVE_KEY));
  assert.equal(interview.week, 33);
  assert.ok(interview.pending.includes('interview_day'));
  assert.match(document.querySelector('.interview-stage').textContent, /면접 시작/);
  assert.equal(localStorage.getItem(SAVE_KEY), normal);
});
