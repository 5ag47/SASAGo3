import { activeTasks, courses, studyCourses } from './catalog.js';
import { lockedSlots } from './schedule.js';
import { taskEstimate } from './task-modules/registry.js';
import { courseMastery } from './course-progress.js';
import { balance } from './balance.js';
import { isVacation, WORK_ACTIVITIES } from './senior-year.js';

const workOrder = [1, 4, 7, 10, 13, 16, 19, 2, 5, 8, 11, 14, 17, 20, 0, 3, 6, 9, 12, 15, 18];
const workActivities = [...WORK_ACTIVITIES, 'lecture'];
// A fresh application form: fixed classes stay, every other slot starts unassigned.
export function emptyPlan(state) {
  const locked = lockedSlots(state);
  return Array.from({ length: 21 }, (_, index) =>
    locked[index]
      ? { ...locked[index] }
      : { activity: index % 3 === 0 ? 'skip' : 'free', target: null },
  );
}
export function buildPreset(state, preset = 'balanced') {
  const locked = lockedSlots(state);
  const free = workOrder.filter((index) => !locked[index]);
  const plan = Array.from({ length: 21 }, (_, index) =>
    locked[index]
      ? { ...locked[index] }
      : { activity: index % 3 === 0 ? 'skip' : 'sleep', target: null },
  );
  // Each week starts empty (2026-12 feedback): only school-fixed slots, the rest free.
  if (preset === 'empty') return plan;
  if (preset === 'play') {
    // 전시 「놀기」 card: evenings of games and outings, mornings left empty.
    for (const index of free)
      if (index % 3 !== 0)
        plan[index] = { activity: index % 3 === 2 ? 'game' : 'out', target: null };
    return plan;
  }
  if (preset === 'rest') {
    // Recovery deliberately leaves room for sleep rather than seven late game nights.
    for (const [index, activity] of [
      [7, 'exercise'],
      [16, 'exercise'],
      [19, 'game'],
    ])
      if (!locked[index]) plan[index] = { activity, target: null };
    return plan;
  }
  const fixedWork = Object.values(locked).filter((slot) =>
    workActivities.includes(slot.activity),
  ).length;
  const budget =
    state.fatigue >= 2 ||
    state.stats.hp < balance.learning.lowHealth ||
    state.stats.stress >= balance.learning.stressThreshold
      ? balance.presets.recoveryWorkSlots
      : balance.presets.workSlots;
  const workSlots = free.slice(0, Math.max(0, budget - fixedWork));
  const tasks = activeTasks(state).sort((a, b) => a.deadline - b.deadline || a.start - b.start);
  const queue = tasks.flatMap((task) => {
    const limit = task.module?.params?.weeklyLimit;
    const available = Number.isInteger(limit)
      ? Math.max(0, limit - (task.attempts?.week === state.week ? task.attempts.weekCount : 0))
      : 21;
    const estimate = taskEstimate(state, task);
    const spread =
      task.target >= 8
        ? Math.max(
            balance.presets.longProjectSlots,
            Math.ceil(estimate / Math.max(1, task.deadline - state.week + 1)),
          )
        : estimate;
    return Array.from({ length: Math.min(estimate, available, spread) }, () => task);
  });
  const taskBudget =
    preset === 'tasks'
      ? workSlots.length
      : Math.min(workSlots.length, balance.presets.balancedTaskSlots);
  const subjectOrder = [...studyCourses(state)].sort(
    (a, b) => courseMastery(state, a) - courseMastery(state, b),
  );
  // 수학 능력 grows from math courses that are not grade-only (수세 rather than 선대).
  const mathCourses = studyCourses(state).filter((id) => courses[id].ability === 'math');
  const math = mathCourses.find((id) => !courses[id].gradeOnly) ?? mathCourses[0];
  let taskCount = 0,
    studyCount = 0;
  for (const index of workSlots) {
    const task =
      index % 3 !== 0 && preset !== 'math' && taskCount < taskBudget ? queue.shift() : null;
    if (task) {
      taskCount++;
      plan[index] =
        task.special === 'tutorial'
          ? { activity: 'study', target: math }
          : { activity: task.special === 'clean' ? 'clean' : 'task', target: task.id };
    } else {
      plan[index] = {
        activity: 'study',
        target:
          preset === 'math'
            ? math
            : subjectOrder[(studyCount++ + state.week) % subjectOrder.length],
      };
    }
  }
  // CSAT preparation competes with coursework: one study slot a week, two in vacation.
  if (state.flags.csat === 'prepare' && state.week <= 33) {
    let csat = isVacation(state.week) ? 2 : 1;
    for (const index of [...workSlots].reverse())
      if (index % 3 !== 0 && csat > 0 && plan[index].activity === 'study') {
        plan[index] = { activity: 'csat_study', target: null };
        csat--;
      }
  }
  const assignSocial = (preferred, activity, target = null) => {
    const index = [preferred, ...free].find(
      (index) => !locked[index] && !workSlots.includes(index) && plan[index].activity === 'sleep',
    );
    if (index !== undefined) plan[index] = { activity, target };
  };
  assignSocial(4, state.group ? 'study_group' : 'sleep');
  // Teacher visits are scheduled only while a recommendation letter needs them.
  if (state.recommendation?.status === 'preparing')
    assignSocial(13, 'teacher', state.recommendation.teacher);
  assignSocial(7, 'exercise');
  assignSocial(19, 'game');
  return plan;
}
