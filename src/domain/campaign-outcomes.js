import { gpa } from './academic-grades.js';
import { notice } from './notifications.js';
import { events } from './catalog.js';
import { balance } from './balance.js';
import {
  exhibitionPasses,
  exhibitionReason,
  exhibitionSchoolPasses,
  exhibitionSchoolReason,
} from './exhibition-rules.js';
// 3-1 weighs more than any single earlier term, but five earlier terms still count.
export function cumulativeGpa(state) {
  const current = gpa(state, 1);
  if (!current) return state.campaign.priorGpa;
  return Math.round((current * 0.6 + state.campaign.priorGpa * 0.4) * 100) / 100;
}
// Rank among 90 classmates whose GPAs follow a bell curve around the school's usual mean.
export function classRank(gpaValue) {
  const { mean, spread } = balance.admissions.classGpa;
  const z = (gpaValue - mean) / spread;
  const above = 1 - 0.5 * (1 + Math.tanh(0.7978845608 * (z + 0.044715 * z ** 3)));
  return Math.max(1, Math.min(90, Math.round(1 + above * 89)));
}
// This year's paper-screening cut for an SNU department; it drifts a little every year.
export function snuCutoff(state, department) {
  const config = balance.admissions.snuFirstRound;
  const base = config.cutoffs[department];
  if (base === undefined) return null;
  const drift = ((((state.seed >>> 0) % 11) - 5) / 5) * config.yearShift;
  return Math.round((base + drift) * 100) / 100;
}
export function lifeOutcome(state) {
  const s = state.stats;
  if (s.hp < 20 || s.stress > 80) return '병원 · 건강부터 회복하기';
  if (s.reputation < 10) return '감옥 · 위험한 선택의 결과';
  if (s.hp > 80 && s.stress < 20) return '헬창 · 운동이 남긴 체력';
  if (s.reputation > 80) return '인싸 · 함께한 친구들';
  if (s.reputation < 30 || s.stress > 60) return '방구석 · 잠시 쉬어가는 시간';
  return '무난 · 한 해를 마쳤다';
}
export function firstRoundResults(state) {
  const grade = cumulativeGpa(state),
    apps = state.campaign.applications;
  const cutoff = apps.snu ? snuCutoff(state, apps.snu) : null;
  state.flags.hannah_first_round_snu = Boolean(
    apps.snu &&
    state.documents &&
    cutoff !== null &&
    grade >= cutoff &&
    state.stats.reputation > 15,
  );
  state.flags.hannah_first_round_kaist = Boolean(
    apps.kaist && state.documents && grade > 3.6 && state.stats.reputation > 45,
  );
  const line = (school, applied, passed) =>
    `${school} ${!applied ? '미지원' : passed ? '1차 합격' : '1차 불합격'}`;
  return `누적 학점 ${grade.toFixed(2)} · ${line(`서울대 ${apps.snu ?? ''}`.trim(), apps.snu, state.flags.hannah_first_round_snu)} · ${line('카이스트', apps.kaist, state.flags.hannah_first_round_kaist)}`;
}
export function finalCampaignResults(state) {
  if (state.flags.hannah_final_results) return;
  state.flags.hannah_final_results = true;
  const s = state.stats,
    grade = cumulativeGpa(state),
    apps = state.campaign.applications;
  const snuCut = apps.snu ? snuCutoff(state, apps.snu) : null;
  const specifications = [
    [
      'top_interview',
      '서울대',
      apps.snu,
      state.flags.exhibition
        ? exhibitionPasses(state)
        : (state.flags.hannah_first_round_snu ?? (snuCut !== null && grade >= snuCut)) &&
          s.hp > 10 &&
          s.reputation > 15 &&
          s.math > 60 &&
          (state.flags.story_interview_snu_score ?? state.interviewScore) >= 50,
      state.flags.exhibition
        ? exhibitionReason(state)
        : !state.flags.hannah_first_round_snu
          ? '1차 불합격'
          : s.math <= 60
            ? '수학 부족'
            : s.reputation <= 15
              ? '평판 부족'
              : s.hp <= 10
                ? '건강 악화'
                : '면접 부족',
    ],
    [
      'kaist_postech',
      '카이스트',
      apps.kaist,
      state.flags.exhibition
        ? exhibitionSchoolPasses(state, 'kaist')
        : (state.flags.hannah_first_round_kaist ?? grade > 3.6) &&
          s.hp > 20 &&
          s.reputation > 45 &&
          s.math > 55 &&
          s.science > 35 &&
          (state.flags.story_interview_kaist_score ?? state.interviewScore) >= 50,
      state.flags.exhibition
        ? exhibitionSchoolReason(state, 'kaist')
        : !state.flags.hannah_first_round_kaist
          ? '1차 불합격'
          : s.math <= 55
            ? '수학 부족'
            : s.science <= 35
              ? '과학 부족'
              : s.hp <= 20
                ? '건강 악화'
                : '면접 부족',
    ],
    [
      'yonsei',
      '연세대',
      apps.yonsei,
      state.flags.exhibition
        ? exhibitionSchoolPasses(state, 'yonsei')
        : s.math > 60 && state.flags.ai_glasses_caught !== true,
      state.flags.exhibition
        ? exhibitionSchoolReason(state, 'yonsei')
        : state.flags.ai_glasses_caught
          ? '부정행위 적발'
          : '수학 부족',
    ],
  ];
  for (const [id, school, department, passes, reason] of specifications) {
    const event = events[id];
    const previous = state.admissions.find((a) => a.profile === id || a.name === event.name);
    state.admissions = state.admissions.filter((a) => !(a.profile === id || a.name === event.name));
    state.admissions.push({
      ...previous,
      name: event.name,
      profile: id,
      school,
      department: department ?? null,
      applied: Boolean(department),
      accepted: Boolean(department && passes && (state.documents || state.flags.exhibition)),
      score: previous?.score ?? Math.round(s.math),
      week: 37,
      reason: !department
        ? '미지원'
        : !state.documents && !state.flags.exhibition
          ? '서류 미제출'
          : passes
            ? department
            : reason,
    });
  }
  // The exhibition ending is SNU or another year, nothing in between.
  const mit =
    !state.flags.exhibition &&
    s.reputation > 80 &&
    s.math > 70 &&
    grade > 4.2 &&
    state.money >= state.campaign.allowanceReceived * 0.9;
  state.admissions.push({
    name: 'MIT 특별 엔딩',
    score: Math.round((grade / 4.3) * 100),
    accepted: mit,
    week: 37,
    special: true,
    applied: mit,
    reason: mit ? '평판·수학·학점·저축 모두 충족' : '',
  });
  const middle = !state.flags.exhibition && s.reputation > 15 && s.math > 40 && grade > 3.2;
  state.admissions.push({
    name: '중간대학',
    score: Math.round((grade / 4.3) * 100),
    accepted: middle,
    week: 37,
    special: true,
    applied: true,
    reason: middle ? '' : grade <= 3.2 ? '학점 부족' : s.math <= 40 ? '수학 부족' : '평판 부족',
  });
  notice(state, '수고하셨습니다', '입시 결과가 도착했습니다.', 'event');
}

const OUTCOME_ORDER = [
  'MIT 특별 엔딩',
  'top_interview',
  'kaist_postech',
  'yonsei',
  'korea_university',
];
const SCHOOL_NAMES = {
  'MIT 특별 엔딩': 'MIT',
  top_interview: '서울대학교',
  kaist_postech: '카이스트',
  yonsei: '연세대학교',
  korea_university: '고려대학교',
  '창의도전 전형 발표': '창의도전 전형',
  '연논 · 논술 실전': '연세대학교',
  중간대학: '중간대학',
};
// The single headline result of the year: the best offer, or another year of preparation.
export function finalOutcome(state) {
  const accepted = state.admissions.filter((a) => a.accepted && !a.exam);
  const order = (a) => {
    const index = OUTCOME_ORDER.findIndex((key) => key === a.profile || key === a.name);
    return index >= 0 ? index : a.name === '중간대학' ? 90 : 50;
  };
  const best = [...accepted].sort((a, b) => order(a) - order(b))[0] ?? null;
  return {
    best,
    school: best ? (SCHOOL_NAMES[best.profile] ?? SCHOOL_NAMES[best.name] ?? best.name) : '재수',
    department: best?.department ?? null,
    life: lifeOutcome(state),
  };
}
