import { courses } from './catalog.js';
import { clamp, random } from './random.js';
import { courseAbility } from './course-progress.js';
import { balance } from './balance.js';
// 영재학교 4.3 scale with plus/minus steps; the curve is generous like the real school's.
const LETTERS = [
  [95, 'A+', 4.3],
  [90, 'A0', 4.0],
  [85, 'A-', 3.7],
  [80, 'B+', 3.3],
  [75, 'B0', 3.0],
  [70, 'B-', 2.7],
  [65, 'C+', 2.3],
  [60, 'C0', 2.0],
  [50, 'D', 1.0],
];
export const letterGrade = (score) => {
  const row = LETTERS.find(([min]) => score >= min);
  return row ? [row[1], row[2]] : ['F', 0];
};
export function courseGrades(state, term = 1) {
  const ids = [...new Set(state.assessments.filter((a) => a.term === term).map((a) => a.course))];
  return ids.map((id) => {
    const course = courses[id];
    const marks = state.assessments.filter((a) => a.course === id && a.term === term);
    let total = 0;
    let weight = 0;
    for (const [kind, w] of Object.entries(course.assessments)) {
      const scores = marks.filter((m) => m.kind === kind);
      if (scores.length) {
        total += (scores.reduce((sum, a) => sum + a.score, 0) / scores.length) * w;
        weight += w;
      }
    }
    const score = Math.round((total / (weight || 1)) * 10) / 10;
    const [letter, point] = letterGrade(score);
    return { id, ...course, marks, score, letter, point, provisional: weight < 0.99 };
  });
}
export function gpa(state, term = 1) {
  const grades = courseGrades(state, term);
  const credits = grades.reduce((sum, c) => sum + c.credits, 0);
  return credits
    ? Math.round((grades.reduce((sum, c) => sum + c.point * c.credits, 0) / credits) * 100) / 100
    : 0;
}
// 영재학교 exams are curved; even a bad term rarely drops below the C range.
const EXAM_FLOOR = 64;
export function examBaseScore(ability, week = balance.exams.reliefEnds) {
  const config = balance.exams;
  const earlyCourse = config.introRelief * Math.max(0, 1 - week / config.reliefEnds);
  return config.base + earlyCourse + ability * config.abilityWeight;
}
export function assess(state, kind, sourceId) {
  const term = state.week <= 16 ? 1 : 2;
  // 교양 courses with no exams (studyable: false) are not tested, so they never get a mark.
  const tested = state.courses.filter((id) => courses[id]?.studyable !== false);
  const result = tested.map((id) => {
    const ability = courseAbility(state, id);
    const roll = random(state);
    const config = balance.exams;
    const difficulty =
      roll < config.hardChance
        ? config.hardPenalty
        : roll > 1 - config.hardChance
          ? config.easyBonus
          : (roll - 0.5) * config.normalSpread;
    // Exam-day condition: arriving rested pays off, cramming into exhaustion costs points.
    const condition = (state.stats.hp - 50) * 0.06 - Math.max(0, state.stats.stress - 55) * 0.22;
    const score =
      kind === 'quiz' && state.flags.next_quiz_perfect
        ? 100
        : Math.round(
            clamp(examBaseScore(ability, state.week) + difficulty + condition, EXAM_FLOOR, 100),
          );
    const mark = {
      id: `${term}-${id}-${kind}-${state.week}${sourceId ? '-' + sourceId : ''}`,
      course: id,
      kind,
      score,
      term,
      week: state.week,
      difficulty: Math.round(difficulty),
    };
    state.assessments.push(mark);
    return `${courses[id].short} ${score}점${difficulty <= -10 ? ' (고난도)' : difficulty >= 5 ? ' (쉬운 출제)' : ''}`;
  });
  if (kind === 'quiz') state.flags.next_quiz_perfect = false;
  return result;
}
