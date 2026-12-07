import { createGame } from '../../domain/engine.js';
import { StatList } from './ui.jsx';
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Dices, LockKeyhole, PencilLine } from 'lucide-react';
import { PRIOR_GPA_MAX, rollPriorGpa, validPriorGpa } from '../../domain/prior-gpa.js';
import { dayRoom } from '../../assets.js';
import CharacterPicker from './CharacterPicker.jsx';
import { MAJORS, REQUIRED, courses, roles, ELECTIVES } from '../../domain/catalog.js';
import './enrollment.css';

export default function Setup({
  onCreate,
  busy,
  onLogin,
  loginRequired,
  mode,
  developer,
  developerAvailable,
  exhibition = false,
  seed = 20261013,
}) {
  const [step, setStep] = useState(0);
  // Earlier terms are dealt at random, like a draw. The player may roll again or type it.
  const [priorGpa, setPriorGpa] = useState(() => rollPriorGpa());
  const [rolls, setRolls] = useState(0);
  const [typing, setTyping] = useState(null);
  const [shownGpa, setShownGpa] = useState(0);
  useEffect(() => {
    if (step !== 1 || typing !== null) return;
    let frame = 0;
    const timer = setInterval(() => {
      frame++;
      setShownGpa(frame >= 14 ? priorGpa : Math.round((3.6 + Math.random() * 0.7) * 100) / 100);
      if (frame >= 14) clearInterval(timer);
    }, 55);
    return () => clearInterval(timer);
  }, [step, rolls]);
  const reroll = () => {
    setTyping(null);
    setPriorGpa(rollPriorGpa());
    setRolls((n) => n + 1);
  };
  const typeGpa = (text) => {
    setTyping(text);
    const value = Number(text);
    if (text.trim() !== '' && validPriorGpa(value)) setPriorGpa(Math.round(value * 100) / 100);
  };
  const gpaValid = typing === null || (typing.trim() !== '' && validPriorGpa(Number(typing)));
  const [profile, setProfile] = useState({
    name: '',
    character: 'boy',
    role: 'steady',
    major: 'math',
    electives: [],
  });
  const preview = createGame({ ...profile, name: profile.name.trim() || '사사' }, seed);
  const change = (key, value) => setProfile((previous) => ({ ...previous, [key]: value }));
  return (
    <main className="setup-page integrated-setup" style={{ '--setup-bg': `url("${dayRoom}")` }}>
      <section className="setup-card">
        <h1 className="logo">
          SASA<span>Go3</span>
        </h1>
        {loginRequired ? (
          <>
            <h2>게임 시작</h2>
            <div className="login-illustration">
              <LockKeyhole size={52} strokeWidth={1} />
            </div>
            <button className="primary full" onClick={onLogin} disabled={busy}>
              Google로 로그인 <ArrowRight size={17} />
            </button>
          </>
        ) : (
          <>
            <div className="step-indicator">
              {['나의 모습', '나의 특성', '수강신청'].map((label, index) => (
                <span
                  key={label}
                  className={step === index ? 'active' : step > index ? 'done' : ''}
                >
                  {label}
                </span>
              ))}
            </div>
            <h2>{['새 게임', '나의 특성', '수강신청'][step]}</h2>
            {step === 0 && (
              <>
                <CharacterPicker
                  value={profile.character}
                  disabled={busy}
                  onChange={(id) => change('character', id)}
                />
                <label htmlFor="nickname" className="input-label">
                  닉네임<small>최대 12자</small>
                </label>
                <input
                  id="nickname"
                  value={profile.name}
                  disabled={busy}
                  onChange={(e) => change('name', e.target.value)}
                  maxLength={12}
                  autoComplete="off"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && profile.name.trim()) setStep(1);
                  }}
                />
              </>
            )}
            {step === 1 && (
              <>
                <div className="role-grid">
                  {Object.entries(roles).map(([id, role]) => (
                    <button
                      key={id}
                      disabled={busy}
                      className={profile.role === id ? 'selected' : ''}
                      aria-pressed={profile.role === id}
                      onClick={() => change('role', id)}
                    >
                      <span>{role.name}</span>
                      <small>{role.tag}</small>
                    </button>
                  ))}
                </div>
                <StatList
                  stats={preview.stats}
                  keys={['hp', 'reputation', 'stress', 'math', 'science']}
                />
                <div className="prior-gpa-roll" aria-live="polite">
                  <span>1·2학년 학점</span>
                  {typing === null ? (
                    <b className={shownGpa === priorGpa ? 'settled' : ''}>{shownGpa.toFixed(2)}</b>
                  ) : (
                    <input
                      className={gpaValid ? '' : 'invalid'}
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max={PRIOR_GPA_MAX}
                      step="0.01"
                      value={typing}
                      autoFocus
                      aria-label="1·2학년 학점 직접 입력"
                      onChange={(e) => typeGpa(e.target.value)}
                    />
                  )}
                  <small>/ 4.30</small>
                  <div className="prior-gpa-tools">
                    <button type="button" disabled={busy} onClick={reroll}>
                      <Dices size={18} />
                      다시 뽑기
                    </button>
                    <button
                      type="button"
                      disabled={busy || typing !== null}
                      onClick={() => setTyping(priorGpa.toFixed(2))}
                    >
                      <PencilLine size={18} />
                      직접 입력
                    </button>
                  </div>
                  {!gpaValid && <em>0.00~4.30 사이로 입력해 주세요.</em>}
                </div>
              </>
            )}
            {step === 2 && (
              <>
                <fieldset className="enrollment-majors" disabled={busy}>
                  <legend>전공 선택</legend>
                  <div className="major-grid">
                    {Object.entries(MAJORS)
                      .filter(([id]) => id !== 'physics')
                      .map(([id, major]) => (
                        <button
                          key={id}
                          type="button"
                          className={profile.major === id ? 'selected' : ''}
                          aria-pressed={profile.major === id}
                          onClick={() => change('major', id)}
                        >
                          <span>{id === 'math' ? '수학·물리' : major.name}</span>
                          {profile.major === id && <Check size={18} />}
                        </button>
                      ))}
                  </div>
                </fieldset>
                <div className="course-groups" aria-label="수강 과목">
                  <div>
                    <b>전공</b>
                    <ul>
                      {MAJORS[profile.major].courses.map((id) => (
                        <li key={id}>{courses[id].name}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <b>필수</b>
                    <ul>
                      {REQUIRED.map((id) => (
                        <li key={id} className="required">
                          {courses[id].name}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <fieldset className="elective-cards" disabled={busy}>
                  <legend>선택 교양</legend>
                  <button
                    type="button"
                    className={!profile.electives.length ? 'selected' : ''}
                    aria-pressed={!profile.electives.length}
                    onClick={() => change('electives', [])}
                  >
                    <b>신청 안 함</b>
                    {!profile.electives.length && <Check size={20} />}
                  </button>
                  {ELECTIVES.map((id) => (
                    <button
                      type="button"
                      key={id}
                      className={profile.electives.includes(id) ? 'selected' : ''}
                      aria-pressed={profile.electives.includes(id)}
                      onClick={() =>
                        change(
                          'electives',
                          profile.electives.includes(id)
                            ? profile.electives.filter((c) => c !== id)
                            : [...profile.electives, id],
                        )
                      }
                    >
                      <b>{courses[id].name}</b>
                      <span>{courses[id].credits}학점</span>
                      {profile.electives.includes(id) && <Check size={20} />}
                    </button>
                  ))}
                </fieldset>
              </>
            )}
            <div className="setup-submit">
              {step > 0 && (
                <button className="subtle" disabled={busy} onClick={() => setStep(step - 1)}>
                  <ArrowLeft size={16} /> 이전
                </button>
              )}
              {step < 2 ? (
                <button
                  className="primary"
                  disabled={busy || !profile.name.trim() || !gpaValid}
                  onClick={() => setStep(step + 1)}
                >
                  다음으로 <ArrowRight size={17} />
                </button>
              ) : (
                <button
                  className="primary"
                  disabled={busy || !gpaValid}
                  onClick={() =>
                    onCreate({ ...profile, priorGpa, ...(exhibition ? { exhibition: true } : {}) })
                  }
                >
                  수강신청 완료 <ArrowRight size={17} />
                </button>
              )}
            </div>
          </>
        )}
        {developer && <p className="test-mode-label">테스트 모드</p>}
        {exhibition && <p className="test-mode-label exhibition-mode-label">전시 모드</p>}
        {developerAvailable && !exhibition && (
          <a className="developer-entry" href={developer ? '/' : '?developer=1'}>
            {developer ? '일반 모드로 돌아가기' : '개발자 테스트 모드'}
          </a>
        )}
      </section>
    </main>
  );
}
