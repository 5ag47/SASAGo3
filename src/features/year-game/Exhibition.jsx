import { useEffect, useRef, useState } from 'react';
import { EXHIBITION_INTERVIEW_EVENT } from '../../domain/exhibition-rules.js';
import { finalOutcome } from '../../domain/campaign-outcomes.js';
import { ENDINGS } from '../../domain/engine.js';
import { characterImage } from '../../assets.js';
import './exhibition.css';

// 전시 모드 (?exhibition=1) only: the booth flow around the normal game screens.
// Every result here comes from the engine; these components only show it and send commands.

const STEPS = ['프롤로그', '3월', '면접', '발표', '엔딩'];
export function exhibitionStep(state) {
  if (state.ending) return 4;
  if (state.week > 40) return 3;
  if (state.week >= 35) return 2;
  return state.week >= 1 ? 1 : 0;
}
export function ExhibitionSteps({ state }) {
  const current = exhibitionStep(state);
  return (
    <ol className="ex-steps" aria-label="체험 진행">
      {STEPS.map((label, i) => (
        <li key={label} className={i < current ? 'done' : i === current ? 'now' : ''}>
          <i aria-hidden="true">{i < current ? '✓' : i + 1}</i>
          <span>{label}</span>
        </li>
      ))}
    </ol>
  );
}

// The March week as three big cards; each fills the timetable with an engine preset.
const CARDS = [
  { preset: 'math', icon: '📚', title: '열공', text: '수학세미나 위주로 빡빡하게' },
  { preset: 'balanced', icon: '⚖️', title: '균형', text: '공부하고, 과제하고, 쉬기도' },
  { preset: 'play', icon: '🎮', title: '놀기', text: '게임하고 나가 놀기' },
];
export function WeekCards({ busy, onPick, onCustom }) {
  return (
    <div className="ex-cards-overlay" role="dialog" aria-modal="true" aria-label="이번 주 고르기">
      <section className="ex-cards">
        <h2>3월 첫 주, 어떻게 보낼까?</h2>
        <p>
          이번 주에 <b>수학 실력이 오르는 속도</b>로 11월 서울대 면접 결과가 정해져요.
        </p>
        <div className="ex-card-row">
          {CARDS.map((card) => (
            <button
              key={card.preset}
              className={`ex-card ${card.preset}`}
              disabled={busy}
              onClick={() => onPick(card.preset)}
            >
              <span aria-hidden="true">{card.icon}</span>
              <b>{card.title}</b>
              <small>{card.text}</small>
            </button>
          ))}
        </div>
        <button className="ex-custom" disabled={busy} onClick={onCustom}>
          시간표를 직접 짤래요
        </button>
      </section>
    </div>
  );
}

// 합격 발표: an envelope the visitor opens, then the stamp (or a funny 불합격) and why.
export function ResultReveal({ state, busy, onEnding }) {
  const [opened, setOpened] = useState(false);
  const outcome = finalOutcome(state);
  const passed = Boolean(outcome.best);
  const snu = state.admissions.find((a) => a.profile === 'top_interview');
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
          <b>서울대학교 입학처</b>
          <small>{state.name} 님 · 최종 합격자 발표</small>
          <em>눌러서 열어 보기</em>
        </button>
      ) : (
        <section className="ex-letter">
          <small>서울대학교 {snu?.department ?? ''}</small>
          <h2>{passed ? '최종 합격을 축하합니다!' : '아쉽지만, 이번에는…'}</h2>
          <div className={`ex-stamp ${passed ? 'pass' : 'fail'}`}>{passed ? '합격' : '불합격'}</div>
          {!passed && <p className="ex-joke">교수님: "자네, 내년에 다시 보세."</p>}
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
            {score !== undefined && (
              <>
                <dt>면접</dt>
                <dd>{score}점</dd>
              </>
            )}
            {!passed && snu?.reason && (
              <>
                <dt>이유</dt>
                <dd>{snu.reason}</dd>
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
