import { useEffect, useRef, useState } from 'react';
import { EXHIBITION_INTERVIEW_EVENT } from '../../domain/exhibition-rules.js';
import { finalOutcome } from '../../domain/campaign-outcomes.js';
import { ENDINGS } from '../../domain/engine.js';
import { characterImage } from '../../assets.js';
import './exhibition.css';

// 전시 모드 (?exhibition=1) only: the booth flow around the normal game screens.
// Every result here comes from the engine; these components only show it and send commands.

const CONDITION = {
  good: '좋음 · 끝까지 버틸 수 있는 계획',
  strain: '조금 지침 · 성장 속도 절반',
  tired: '피로 누적 · 이대로면 곧 쓰러짐 (성장 멈춤)',
  burnout: '번아웃 · 이대로면 더 오르지 않음 (성장 멈춤)',
  collapsed: '공부만 하다 쓰러짐 · 보건실행 (성장 멈춤)',
};
// 합격 발표: an envelope the visitor opens, then the stamp (or a funny 불합격) and why.
export function ResultReveal({ state, busy, onEnding }) {
  const [opened, setOpened] = useState(false);
  const outcome = finalOutcome(state);
  const passed = Boolean(outcome.best);
  // Every school the visitor applied to at the 9월 원서 step, SNU first.
  const results = ['top_interview', 'kaist_postech', 'yonsei']
    .map((id) => state.admissions.find((a) => a.profile === id))
    .filter((a) => a?.applied);
  const trend = state.flags.exhibitionTrend;
  const score = state.flags[`${EXHIBITION_INTERVIEW_EVENT}_score`];
  return (
    <div className={`ex-reveal ${opened ? (passed ? 'pass' : 'fail') : ''}`} role="dialog">
      {opened && passed && (
        <div className="ex-petals" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <i key={i} style={{ '--x': `${(i * 37) % 100}%`, '--d': `${(i % 6) * 0.35}s` }}>
              ✿
            </i>
          ))}
        </div>
      )}
      {!opened ? (
        <button className="ex-envelope" onClick={() => setOpened(true)}>
          <span className="flap" aria-hidden="true" />
          <b>입시 결과 발표</b>
          <small>
            {state.name} 님 · 지원한 {results.length}개 학교
          </small>
          <em>눌러서 열어 보기</em>
        </button>
      ) : (
        <section className="ex-letter">
          <small>
            {passed ? `${outcome.school} ${outcome.department ?? ''}` : '2027학년도 수시'}
          </small>
          <h2>{passed ? '최종 합격을 축하합니다!' : '아쉽지만, 이번에는…'}</h2>
          <div className={`ex-stamp ${passed ? 'pass' : 'fail'}`}>{passed ? '합격' : '불합격'}</div>
          {!passed && <p className="ex-joke">교수님: "자네, 내년에 다시 보세."</p>}
          <ul className="ex-schools">
            {results.map((a) => (
              <li key={a.profile} className={a.accepted ? 'pass' : 'fail'}>
                <b>
                  {a.school} {a.department}
                </b>
                <span>{a.accepted ? '합격' : '불합격'}</span>
                {!a.accepted && <small>{a.reason}</small>}
              </li>
            ))}
          </ul>
          <dl className="ex-why">
            {trend && (
              <>
                <dt>3월 수학 추이</dt>
                <dd>
                  주당 {trend.perWeek > 0 ? '+' : ''}
                  {trend.perWeek} → 11월 예상 {trend.projected}
                </dd>
              </>
            )}
            {trend?.condition && (
              <>
                <dt>컨디션</dt>
                <dd className={`ex-condition ${trend.condition}`}>{CONDITION[trend.condition]}</dd>
              </>
            )}
            {score !== undefined && (
              <>
                <dt>면접</dt>
                <dd>{score}점</dd>
              </>
            )}
          </dl>
          <button
            className="primary full"
            disabled={busy}
            onClick={() => onEnding(passed ? 'university' : 'retry')}
          >
            엔딩 보기
          </button>
        </section>
      )}
    </div>
  );
}

// A card to take a photo of at the booth.
export function SouvenirCard({ state, place, onHandOff, onReport }) {
  const ending = ENDINGS[state.ending.id];
  const trend = state.flags.exhibitionTrend;
  return (
    <div className="ex-souvenir-overlay" role="dialog" aria-label="기념 카드">
      <section className={`ex-souvenir ${state.ending.id}`}>
        <header>
          <div>
            SASA<span>Go3</span>
          </div>
          <small>사사 고3 키우기 · 체험 기념</small>
        </header>
        <img src={characterImage(state.character)} alt="" />
        <h2>{state.name}</h2>
        <p className="ex-souvenir-ending">
          {ending.title}
          <b>{place}</b>
        </p>
        {trend && (
          <p className="ex-souvenir-trend">
            3월 수학 {trend.start} → {trend.now} · 11월 예상 {trend.projected}
          </p>
        )}
        <footer>
          <button className="primary" onClick={onHandOff}>
            다음 사람에게 넘기기
          </button>
          <button onClick={onReport}>한 해 결산 보기</button>
        </footer>
      </section>
    </div>
  );
}

// Nobody at the booth for a while: warn, then start over for the next visitor.
const IDLE_MS = 90000;
const WARN_SECONDS = 10;
export function IdleReset({ active, onReset }) {
  const [left, setLeft] = useState(null);
  const timer = useRef(null);
  useEffect(() => {
    if (!active) return;
    const arm = () => {
      clearTimeout(timer.current);
      setLeft(null);
      timer.current = setTimeout(() => setLeft(WARN_SECONDS), IDLE_MS);
    };
    arm();
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
    for (const name of events) window.addEventListener(name, arm, { passive: true });
    return () => {
      clearTimeout(timer.current);
      for (const name of events) window.removeEventListener(name, arm);
    };
  }, [active]);
  useEffect(() => {
    if (left === null) return;
    if (left <= 0) {
      setLeft(null);
      onReset();
      return;
    }
    const tick = setTimeout(() => setLeft((value) => value - 1), 1000);
    return () => clearTimeout(tick);
  }, [left]);
  if (!active || left === null) return null;
  return (
    <div className="ex-idle" role="alertdialog" aria-label="처음으로 돌아가기">
      <section>
        <b>아직 플레이 중인가요?</b>
        <span>{left}초 뒤 처음 화면으로 돌아가요.</span>
        <button className="primary">계속하기</button>
      </section>
    </div>
  );
}
