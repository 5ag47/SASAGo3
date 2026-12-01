import { useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
import { availableChapters, chapterProgress, chapterText } from '../../domain/story.js';
import './story.css';

const actions = {
  tutorial: '자습 신청 열기',
  tasks: '할 일 보기',
  admissions: '알림 확인',
  shop: '매점 가기',
  continue: '계속',
};
const PLAYER_LINES = ['', '나'];
export const playerSpeaks = (page) => PLAYER_LINES.includes(page?.speaker ?? '');

// Pages the player already passed can be revisited locally with "이전"; only moving past
// the furthest saved page sends a command, so going back never rewrites progress.
export function useStoryPage(state, chapter) {
  const saved = chapterProgress(state, chapter.id);
  const furthest = saved.read ? chapter.pages.length - 1 : saved.page;
  const [view, setView] = useState(saved.read ? 0 : saved.page);
  const index = Math.min(view, furthest);
  return { saved, index, furthest, setView, page: chapter.pages[index] };
}

export default function StoryPanel({
  state,
  chapter,
  story,
  busy,
  onProgress,
  onNavigate,
  onClose,
}) {
  const { saved, index, furthest, setView, page } = story;
  const last = index === chapter.pages.length - 1;
  async function finish(target) {
    if (!saved.read && !(await onProgress('skip'))) return;
    if (target && target !== 'continue') onNavigate(target === 'admissions' ? 'notices' : target);
    else onClose();
  }
  async function next() {
    if (last) return;
    if (index < furthest) setView(index + 1);
    else if (await onProgress('next')) setView(index + 1);
  }
  return (
    <section className="story-scene">
      <div className="story-location">
        <BookOpen size={16} />
        <span>{chapter.location}</span>
        <small>
          {index + 1} / {chapter.pages.length}
        </small>
      </div>
      <button
        type="button"
        className="story-dialogue"
        aria-live="polite"
        aria-atomic="true"
        disabled={busy || last}
        onClick={next}
      >
        <b className="speaker-name">{page.speaker || chapter.title}</b>
        <p>{chapterText(state, page)}</p>
        {!last && (
          <span className="story-more" aria-hidden="true">
            ▼
          </span>
        )}
      </button>
      <div className="story-actions">
        <button
          className="subtle"
          disabled={busy || index === 0}
          onClick={() => setView(index - 1)}
        >
          <ArrowLeft size={16} /> 이전
        </button>
        {last ? (
          <>
            {chapter.action !== 'continue' && (
              <button className="subtle" disabled={busy} onClick={() => finish()}>
                닫기
              </button>
            )}
            <button className="primary" disabled={busy} onClick={() => finish(chapter.action)}>
              {actions[chapter.action]} <ArrowRight size={16} />
            </button>
          </>
        ) : (
          <>
            <button className="subtle" disabled={busy} onClick={() => finish()}>
              넘기기
            </button>
            <button className="primary" disabled={busy} onClick={next}>
              다음 <ArrowRight size={16} />
            </button>
          </>
        )}
      </div>
    </section>
  );
}
export function StoryLibrary({ state, onOpen }) {
  if (!onOpen) return null;
  return (
    <details className="story-library">
      <summary>학교 이야기</summary>
      <div>
        {availableChapters(state).map((chapter) => (
          <button key={chapter.id} onClick={() => onOpen(chapter.id)}>
            <BookOpen size={16} />
            <b>{chapter.title}</b>
            <small>{chapterProgress(state, chapter.id).read ? '다시 읽기' : '이어서 읽기'}</small>
          </button>
        ))}
      </div>
    </details>
  );
}
