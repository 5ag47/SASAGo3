import { useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Moon, Play, Save, TriangleAlert } from 'lucide-react';
import { activities, courses, DAYS, STATS, studyCourses, TEACHERS } from '../../domain/catalog.js';
import { effectivePlan, lockedSlots } from '../../domain/week.js';
import { nightLocked } from '../../domain/schedule.js';
import { activityLock, MORNING_ACTIVITIES, STRAIN_STAGES } from '../../domain/senior-year.js';
import { activityPreview } from '../../domain/activity-preview.js';
import { planOutlook } from '../../domain/week-forecast.js';
import { assessmentsAt } from '../../domain/school-calendar.js';
import { ActivityIcon } from './ui.jsx';
import './planner.css';

const ROWS = ['아침', '1자', '2자', '연장'];
const CHIP_ORDER = ['math', 'science', 'reputation', 'writing', 'speech', 'charm', 'hp', 'stress'];
const OUTLOOK_STATS = ['hp', 'stress', 'focus', 'math', 'science', 'reputation'];
// The activity tab only offers what makes sense right now (2026-12 feedback: fewer
// unrelated buttons). Thesis, essay and cleaning come through their 할 일 entries, academy
// and lectures are fixed slots, and teachers are visited only for a recommendation letter.
const SECOND_TERM = 25;
function otherActivities(state) {
  return [
    ...(state.group ? ['study_group'] : []),
    ...(state.week >= SECOND_TERM ? ['interview'] : []),
    ...(activityLock(state, 'csat_study') ? [] : ['csat_study']),
  ];
}
const same = (a, b) => a.activity === b.activity && (a.target ?? null) === (b.target ?? null);
const brushKey = (brush) => (brush ? `${brush.activity}:${brush.target ?? ''}` : '');

function cellTitle(state, entry) {
  if (entry.activity === 'study') return courses[entry.target]?.short ?? '공부';
  if (entry.activity === 'task') return state.tasks[entry.target]?.name ?? '과제';
  if (entry.activity === 'teacher') return `${TEACHERS[entry.target] ?? '선생님'} 상담`;
  if (entry.activity === 'skip') return '불참';
  if (entry.activity === 'free') return '';
  if (entry.activity === 'sleep') return '휴식';
  return activities[entry.activity]?.short ?? activities[entry.activity]?.name ?? '';
}
// Players see direction and size, not decimals: nobody knows next week's stress to one place.
const arrows = (value, steps) => {
  const size = Math.abs(value);
  const count = size >= steps[1] ? 3 : size >= steps[0] ? 2 : 1;
  return (value > 0 ? '▲' : '▼').repeat(count);
};
function effectChips(effects) {
  return Object.entries(effects)
    .filter(([key, value]) => STATS[key] && key !== 'focus' && Math.abs(value) >= 0.3)
    .sort((a, b) => CHIP_ORDER.indexOf(a[0]) - CHIP_ORDER.indexOf(b[0]))
    .slice(0, 3)
    .map(([key, value]) => {
      const good = key === 'stress' ? value < 0 : value > 0;
      return (
        <i key={key} className={good ? 'up' : 'down'}>
          {STATS[key].name.replace(' 능력', '')} {arrows(value, [1.5, 4])}
        </i>
      );
    });
}

export default function Planner({
  state,
  busy,
  send,
  onStart,
  onClose,
  initialTab = 'study',
  onPlaced,
}) {
  const closed = busy || state.week > 40 || Boolean(state.ending);
  const locked = lockedSlots(state);
  const fromState = () => ({
    slots: effectivePlan(state).map((slot) => ({ ...slot })),
    nights: state.campaign.nights.map((slot) => ({ ...slot })),
  });
  const [draft, setDraft] = useState(fromState);
  const [brush, setBrush] = useState(
    studyCourses(state)[0] ? { activity: 'study', target: studyCourses(state)[0] } : null,
  );
  const [tab, setTab] = useState(initialTab);
  const painting = useRef(false);
  const dirty = useRef(false);
  const latest = useRef(draft);
  latest.current = draft;

  // Unsaved edits are submitted when the form closes, however it closes.
  useEffect(
    () => () => {
      if (dirty.current)
        send({ type: 'plan_week', slots: latest.current.slots, nights: latest.current.nights });
    },
    [],
  );
  useEffect(() => {
    const stop = () => (painting.current = false);
    window.addEventListener('pointerup', stop);
    return () => window.removeEventListener('pointerup', stop);
  }, []);

  const outlook = useMemo(() => planOutlook(state, draft.slots, draft.nights), [state, draft]);
  const readOnly = (index) =>
    closed || (index >= 21 ? nightLocked(state, index - 21) : Boolean(locked[index]));
  function accepts(index, value) {
    if (!value || readOnly(index)) return false;
    if (index >= 21) return ['study', 'sleep'].includes(value.activity);
    if (index % 3 === 0) return MORNING_ACTIVITIES.includes(value.activity);
    return value.activity !== 'skip';
  }
  function eraser(index) {
    return index >= 21
      ? { activity: 'sleep', target: null }
      : { activity: index % 3 === 0 ? 'skip' : 'free', target: null };
  }
  function paint(indices, value) {
    const targets = indices.filter((index) => accepts(index, value ?? eraser(index)));
    if (!targets.length) return;
    setDraft((previous) => {
      const next = { slots: [...previous.slots], nights: [...previous.nights] };
      for (const index of targets) {
        const slot = value && value.activity !== 'free' ? { ...value } : eraser(index);
        if (index >= 21) next.nights[index - 21] = slot;
        else next.slots[index] = slot;
      }
      return next;
    });
    dirty.current = true;
    if (value) onPlaced?.(targets.length);
  }
  async function commit() {
    if (!dirty.current) return true;
    const result = await send({ type: 'plan_week', slots: draft.slots, nights: draft.nights });
    if (result) dirty.current = false;
    return Boolean(result);
  }
  async function loadPreset(slot) {
    dirty.current = false;
    const next = await send({ type: 'load_preset', slot });
    if (next)
      setDraft({
        slots: effectivePlan(next).map((s) => ({ ...s })),
        nights: next.campaign.nights.map((s) => ({ ...s })),
      });
  }
  // 전시 모드: ready-made weeks the engine fills in (열공·균형·휴식·놀기).
  async function applyPreset(preset) {
    dirty.current = false;
    const next = await send({ type: 'preset', preset });
    if (next)
      setDraft({
        slots: effectivePlan(next).map((s) => ({ ...s })),
        nights: next.campaign.nights.map((s) => ({ ...s })),
      });
  }
  async function savePreset(slot) {
    if (!(await commit())) return;
    await send({ type: 'save_preset', slot, name: `시간표 ${slot + 1}` });
  }
  function clearAll() {
    paint(
      Array.from({ length: 28 }, (_, i) => i),
      null,
    );
  }
  const entryAt = (index) => (index >= 21 ? draft.nights[index - 21] : draft.slots[index]);
  const rowIndices = (row) => DAYS.map((_, day) => (row === 3 ? 21 + day : day * 3 + row));
  const dayIndices = (day) => [day * 3, day * 3 + 1, day * 3 + 2, 21 + day];

  const brushes = {
    task: outlook.tasks.map((task) => ({
      key: `task:${task.id}`,
      value: { activity: 'task', target: task.id },
      title: task.name,
      meta: (
        <i className={task.assigned >= task.need ? 'up' : 'warn'}>
          {task.assigned}/{task.need}칸 ·{' '}
          {task.deadline === state.week ? '이번 주 마감' : `${task.deadline - state.week}주 남음`}
        </i>
      ),
    })),
    study: studyCourses(state).map((id) => ({
      key: `study:${id}`,
      value: { activity: 'study', target: id },
      title: courses[id].name,
      meta: (
        <>
          {courses[id].gradeOnly && <i className="up">내신 ▲▲</i>}
          {effectChips(activityPreview(state, 'study', id).effects)}
        </>
      ),
    })),
    rest: [
      'sleep',
      'exercise',
      'game',
      'out',
      ...(activityLock(state, 'work') ? [] : ['work']),
    ].map((id) => ({
      key: `${id}:`,
      value: { activity: id, target: null },
      title: id === 'sleep' ? '휴식' : activities[id].name,
      meta: effectChips(activityPreview(state, id, null).effects),
    })),
    other: [
      ...otherActivities(state).map((id) => ({
        key: `${id}:`,
        value: { activity: id, target: null },
        title: activities[id].name,
        meta: effectChips(activityPreview(state, id, null).effects),
      })),
      ...(state.recommendation?.status === 'preparing'
        ? [
            {
              key: `teacher:${state.recommendation.teacher}`,
              value: { activity: 'teacher', target: state.recommendation.teacher },
              title: `추천서 · ${TEACHERS[state.recommendation.teacher]} 찾아가기`,
              meta: `자료 확인 ${state.recommendation.progress}/${state.recommendation.target}`,
            },
          ]
        : []),
    ],
  };
  const presets = state.campaign.presets ?? {};
  const thisWeek = [
    ...assessmentsAt(state.week).map((item) => `${DAYS[item.day]} ${item.name}`),
    ...outlook.tasks
      .filter((task) => task.deadline === state.week)
      .map((task) => `${task.name} 마감`),
  ];
  const stage = STRAIN_STAGES[outlook.stage]?.name;

  return (
    <section className="planner2" aria-label="자습 신청">
      {state.flags.exhibition && (
        <div className="planner2-presets ready-presets" aria-label="추천 시간표">
          <b>추천 시간표</b>
          {READY_PRESETS.map(([preset, icon, label]) => (
            <button
              key={preset}
              className={`ready-preset ${preset}`}
              disabled={closed}
              onClick={() => applyPreset(preset)}
            >
              <span aria-hidden="true">{icon}</span> {label}
            </button>
          ))}
        </div>
      )}
      <div className="planner2-presets" aria-label="저장한 시간표">
        <b>내 시간표</b>
        {[0, 1, 2].map((slot) =>
          presets[slot] ? (
            <span className="preset-chip" key={slot}>
              <button disabled={closed} onClick={() => loadPreset(slot)}>
                {presets[slot].name}
              </button>
              <button
                className="preset-save"
                disabled={closed}
                aria-label={`${presets[slot].name}에 덮어쓰기`}
                title="지금 시간표로 덮어쓰기"
                onClick={() => savePreset(slot)}
              >
                <Save size={15} />
              </button>
            </span>
          ) : (
            <button
              key={slot}
              className="preset-empty"
              disabled={closed}
              onClick={() => savePreset(slot)}
            >
              <Save size={15} /> 저장
            </button>
          ),
        )}
        <button className="preset-clear" disabled={closed} onClick={clearAll}>
          <Eraser size={16} /> 비우기
        </button>
      </div>

      {thisWeek.length > 0 && (
        <p className="planner2-week" aria-label="이번 주 일정">
          <b>이번 주</b>
          {thisWeek.map((text) => (
            <span key={text}>{text}</span>
          ))}
        </p>
      )}
      <div className="planner2-body">
        <div
          className="planner2-grid"
          role="grid"
          aria-label="일주일 시간표"
          onContextMenu={(e) => e.preventDefault()}
        >
          <span className="corner" />
          {DAYS.map((d, day) => (
            <button
              key={d}
              className="planner2-day"
              disabled={closed || !brush}
              title={`${d}요일 전체 칠하기`}
              onClick={() => paint(dayIndices(day), brush)}
            >
              {d}
            </button>
          ))}
          {ROWS.map((label, row) => (
            <div className="planner2-row" key={label} role="row">
              <button
                className={`planner2-time ${row === 0 ? 'morning' : row === 3 ? 'night' : ''}`}
                disabled={closed || !brush}
                title={`${label} 전체 칠하기`}
                onClick={() => paint(rowIndices(row), brush)}
              >
                {label}
              </button>
              {rowIndices(row).map((index) => {
                const entry = entryAt(index);
                const fixed = readOnly(index);
                const empty = ['free', 'skip'].includes(entry.activity);
                const blocked = brush && !fixed && !accepts(index, brush);
                return (
                  <button
                    key={index}
                    role="gridcell"
                    className={[
                      'planner2-cell',
                      activities[entry.activity]?.color ?? '',
                      empty ? 'is-empty' : '',
                      fixed ? 'is-fixed' : '',
                      blocked ? 'is-blocked' : '',
                    ].join(' ')}
                    aria-label={`${DAYS[index >= 21 ? index - 21 : Math.floor(index / 3)]}요일 ${label} ${cellTitle(state, entry) || '빈 칸'}`}
                    disabled={fixed}
                    onPointerDown={(e) => {
                      if (fixed) return;
                      painting.current = true;
                      paint([index], e.button === 2 ? null : brush);
                    }}
                    onPointerEnter={(e) => {
                      if (painting.current && e.buttons)
                        paint([index], e.buttons === 2 ? null : brush);
                    }}
                  >
                    {!empty && <ActivityIcon id={entry.activity} size={18} />}
                    <span>{cellTitle(state, entry) || '·'}</span>
                    {fixed && entry.activity !== 'free' && <small>고정</small>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <aside className="planner2-side">
          <div className="planner2-tabs" role="tablist">
            {[
              ['study', '공부'],
              ['task', '할 일'],
              ['rest', '휴식'],
              ['other', '활동'],
            ].map(([id, name]) => (
              <button role="tab" key={id} aria-selected={tab === id} onClick={() => setTab(id)}>
                {name}
                {id === 'task' && outlook.tasks.some((t) => t.assigned < t.need) && <em />}
              </button>
            ))}
          </div>
          <div className="planner2-brushes">
            {!brushes[tab].length && <p className="planner2-none">없음</p>}
            {brushes[tab].map((item) => (
              <button
                key={item.key}
                data-math={
                  (item.value.activity === 'study' &&
                    courses[item.value.target]?.ability === 'math' &&
                    !courses[item.value.target]?.gradeOnly) ||
                  undefined
                }
                className={brushKey(brush) === brushKey(item.value) ? 'active' : ''}
                aria-pressed={brushKey(brush) === brushKey(item.value)}
                onClick={() => setBrush(item.value)}
              >
                <ActivityIcon id={item.value.activity} size={18} />
                <span>
                  <b>{item.title}</b>
                  <small>{item.meta}</small>
                </span>
              </button>
            ))}
            <button
              className={`eraser ${brush === null ? 'active' : ''}`}
              aria-pressed={brush === null}
              onClick={() => setBrush(null)}
            >
              <Eraser size={18} />
              <span>
                <b>지우기</b>
              </span>
            </button>
            {tab === 'rest' && (
              <button
                className={brushKey(brush) === 'skip:' ? 'active' : ''}
                onClick={() => setBrush({ activity: 'skip', target: null })}
              >
                <Moon size={18} />
                <span>
                  <b>아침 불참</b>
                  <small>{effectChips(activityPreview(state, 'skip', null).effects)}</small>
                </span>
              </button>
            )}
          </div>

          <section className="planner2-outlook" aria-label="주말 예상">
            <h3>
              주말 예상
              {stage && (
                <span className="strain">
                  <TriangleAlert size={14} /> {stage}
                </span>
              )}
            </h3>
            {OUTLOOK_STATS.map((key) => {
              const delta = outlook.delta[key];
              const good = key === 'stress' ? delta < 0 : delta > 0;
              const scale = (v) => Math.max(0, Math.min(100, key === 'focus' ? (v + 100) / 2 : v));
              const now = scale(state.stats[key]);
              const then = scale(outlook.stats[key]);
              return (
                <div className="outlook-row" key={key}>
                  <span>{STATS[key].name.replace(' 능력', '')}</span>
                  <div className="outlook-bar">
                    <i style={{ width: `${then}%`, background: STATS[key].color }} />
                    <u style={{ left: `${now}%` }} title="지금" />
                  </div>
                  <em className={Math.abs(delta) < 1 ? '' : good ? 'up' : 'down'}>
                    {Math.abs(delta) < 1 ? '－' : arrows(delta, [4, 10])}
                  </em>
                </div>
              );
            })}
            {(outlook.lateMornings > 0 || outlook.money !== 0) && (
              <p className="outlook-notes">
                {outlook.lateMornings > 0 && <span>다음 날 늦잠 위험</span>}
                {outlook.money !== 0 && (
                  <span>
                    {outlook.money > 0 ? '+' : '−'}
                    {Math.abs(outlook.money).toLocaleString()}원
                  </span>
                )}
              </p>
            )}
          </section>
        </aside>
      </div>

      <footer className="planner2-footer">
        <button className="subtle" disabled={busy} onClick={onClose}>
          신청 완료
        </button>
        <button
          className="primary"
          disabled={closed}
          onClick={async () => {
            if (await commit()) onStart();
          }}
        >
          <Play size={18} fill="currentColor" />한 주 시작
        </button>
      </footer>
    </section>
  );
}

const READY_PRESETS = [
  ['math', '📚', '열공'],
  ['balanced', '⚖️', '균형'],
  ['rest', '🛌', '휴식'],
  ['play', '🎮', '놀기'],
];
