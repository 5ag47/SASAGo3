import { activeTasks, courses, events, MAJORS, REQUIRED, TUTORIAL_TASKS } from './catalog.js';
import { finalCampaignResults, firstRoundResults } from './campaign-outcomes.js';
import { recurringCampaignTasks } from './campaign.js';
import { secondSemesterCourses } from './enrollment.js';
import { addTask, academyTasks } from './tasks.js';
import { applyEffects, random } from './random.js';
import { matchesCondition } from './conditions.js';
import { resolveAdmission } from './grades.js';
import { CLEANING_WEEKS } from './school-calendar.js';
import { enrollCourses } from './course-progress.js';
import { courseSet, addUrbanProject } from './enrollment.js';
import { notice } from './notifications.js';
import { announceChapters } from './story.js';
import { calendarTiming } from './calendar-date.js';
import { activityLock } from './senior-year.js';
import { deliverClassmateNews } from './classmates.js';
import { effectMap, scenarioScore } from './scenarios.js';
import { emptyPlan } from './auto-plan.js';
import { exhibitionTiming } from './exhibition-rules.js';
import { isVacation } from './senior-year.js';
import pacing from '../../data/event-pacing.json' with { type: 'json' };
export { notice } from './notifications.js';
export function beginWeek(state) {
  announceChapters(state);
  if (state.week === 25) {
    state.courses = secondSemesterCourses(state.major, state.electives);
    state.campaign.nights = state.campaign.nights.map((s) =>
      s.activity === 'study' && !state.courses.includes(s.target)
        ? { activity: 'sleep', target: null }
        : s,
    );
    enrollCourses(state);
    notice(state, '2학기 시작', '5월에 신청한 2학기 과목으로 시작합니다. 1학기 성적은 보존됩니다.');
  }
  if (state.week === 0)
    for (const [id, task] of Object.entries(TUTORIAL_TASKS)) addTask(state, id, task);
  dispatchDayEvents(state, 0);
  deliverClassmateNews(state);
  academyTasks(state);
  addUrbanProject(state);
  recurringCampaignTasks(state);
  if (state.week === 37) finalCampaignResults(state);
  if (CLEANING_WEEKS.includes(state.week)) {
    addTask(state, `clean-${state.week}`, {
      name: '월말 호실·냉장고 점검',
      description: '방 청소 한 칸을 배정하면 자동으로 완료돼요. 미완료 시 평판 -3.',
      special: 'clean',
      target: 1,
      deadline: state.week,
      reward: { reputation: 2 },
      penalty: { reputation: -3 },
    });
  }
  // Old targets may no longer be actionable after a deadline or a major change.
  state.plan = state.plan.map((slot) => {
    if (slot.activity === 'study' && !state.courses.includes(slot.target))
      return { ...slot, target: state.courses[0] };
    if (slot.activity === 'task' && state.tasks[slot.target]?.status !== 'active')
      return { activity: 'sleep', target: null };
    if (activityLock(state, slot.activity)) return { activity: 'sleep', target: null };
    return slot;
  });
  state.plan = emptyPlan(state);
}

// Random events (the 기획 문서 list and everyday dorm life) are not tied to a date: at most
// one comes after the week's schedule (see weeklyEvent), so the player plays the week first.
const SERIES = pacing.series;
export const EVENT_POOL = { ...Object.fromEntries(SERIES.map((id) => [id, 0])), ...pacing.weights };
export function dispatchDayEvents(state, day, phase = 'start', definitions = events) {
  for (const [id, event] of Object.entries(definitions)) {
    const special = exhibitionTiming(state, id);
    if (special === null) continue;
    if (special === undefined && Object.hasOwn(EVENT_POOL, id)) continue;
    const timing = special ?? calendarTiming('event:' + id, event.week, event.day ?? 0);
    if (
      event.manual ||
      (event.phase ?? 'start') !== phase ||
      timing.week !== state.week ||
      timing.day !== day ||
      state.flags.eventDeliveries?.[id] ||
      (event.course && !state.courses.includes(event.course))
    )
      continue;
    state.flags.eventDeliveries ??= {};
    state.flags.eventDeliveries[id] = true;
    if (
      !matchesCondition(state, event.when) ||
      (event.chance !== undefined &&
        event.chance < 1 &&
        (event.chance <= 0 || random(state) >= event.chance))
    )
      continue;
    deliverEvent(state, id, event);
  }
}

function deliverEvent(state, id, event) {
  if (event.kind === 'task') {
    applyEffects(state, event.effect);
    addTask(state, id, event);
  } else if (['notice', 'birthday', 'admission', 'creative'].includes(event.kind)) {
    applyEffects(state, event.effect);
    Object.assign(state.flags, event.flags);
    state.money += event.income ?? 0;
    state.campaign.lateRisk = Math.min(1, state.campaign.lateRisk + (event.lateRisk ?? 0));
    let text = id === 'story_first_round' ? firstRoundResults(state) : event.description;
    if (event.scenarioKind === 'exam') {
      const score = scenarioScore(state, event, () => random(state));
      state.assessments.push({
        id: `${id}:${event.grade.assessmentId}`,
        course: event.course,
        kind: event.grade.kind,
        score,
        term: state.week <= 16 ? 1 : 2,
        week: state.week,
      });
      text = `${event.description} ${score}점.`;
    }
    if (event.outcomes) {
      const outcome = event.outcomes.find((o) => matchesCondition(state, o.when));
      if (outcome) {
        applyEffects(state, effectMap(outcome.effects));
        text = outcome.description;
      }
    }
    if (event.kind === 'birthday') {
      const popular = state.stats.charm + state.stats.reputation >= 100;
      applyEffects(state, { stress: popular ? -15 : -6, reputation: popular ? 3 : 1 });
      text = popular
        ? '친구들이 작은 케이크를 준비했어요. 스트레스 -15, 평판 +3.'
        : '조용하지만 따뜻한 축하를 받았어요. 스트레스 -6, 평판 +1.';
    }
    if (['top_interview', 'kaist_postech', 'yonsei'].includes(id)) {
      notice(state, event.name, '전형 일정을 마쳤습니다. 최종 결과는 12월에 발표됩니다.', 'event');
      return;
    }
    if (['admission', 'creative'].includes(event.kind)) {
      const accepted = resolveAdmission(state, event);
      const record = state.admissions.at(-1);
      const applied = record.applied !== false;
      if (record.exam && applied) {
        applyEffects(state, { stress: record.grade <= 3 ? -6 : 6 });
        text = `수능 ${record.grade}등급. 고대 최저와 정시 결과에 반영돼요.`;
      } else {
        if (applied) applyEffects(state, { stress: accepted ? -8 : 8 });
        text = applied
          ? `${accepted ? '합격 기준 통과!' : '아쉬운 결과예요.'} 결과 알림에서 점수와 평가 기준을 확인하세요.`
          : record.exam
            ? '수능에 응시하지 않았어요.'
            : '지원하지 않은 전형입니다.';
      }
    }
    notice(state, event.name, text, event.kind === 'notice' ? 'info' : 'event');
  } else if (!Object.hasOwn(state.choices, id)) {
    applyEffects(state, event.effect);
    state.pending.push(id);
    state.flags.choicesThisWeek =
      state.flags.choiceWeek === state.week ? (state.flags.choicesThisWeek ?? 0) + 1 : 1;
    state.flags.choiceWeek = state.week;
    notice(state, event.name, event.description, 'choice');
  }
}

// After the week's schedule: at most one random event, drawn with the save's seed and never
// the same one twice. 좋아하는 애 series: in order, from each event's week, at most one per
// seriesGap weeks (March to October). Others spread evenly to December: the chance is the
// events left over the weeks left. Weeks with two decisions already, and vacations, get none.
export function weeklyEvent(state) {
  if (state.flags.exhibition) return boothEvent(state);
  if (state.week < pacing.firstWeek || state.week > 39 || isVacation(state.week)) return null;
  if (state.flags.choiceWeek === state.week && state.flags.choicesThisWeek >= 2) return null;
  const open = (id) => {
    const event = events[id];
    return (
      event &&
      exhibitionTiming(state, id) === undefined &&
      !state.flags.eventDeliveries?.[id] &&
      !Object.hasOwn(state.choices, id) &&
      !state.pending.includes(id) &&
      (!event.course || state.courses.includes(event.course))
    );
  };
  const ready = (id) =>
    open(id) && events[id].week <= state.week && matchesCondition(state, events[id].when);
  const story = SERIES.find(ready);
  if (story && state.week - (state.flags.seriesWeek ?? -99) >= pacing.seriesGap) {
    state.flags.seriesWeek = state.week;
    return offerPoolEvent(state, story);
  }
  const others = Object.entries(pacing.weights);
  const left = others.filter(
    ([id]) =>
      open(id) && (events[id].week > state.week || matchesCondition(state, events[id].when)),
  ).length;
  let weeksLeft = 0;
  for (let week = state.week; week <= 39; week++) if (!isVacation(week)) weeksLeft++;
  const choices = others.filter(([id]) => ready(id));
  if (!choices.length || random(state) >= left / weeksLeft) return null;
  let roll = random(state) * choices.reduce((sum, [, weight]) => sum + weight, 0);
  const [id] = choices.find(([, weight]) => (roll -= weight) < 0) ?? choices.at(-1);
  return offerPoolEvent(state, id);
}

// 전시 모드: a visitor plays only a few March weeks, so the year-long spread does not apply.
// Every week from the first gets one event after the schedule, any of them, weighted to the
// fun ones; the 좋아하는 애 series still goes in order (its next step joins the draw).
function boothEvent(state) {
  if (state.week < 1 || state.week > 39) return null;
  if (state.flags.choiceWeek === state.week && state.flags.choicesThisWeek >= 2) return null;
  const ready = (id) =>
    events[id] &&
    exhibitionTiming(state, id) === undefined &&
    !state.flags.eventDeliveries?.[id] &&
    !Object.hasOwn(state.choices, id) &&
    !state.pending.includes(id) &&
    (!events[id].course || state.courses.includes(events[id].course)) &&
    matchesCondition(state, events[id].when);
  const story = SERIES.find(ready);
  const choices = [
    ...(story ? [[story, pacing.boothSeriesWeight]] : []),
    ...Object.entries(pacing.weights).filter(([id]) => ready(id)),
  ];
  if (!choices.length) return null;
  let roll = random(state) * choices.reduce((sum, [, weight]) => sum + weight, 0);
  const [id] = choices.find(([, weight]) => (roll -= weight) < 0) ?? choices.at(-1);
  return offerPoolEvent(state, id);
}

// Delivers one pool event now (once per game). Returns its id, or null if it cannot come.
export function offerPoolEvent(state, id) {
  const event = events[id];
  if (
    !event ||
    state.flags.eventDeliveries?.[id] ||
    Object.hasOwn(state.choices, id) ||
    !matchesCondition(state, event.when)
  )
    return null;
  state.flags.eventDeliveries ??= {};
  state.flags.eventDeliveries[id] = true;
  state.flags.poolDeadlines = { ...state.flags.poolDeadlines, [id]: Math.min(40, state.week + 1) };
  deliverEvent(state, id, event);
  return id;
}
