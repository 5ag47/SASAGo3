import { CHARACTERS, courses, ELECTIVES, MAJORS, roles } from '../catalog.js';
import { validPriorGpa } from '../prior-gpa.js';
import { baseState } from '../state.js';
import { TEST_GOAL_GAIN } from '../campaign-state.js';
import { emptyPlan } from '../auto-plan.js';
import { applyEffects } from '../random.js';
import { beginWeek } from '../events.js';
import { enrollCourses } from '../course-progress.js';
import { courseSet } from '../enrollment.js';
import { requireRule } from '../errors.js';
export function createGame(profile, seed = 20261013) {
  requireRule(
    typeof profile?.name === 'string' &&
      profile.name.trim().length > 0 &&
      profile.name.trim().length <= 12,
    'PROFILE_NAME',
    '이름은 1~12자로 입력해 주세요.',
  );
  requireRule(
    Object.hasOwn(CHARACTERS, profile.character) &&
      Object.hasOwn(roles, profile.role) &&
      Object.hasOwn(MAJORS, profile.major),
    'PROFILE_OPTION',
    '캐릭터·특성·전공을 다시 선택해 주세요.',
  );
  const priorGpa = profile.priorGpa === undefined ? 4 : profile.priorGpa;
  requireRule(
    validPriorGpa(priorGpa),
    'PROFILE_GPA',
    '이전 학점은 0.00~4.30 사이로 입력해 주세요.',
  );
  const state = baseState(seed);
  const electives = profile.electives === undefined ? [] : profile.electives;
  requireRule(
    Array.isArray(electives) &&
      electives.length <= ELECTIVES.length &&
      new Set(electives).size === electives.length &&
      electives.every((id) => ELECTIVES.includes(id)),
    'ELECTIVES_INVALID',
    '선택과목을 다시 확인해 주세요.',
  );
  Object.assign(state, {
    created: true,
    name: profile.name.trim(),
    character: profile.character,
    role: profile.role,
    major: profile.major,
    electives: [...electives],
    courses: courseSet(profile.major, electives),
  });
  applyEffects(state, roles[profile.role].stats, 1, { growth: false });
  state.campaign.playerId = 'SASA-' + (seed >>> 0).toString(16).toUpperCase();
  state.campaign.priorGpa = Math.round(priorGpa * 100) / 100;
  state.flags.testGoal = Math.round(state.stats.math) + TEST_GOAL_GAIN;
  state.flags.winterWeek = 0;
  requireRule(
    profile.exhibition === undefined || typeof profile.exhibition === 'boolean',
    'PROFILE_OPTION',
    '체험판 설정을 다시 확인해 주세요.',
  );
  if (profile.exhibition) state.flags.exhibition = true;
  enrollCourses(state);
  // The first week starts empty: the tutorial asks the player to plan it themselves.
  beginWeek(state);
  state.plan = emptyPlan(state);
  return state;
}
export const profileCommands = {
  create: {
    fields: ['type', 'profile'],
    profileShape: {
      required: ['name', 'character', 'role', 'major'],
      optional: ['electives', 'priorGpa', 'exhibition'],
    },
    startsGame: true,
    apply(state, command) {
      requireRule(!state.created, 'ALREADY_CREATED', '이미 시작한 게임이에요.');
      const next = createGame(command.profile, state.seed);
      next.flags.runRevision = state.revision + 1;
      return next;
    },
  },
};
