import { useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
import { availableChapters, chapterProgress, chapterText } from '../../domain/story.js';
import { characterImage, roomBackground } from '../../assets.js';
import './story.css';

const actions = { tutorial: '자습 안내', tasks: '할 일 보기', admissions: '알림 확인' };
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
  const [reviewPage, setReviewPage] = useState(saved.read ? 0 : null);
  const index = reviewPage ?? saved.page;
  const page = chapter.pages[index],
    last = index === chapter.pages.length - 1;
  async function finish(target) {
    if (!saved.read && !(await onProgress('skip'))) return;
    if (target) onNavigate(target === 'admissions' ? 'notices' : target);
    else onClose();
  }
  async function next() {
    if (saved.read || index < saved.page) {
      const target = index + 1;
      setReviewPage(!saved.read && target === saved.page ? null : target);
    } else if (await onProgress('next')) {
      setReviewPage(null);
    }
  }
  return (
    <section className="story-scene">
      <div
        className="story-illustration"
        aria-hidden="true"
        style={{ '--story-bg': `url("${roomBackground(chapter.week, night)}")` }}
      >
        <img src={characterImage(state.character)} alt="" />
      </div>
      <div className="story-reading">
        <div className="story-location">
          <BookOpen size={16} />
          <span>{chapter.location}</span>
          <small aria-label={`${chapter.pages.length}장 중 ${index + 1}장`}>
            {index + 1} / {chapter.pages.length}
          </small>
        </div>
        <h3>{chapter.title}</h3>
        <div className="story-dialogue" aria-live="polite" aria-atomic="true">
          {page.speaker && <b>{page.speaker}</b>}
          <p>{chapterText(state, page)}</p>
        </div>
        <div className="story-actions">
          <button
            className="subtle"
            disabled={busy || index === 0}
            onClick={() => setReviewPage(index - 1)}
          >
            <ArrowLeft size={17} /> 이전 대사
          </button>
          <button className="subtle story-skip" disabled={busy} onClick={() => finish()}>
            {last ? '게임으로' : '넘기기'}
          </button>
          <button
            className="primary"
            disabled={busy}
            onClick={last ? () => finish(chapter.action) : next}
          >
            {last ? actions[chapter.action] : '다음'} <ArrowRight size={17} />
          </button>
        </div>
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
