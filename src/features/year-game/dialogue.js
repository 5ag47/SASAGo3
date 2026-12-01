import { activeTasks, period } from '../../domain/catalog.js';

// Lines the character says when tapped in the lobby. Situational lines come first so the
// player sees how they are doing; everyday lines fill in so taps rarely repeat.
const EVERYDAY = [
  '오늘 급식 뭐더라… 아 맞다, 카레.',
  '룸메 또 알람 다섯 개 맞춰 놨네.',
  '자습 몇 시까지지?',
  '책상 정리하면 공부 잘될 것 같은 기분.',
  '매점 바나나우유 아직 남았으려나.',
  '이 문제 어제 풀었던 거랑 비슷한데…',
  '샤프심 또 다 썼다. 어디 갔지.',
  '복도에서 누가 노래 부른다. 잘 부르네?',
  '창밖 보니까 날씨 좋다. 공부하기 아깝다.',
  '물 좀 마시고 와야겠다.',
  '플래너에 체크 표시 하는 맛에 공부하지.',
  '이번 주도 무사히 넘기자.',
  '단톡방 알림 300개… 나중에 볼래.',
  '노트 필기 이번엔 예쁘게 해 보자.',
  '고3인 거 아직도 실감 안 나.',
];
const MORNING = [
  '아침 자습 갈까 말까… 가야지.',
  '눈은 떴는데 몸이 안 일어나.',
  '오늘 1교시 뭐였지?',
];
const NIGHT = [
  '벌써 이 시간이야? 하루 진짜 빠르다.',
  '연장 자습 신청할 걸 그랬나.',
  '내일의 나에게 맡기자. 오늘은 여기까지.',
  '불 끄기 전에 한 문제만 더.',
  '사감 선생님 순찰 도신다. 조용히…',
];
const TIRED = [
  '침대가 나를 부른다…',
  '오늘은 진짜 일찍 자야겠어.',
  '눈이 자꾸 감겨. 잠깐 엎드려 있을까.',
  '체력이 바닥이야. 좀 쉬자.',
];
const STRESSED = [
  '머리가 하나도 안 돌아가.',
  '잠깐 산책이라도 하고 올까.',
  '아무 생각 없이 노래만 듣고 싶다.',
  '할 게 너무 많아… 하나씩 하자, 하나씩.',
];
const EXAM = [
  '시험 범위 어디까지였지? 다시 확인해야겠다.',
  '이번 시험만 끝나면 실컷 잘 거야.',
  '기출 한 번만 더 돌려 보자.',
];
const VACATION = [
  '방학인데 왜 더 바쁜 것 같지.',
  '방학 때 계획한 거 반이라도 하자.',
  '늦잠 자고 싶다… 그래도 일어나야지.',
];
const APPLICATIONS = [
  '자소서 첫 문장이 제일 어려워.',
  '원서 쓰니까 진짜 고3 같네.',
  '면접에서 뭐 물어볼까… 떨린다.',
];
const BROKE = ['용돈이 벌써 이것밖에 안 남았어?', '이번 주는 매점 참자.'];
const POPULAR = ['같이 공부하자는 연락이 왔네!', '친구들 덕분에 오늘도 버틴다.'];
const MATH_GOOD = ['이 문제, 다른 풀이도 있을 것 같은데?', '수학이 조금씩 재밌어지고 있어.'];
const DEADLINE = (name) => [`${name}, 이번 주 마감이었지…`, `${name}부터 끝내 놓자.`];

export function dialogueLines(state, night = false) {
  const { stats, week } = state;
  const label = period(week).label ?? '';
  const due = activeTasks(state).find((task) => task.deadline === week);
  const situational = [
    ...(stats.hp < 35 ? TIRED : []),
    ...(stats.stress >= 65 ? STRESSED : []),
    ...(due ? DEADLINE(due.name) : []),
    ...(/고사|기말|시험/.test(label) ? EXAM : []),
    ...(/방학/.test(label) ? VACATION : []),
    ...(/원서|면접|수능/.test(label) ? APPLICATIONS : []),
    ...(state.money < 5000 ? BROKE : []),
    ...(stats.reputation >= 70 ? POPULAR : []),
    ...(stats.math >= 75 ? MATH_GOOD : []),
  ];
  const time = night ? NIGHT : MORNING;
  return [...situational, ...time, ...EVERYDAY];
}

// Situational lines come first, then time-of-day, then everyday lines. No randomness, so
// tapping never touches the save or its seed.
export const lineAt = (lines, count) => lines[count % lines.length] ?? '';
