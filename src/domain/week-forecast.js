// Display estimate of the weekend condition for the current plan. It runs no random roll,
// task mini-game, event or exam; only the server's weekly run commits results.
import { balance } from './balance.js';
import { courseLoad } from './course-load.js';
import { activeTasks, activities, courses, GROUPS } from './catalog.js';
import { taskEstimate } from './task-modules/registry.js';
import { applyEffects } from './random.js';
import { learningEfficiency, effectivePlan } from './week.js';
import {
  activityLock,
  recoveryFactor,
  recoveryOrdinal,
  RECOVERY_ACTIVITIES,
  seasonAt,
  slotEffectParts,
  strainStage,
  weeklyLoad,
  WORK_ACTIVITIES,
} from './senior-year.js';

export function weekForecast(state) {
  const next = { stats: { ...state.stats }, fatigue: state.fatigue };
  const season = seasonAt(state.week),
    efficiency = learningEfficiency(state);
  const counts = {};
  let workCount = 0,
    minHealth = next.stats.hp,
    peakStress = next.stats.stress,
    money = state.money;
  for (const slot of effectivePlan(state)) {
    let id = slot.activity;
    if (activityLock(state, id) || (activities[id].cost ?? 0) > money) id = 'sleep';
    money -= activities[id].cost ?? 0;
    counts[id] = (counts[id] ?? 0) + 1;
    if (WORK_ACTIVITIES.includes(id)) workCount++;
    const recovery = RECOVERY_ACTIVITIES.includes(id) ? recoveryFactor(recoveryOrdinal(counts)) : 1;
    for (const [key, value, multiplier] of slotEffectParts(id, activities[id].effect, {
      efficiency,
      recovery,
      pressure: season.pressure,
    }))
      applyEffects(next, { [key]: value }, multiplier);
    applyEffects(next, courseLoad(state, id, slot.target));
    if (id === 'study_group' && state.group) applyEffects(next, GROUPS[state.group].effect);
    minHealth = Math.min(minHealth, next.stats.hp);
    peakStress = Math.max(peakStress, next.stats.stress);
  }
  const load = weeklyLoad(state.week, workCount);
  applyEffects(next, { stress: load.stress, hp: load.hp, math: -balance.weekly.mathDecay });
  const stage = strainStage(next.stats, { minHealth, peakStress }, state.fatigue);

  return {
    season,
    workCount,
    stage,
    hp: Math.round(next.stats.hp),
    stress: Math.round(next.stats.stress),
    focus: Math.round(next.stats.focus),
  };
}

const REPORTED_STATS = [
  'hp',
  'stress',
  'focus',
  'math',
  'science',
  'reputation',
  'writing',
  'speech',
];
// Planner outlook for a draft form: the weekend condition plus ability gains and task coverage.
// Like weekForecast it skips random events, quizzes and mini-game quality.
export function planOutlook(state, plan, nights = state.campaign.nights) {
  const draft = { ...state, plan, campaign: { ...state.campaign, nights } };
  const next = {
    stats: { ...state.stats },
    courses: state.courses,
    courseMastery: { ...state.courseMastery },
  };
  const season = seasonAt(state.week),
    efficiency = learningEfficiency(state),
    config = balance.learning;
  const counts = {};
  let workCount = 0,
    lateMornings = 0,
    minHealth = next.stats.hp,
    peakStress = next.stats.stress,
    money = state.money;
  effectivePlan(draft).forEach((slot, index) => {
    let id = slot.activity;
    if (!activities[id] || activityLock(state, id) || (activities[id].cost ?? 0) > money)
      id = 'sleep';
    money -= activities[id].cost ?? 0;
    money += activities[id].income ?? 0;
    counts[id] = (counts[id] ?? 0) + 1;
    const work = WORK_ACTIVITIES.includes(id);
    if (work) workCount++;
    const repetition = work
      ? Math.max(
          config.repetitionFloor,
          1 - Math.max(0, counts[id] - config.repetitionStart) * config.repetitionLoss,
        )
      : 1;
    const recovery = RECOVERY_ACTIVITIES.includes(id) ? recoveryFactor(recoveryOrdinal(counts)) : 1;
    for (const [key, value, multiplier] of slotEffectParts(id, activities[id].effect, {
      efficiency: efficiency * repetition,
      recovery,
      pressure: season.pressure,
    }))
      applyEffects(next, { [key]: value }, multiplier);
    applyEffects(next, courseLoad(state, id, slot.target));
    if (id === 'study' && courses[slot.target])
      applyEffects(next, {
        [courses[slot.target].ability]: activities.study.gain * efficiency * repetition,
      });
    if (id === 'study_group' && state.group) applyEffects(next, GROUPS[state.group].effect);
    if (index % 3 === 2) {
      const night = nights[Math.floor(index / 3)];
      if (night?.activity === 'study' && courses[night.target]) {
        const nightEfficiency = Math.max(0.15, (next.stats.hp - next.stats.stress + 100) / 200);
        applyEffects(next, {
          [courses[night.target].ability]: 1.1 * nightEfficiency,
          hp: -2,
          stress: 2,
        });
        if (index < 20) lateMornings++;
      }
    }
    minHealth = Math.min(minHealth, next.stats.hp);
    peakStress = Math.max(peakStress, next.stats.stress);
  });
  const load = weeklyLoad(state.week, workCount);
  applyEffects(next, { stress: load.stress, hp: load.hp, math: -balance.weekly.mathDecay });
  const stage = strainStage(next.stats, { minHealth, peakStress }, state.fatigue);
  const plannedTask = (slot) =>
    slot.activity === 'task'
      ? slot.target
      : slot.activity === 'research'
        ? 'thesis'
        : slot.activity === 'essay'
          ? 'essay'
          : slot.activity === 'clean'
            ? activeTasks(state).find((task) => task.special === 'clean')?.id
            : null;
  const assigned = {};
  for (const slot of effectivePlan(draft)) {
    const id = plannedTask(slot);
    if (id) assigned[id] = (assigned[id] ?? 0) + 1;
  }
  return {
    stage,
    workCount,
    lateMornings,
    money: money - state.money,
    stats: Object.fromEntries(REPORTED_STATS.map((key) => [key, next.stats[key]])),
    delta: Object.fromEntries(
      REPORTED_STATS.map((key) => [
        key,
        Math.round((next.stats[key] - state.stats[key]) * 10) / 10,
      ]),
    ),
    tasks: activeTasks(state)
      .filter((task) => task.special !== 'tutorial')
      .map((task) => ({
        id: task.id,
        name: task.name,
        deadline: task.deadline,
        need: taskEstimate(state, task),
        assigned: assigned[task.id] ?? 0,
      })),
  };
}
