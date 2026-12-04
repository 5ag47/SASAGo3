import { useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, FastForward } from 'lucide-react';
import { availableChapters, chapterProgress, chapterText } from '../../domain/story.js';
import { characterImage, roomImage } from '../../assets.js';
import { isVacation } from '../../domain/senior-year.js';
import './story.css';
import WinterWindow from './WinterWindow.jsx';

const actions = {
  tutorial: '시작하기',
  tasks: '할 일 보기',
  admissions: '알림 보기',
  shop: '매점 가기',
  continue: '계속',
};

// Visual-novel scene: full screen, portrait, name plate, previous/next lines.
export default function StoryPanel({
  state,
  chapter,
  busy,
  night = false,
  onProgress,
  onNavigate,
  onClose,
}) {
  const saved = chapterProgress(state, chapter.id);
  const furthest = saved.read ? chapter.pages.length - 1 : saved.page;
  const [view, setView] = useState(saved.read ? 0 : saved.page);
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  const index = Math.min(view, chapter.pages.length - 1);
  const page = chapter.pages[index];
  const last = index === chapter.pages.length - 1;
  const speaker = page.speaker === '나' ? state.name : page.speaker;
  const self = page.speaker === '나';
  const narration = !page.speaker;

  async function finish(target) {
    if (!saved.read && !(await onProgress('skip'))) return;
    if (target && target !== 'continue') onNavigate(target === 'admissions' ? 'notices' : target);
    else onClose();
  }
  async function next() {
    if (last) return finish(chapter.action);
    if (index < furthest || saved.read) return setView(index + 1);
    if (await onProgress('next')) setView(index + 1);
  }
  const vacation =
    isVacation(Math.min(chapter.week ?? state.week, 40)) || /방학/.test(chapter.location);
  return (
    <dialog
      ref={ref}
      className={`vn-stage ${night ? 'is-night' : ''}`}
      aria-label={chapter.title}
      onCancel={(event) => event.preventDefault()}
      style={{ '--vn-bg': `url("${roomImage(vacation, night)}")` }}
    >
      {(chapter.week ?? state.week) === 0 && <WinterWindow fixed={false} />}
      <header className="vn-chapter">
        <BookOpen size={16} />
        <span>{chapter.location}</span>
        <b>{chapter.title}</b>
      </header>
      <img
        className={`vn-portrait ${self ? 'speaking' : 'listening'} ${narration ? 'hidden' : ''}`}
        src={characterImage(state.character)}
        alt=""
        draggable={false}
      />
      <section
        className={`vn-box ${narration ? 'narration' : ''}`}
        onClick={busy ? undefined : next}
      >
        {speaker && <span className="vn-name">{speaker}</span>}
        <p key={index} aria-live="polite">
          {chapterText(state, page)}
        </p>
        <span className="vn-progress">
          {index + 1} / {chapter.pages.length}
        </span>
      </section>
      <nav className="vn-controls" aria-label="대사 이동">
        <button disabled={busy || index === 0} onClick={() => setView(index - 1)}>
          <ChevronLeft size={18} /> 이전
        </button>
        <button className="vn-next" disabled={busy} onClick={next}>
          {last ? (actions[chapter.action] ?? '닫기') : '다음'} <ChevronRight size={18} />
        </button>
        {!last && (
          <button className="vn-skip" disabled={busy} onClick={() => finish()}>
            <FastForward size={16} /> 건너뛰기
          </button>
        )}
      </nav>
    </dialog>
  );
}
export function StoryLibrary({ state, onOpen }) {
  if (!onOpen) return null;
  return (
    <details className="story-library">
      <summary>지난 이야기</summary>
      <div>
        {availableChapters(state).map((chapter) => (
          <button key={chapter.id} onClick={() => onOpen(chapter.id)}>
            <BookOpen size={16} />
            <b>{chapter.title}</b>
            <small>{chapterProgress(state, chapter.id).read ? '다시 보기' : '이어 보기'}</small>
          </button>
        ))}
      </div>
    </details>
  );
}
