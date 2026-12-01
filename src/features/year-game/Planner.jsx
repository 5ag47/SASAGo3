import { useState } from 'react';
import { Bookmark, Check, ChevronUp, LockKeyhole, Play, X } from 'lucide-react';
import {
  activeTasks,
  activities,
  courses,
  DAYS,
  LAST_WEEK,
  TEACHERS,
} from '../../domain/catalog.js';
import {
  allowsDayActivity,
  allowsNightActivity,
  fieldTripNight,
  isUnassigned,
  lockedSlots,
  nightLocked,
  resolvePlanSlot,
  UNASSIGNED,
} from '../../domain/schedule.js';
import { activityLock } from '../../domain/senior-year.js';
import { taskEstimate } from '../../domain/task-modules/registry.js';
import { ActivityIcon, activityName } from './ui.jsx';

const DAY_SLOTS = DAYS.length * 3;
const ROWS = ['아침', '1자', '2자', '연장'];
const slotIndex = (day, row) => (row === 3 ? DAY_SLOTS + day : day * 3 + row);
const SLOT_ORDER = DAYS.flatMap((_, day) => ROWS.map((_, row) => slotIndex(day, row)));
const TABS = [
  ['task', '할 일'],
  ['study', '공부'],
  ['rest', '휴식'],
  ['other', '활동'],
];
const PRESETS = [
  ['math', '수학 집중'],
  ['tasks', '할 일 우선'],
  ['rest', '회복 우선'],
];
const PALETTE_EXCLUSIONS = [
  'study',
  'task',
  'sleep',
  'exercise',
  'game',
  'skip',
  'club',
  'field_trip',
  'teacher',
];
const slotGroup = (index) =>
  index >= DAY_SLOTS ? 'night' : index % 3 === 0 ? 'morning' : 'afternoon';

function PresetMenu({ presets, disabled, send }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('나의 시간표');

  async function apply(command) {
    if (await send(command)) setOpen(false);
  }

  return (
    <div className="planner-presets">
      <button
        className="preset-trigger"
        type="button"
        disabled={disabled && !open}
        aria-expanded={open}
        aria-controls="planner-preset-menu"
        onClick={() => setOpen(!open)}
      >
        <Bookmark size={18} /> 시간표 프리셋 <ChevronUp size={16} />
      </button>
      {open && (
        <section className="preset-menu" id="planner-preset-menu" aria-label="시간표 프리셋">
          <h3>기본 프리셋</h3>
          <div className="preset-templates">
            {PRESETS.map(([preset, label]) => (
              <button
                key={preset}
                disabled={disabled}
                onClick={() => apply({ type: 'preset', preset })}
              >
                {label}
              </button>
            ))}
          </div>
          <h3>내 프리셋</h3>
          <label className="preset-name">
            저장할 이름
            <input value={name} maxLength={16} onChange={(event) => setName(event.target.value)} />
          </label>
          <ul>
            {[0, 1, 2].map((slot) => (
              <li key={slot}>
                <span>{presets[slot]?.name ?? `빈 슬롯 ${slot + 1}`}</span>
                <button
                  disabled={disabled || !name.trim()}
                  onClick={() => send({ type: 'save_preset', slot, name })}
                >
                  {presets[slot] ? '덮어쓰기' : '저장'}
                </button>
                <button
                  disabled={disabled || !presets[slot]}
                  onClick={() => apply({ type: 'load_preset', slot })}
                >
                  불러오기
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function Planner({
  state,
  busy,
  send,
  onStart,
  onClose,
  guideStep,
  onPractice,
  onSkipGuide,
}) {
  const locked = lockedSlots(state);
  const [selected, setSelected] = useState(() => {
    const afternoon = state.plan.findIndex((_, index) => index % 3 !== 0 && !locked[index]);
    if (afternoon >= 0) return afternoon;
    const day = state.plan.findIndex((_, index) => !locked[index]);
    if (day >= 0) return day;
    const night = DAYS.findIndex((_, index) => !nightLocked(state, index));
    return night < 0 ? -1 : DAY_SLOTS + night;
  });
  const [tab, setTab] = useState('task');
  const practicing = guideStep === 'assign';
  const guidedStart = guideStep === 'start';
  const group = slotGroup(selected);
  const night = group === 'night';
  const day = night ? selected - DAY_SLOTS : Math.floor(selected / 3);
  const session = night ? ROWS[3] : ROWS[selected % 3];
  const closed = state.week > LAST_WEEK || Boolean(state.ending);

  function fixed(index) {
    return index >= DAY_SLOTS
      ? Boolean(nightLocked(state, index - DAY_SLOTS))
      : Boolean(locked[index]);
  }

  function entryAt(index) {
    if (index < DAY_SLOTS) return locked[index] ?? state.plan[index];
    const day = index - DAY_SLOTS;
    const entry = state.campaign.nights[day];
    if (!fixed(index)) return entry;
    if (fieldTripNight(state, day)) return { activity: 'field_trip', target: null };
    return resolvePlanSlot(entry, index);
  }

  const allowedTab = (key) =>
    practicing
      ? key === 'study'
      : group === 'morning'
        ? key === 'study'
        : !night || ['study', 'rest'].includes(key);
  const activeTab = allowedTab(tab) ? tab : 'study';

  async function place(activity, target = null, moveNext = true) {
    if (busy || closed || selected < 0 || fixed(selected) || guidedStart) return;
    if (practicing && activity !== 'study') return;
    if (night ? !allowsNightActivity(activity) : !allowsDayActivity(selected, activity)) return;

    const next = await send(
      night
        ? { type: 'night_plan', day, activity, target }
        : { type: 'plan', index: selected, activity, target },
    );
    if (!next) return;
    if (practicing) {
      onPractice();
      return;
    }
    if (!moveNext) return;
    const nextIndex = SLOT_ORDER.slice(SLOT_ORDER.indexOf(selected) + 1).find(
      (index) => !fixed(index),
    );
    if (nextIndex !== undefined) setSelected(nextIndex);
  }

  const tasks = activeTasks(state).filter((task) => task.special !== 'tutorial');
  const paletteBlocked = closed || guidedStart || selected < 0 || fixed(selected);
  const controlsBlocked = closed || busy || practicing || guidedStart;
  const clearDisabled = paletteBlocked || practicing || isUnassigned(entryAt(selected));

  function paletteButton(activity, label, target, detail) {
    return (
      <button
        key={target ? `${activity}:${target}` : activity}
        disabled={paletteBlocked}
        aria-disabled={busy || undefined}
        onClick={() => place(activity, target)}
      >
        <ActivityIcon id={activity} size={20} />
        <span>
          {label}
          {detail && <small>{detail}</small>}
        </span>
      </button>
    );
  }

  return (
    <section className="schedule-workspace" aria-label="자습 신청 시간표" aria-busy={busy}>
      {guideStep && (
        <div className="inline-guide">
          <p>
            {practicing
              ? '오른쪽에서 공부할 과목을 눌러 첫 칸에 넣어요.'
              : '한 주 시작을 눌러 배정한 공부의 결과를 확인해요.'}
          </p>
          <button className="subtle" onClick={onSkipGuide}>
            안내 건너뛰기
          </button>
        </div>
      )}
      <div className="schedule-layout">
        <div className="schedule-grid-scroll">
          <div className="schedule-grid" role="group" aria-label="일주일 시간표">
            <span />
            {DAYS.map((day) => (
              <b className="schedule-day" key={day}>
                {day}
              </b>
            ))}
            {ROWS.map((row, rowIndex) => (
              <div className="schedule-row" key={row}>
                <b className="schedule-time">{row}</b>
                {DAYS.map((label, dayIndex) => {
                  const index = slotIndex(dayIndex, rowIndex);
                  const entry = entryAt(index);
                  const blank = isUnassigned(entry);
                  const title = blank
                    ? '빈 칸'
                    : entry.activity === 'study'
                      ? courses[entry.target]?.name
                      : entry.activity === 'task'
                        ? state.tasks[entry.target]?.name
                        : activityName(entry.activity);
                  const short = entry.activity === 'study' ? courses[entry.target]?.short : title;
                  const fixedSlot = fixed(index);
                  return (
                    <button
                      key={label}
                      className={`schedule-cell ${activities[entry.activity]?.color ?? ''} ${blank ? 'unassigned' : ''}`}
                      disabled={fixedSlot || controlsBlocked}
                      aria-pressed={selected === index}
                      data-fixed={fixedSlot || undefined}
                      aria-label={`${label}요일 ${row} ${title}${fixedSlot ? ' · 변경 불가' : ''}`}
                      title={title}
                      onClick={() => setSelected(index)}
                    >
                      {fixedSlot ? (
                        <LockKeyhole size={18} />
                      ) : (
                        !blank && <ActivityIcon id={entry.activity} size={20} />
                      )}
                      {blank ? (
                        <span className="empty-slot" aria-hidden="true">
                          +
                        </span>
                      ) : (
                        <span className="slot-name">{short}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <aside className={`schedule-palette ${practicing ? 'guide-target' : ''}`}>
          <div className="palette-heading">
            <h3>{selected < 0 ? '변경할 수 있는 칸 없음' : `${DAYS[day]}요일 ${session}`}</h3>
            <button
              disabled={clearDisabled}
              aria-disabled={busy || undefined}
              onClick={() => place(UNASSIGNED, null, false)}
            >
              <X size={16} /> 비우기
            </button>
          </div>
          <div className="palette-tabs" aria-label="활동 종류" role="group">
            {TABS.map(([id, label]) => (
              <button
                key={id}
                disabled={!allowedTab(id) || guidedStart}
                aria-pressed={activeTab === id}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="palette-items">
            {activeTab === 'task' &&
              (tasks.length ? (
                tasks.map((task) =>
                  paletteButton(
                    'task',
                    task.name,
                    task.id,
                    `${taskEstimate(state, task)}칸 · ${task.deadline === state.week ? '이번 주 마감' : `${task.deadline - state.week}주 남음`}`,
                  ),
                )
              ) : (
                <p>진행 중인 할 일이 없어요.</p>
              ))}
            {activeTab === 'study' &&
              state.courses.map((id) => paletteButton('study', courses[id].name, id))}
            {activeTab === 'rest' &&
              (night ? ['sleep'] : ['sleep', 'exercise', 'game']).map((id) =>
                paletteButton(id, night ? '잠자기' : activityName(id)),
              )}
            {activeTab === 'other' && (
              <>
                {Object.entries(activities)
                  .filter(
                    ([id, activity]) =>
                      !PALETTE_EXCLUSIONS.includes(id) &&
                      activity.category !== '고정' &&
                      !activityLock(state, id),
                  )
                  .map(([id, activity]) => paletteButton(id, activity.name))}
                {Object.entries(TEACHERS).map(([id, label]) =>
                  paletteButton('teacher', `${label} 상담`, id),
                )}
              </>
            )}
          </div>
        </aside>
      </div>
      <footer className="schedule-footer">
        <PresetMenu presets={state.campaign.presets} disabled={controlsBlocked} send={send} />
        <button
          className="schedule-done"
          disabled={practicing || guidedStart || busy}
          onClick={onClose}
        >
          <Check size={18} /> 신청 완료
        </button>
        <button
          className={`primary ${guidedStart ? 'guide-target' : ''}`}
          disabled={closed || busy || practicing}
          onClick={onStart}
        >
          <Play size={17} fill="currentColor" /> {state.weekRun ? '이어서 진행' : '한 주 시작'}
        </button>
      </footer>
    </section>
  );
}
