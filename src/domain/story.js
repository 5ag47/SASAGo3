import chapters from '../../data/chapters.json' with { type: 'json' };
import { notice } from './notifications.js';
import { testGoal } from './campaign-state.js';
import { winterIndex } from './winter.js';
export { chapters };
const conditions = {
  thesisComplete: (state) => state.tasks.thesis?.status === 'completed',
  essayComplete: (state) => state.tasks.essay?.status === 'completed',
  anyAdmission: (state) => state.admissions.some((result) => result.accepted),
};
export const STORY_ACTIONS = ['tutorial', 'tasks', 'admissions', 'shop', 'continue'];
export function chapterIssues(records) {
  const issues = [];
  for (const [id, chapter] of Object.entries(records)) {
    if (
      !/^[a-z0-9-]+$/.test(id) ||
      !Number.isInteger(chapter.week) ||
      chapter.week < 0 ||
      chapter.week > 41 ||
      (chapter.winterWeek !== undefined &&
        (chapter.week !== 0 ||
          !Number.isInteger(chapter.winterWeek) ||
          chapter.winterWeek < 0 ||
          chapter.winterWeek > 7)) ||
      !chapter.title ||
      !chapter.location ||
      !STORY_ACTIONS.includes(chapter.action) ||
      !Array.isArray(chapter.pages) ||
      chapter.pages.length < 1 ||
      chapter.pages.length > 12
    ) {
      issues.push(`${id}: invalid chapter`);
      continue;
    }
    for (const page of chapter.pages)
      if (
        typeof page.speaker !== 'string' ||
        typeof page.text !== 'string' ||
        !page.text.length ||
        page.text.length > 500 ||
        (page.when && (!Object.hasOwn(conditions, page.when) || !page.otherwise))
      )
        issues.push(`${id}: invalid page`);
  }
  return issues;
}
// Winter chapters (week 0) may name a winter sub-week; they open when that sub-week starts.
const subWeek = (chapter) => chapter.winterWeek ?? 0;
const reached = (state, chapter) =>
  chapter.week < state.week ||
  (chapter.week === state.week && (state.week !== 0 || subWeek(chapter) <= winterIndex(state)));
export function availableChapters(state) {
  return Object.entries(chapters)
    .filter(([, chapter]) => reached(state, chapter))
    .sort((a, b) => a[1].week - b[1].week || subWeek(a[1]) - subWeek(b[1]))
    .map(([id, chapter]) => ({ id, ...chapter }));
}
// Chapters that begin right now (this week, or this winter sub-week).
export const currentChapters = (state) =>
  availableChapters(state).filter(
    (chapter) =>
      chapter.week === state.week && (state.week !== 0 || subWeek(chapter) === winterIndex(state)),
  );
export function chapterProgress(state, id) {
  return state.story?.[id] ?? { page: 0, read: false };
}
export function chapterText(state, page) {
  const text = page.when && !conditions[page.when](state) ? page.otherwise : page.text;
  return text.replaceAll('{testGoal}', String(testGoal(state)));
}
export function validStory(value) {
  return (
    value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.entries(value).every(
      ([id, progress]) =>
        Object.hasOwn(chapters, id) &&
        progress &&
        Object.keys(progress).length === 2 &&
        typeof progress.read === 'boolean' &&
        Number.isInteger(progress.page) &&
        progress.page >= 0 &&
        progress.page < chapters[id].pages.length &&
        (!progress.read || progress.page === chapters[id].pages.length - 1),
    )
  );
}
export function progressChapter(state, id, action) {
  if (
    !Object.hasOwn(chapters, id) ||
    !reached(state, chapters[id]) ||
    !['next', 'skip'].includes(action)
  )
    return false;
  const progress = chapterProgress(state, id),
    last = chapters[id].pages.length - 1;
  state.story[id] =
    action === 'skip' || progress.page >= last
      ? { page: last, read: true }
      : { page: progress.page + 1, read: false };
  return true;
}
export function announceChapters(state) {
  for (const chapter of currentChapters(state))
    if (!state.notices.some((n) => n.chapter === chapter.id))
      notice(state, chapter.title, chapter.location, 'story', { chapter: chapter.id });
}
