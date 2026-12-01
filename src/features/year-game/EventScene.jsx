import { useEffect, useRef, useState } from 'react';
import { characterImage, dayRoom, nightRoom } from '../../assets.js';
import { events } from '../../domain/catalog.js';
import { availableChapters } from '../../domain/story.js';
import { publicText } from './public-text.js';
import EventDialog from './EventDialog.jsx';
import StoryPanel, { playerSpeaks, useStoryPage } from './StoryPanel.jsx';

// Full-screen visual-novel stage: room background, the player's character large in the
// middle and a dialogue box at the bottom. Events and school stories share it.
function NarrativeStage({ state, night, label, dim, children }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="event-stage"
      aria-label={label}
      onCancel={(event) => event.preventDefault()}
      style={{ '--event-bg': `url("${night ? nightRoom : dayRoom}")` }}
    >
      <div className={`event-scene-art ${dim ? 'listening' : ''}`}>
        <img src={characterImage(state.character)} alt="" />
      </div>
      <section className="event-dialogue">{children}</section>
    </dialog>
  );
}

export default function EventScene({ state, busy, night, eventId, onChoose, onDone }) {
  return (
    <NarrativeStage state={state} night={night} label="새로운 이야기">
      <EventFlow
        key={eventId}
        state={state}
        busy={busy}
        eventId={eventId}
        onChoose={onChoose}
        onDone={onDone}
      />
    </NarrativeStage>
  );
}

// An event first plays as a line of story; the choices appear only after the player
// has read what is happening. Mini-games (interview, cards) skip straight to play.
function EventFlow({ state, busy, eventId, onChoose, onDone }) {
  const event = events[eventId];
  const playable = ['interview'].includes(event?.kind) || eventId === 'dorm_cards';
  const [intro, setIntro] = useState(!playable && Boolean(event?.description));
  if (intro)
    return (
      <button type="button" className="event-intro" onClick={() => setIntro(false)}>
        <span className="speaker-name">{event.name}</span>
        <p>{publicText(event.description)}</p>
        <span className="story-more" aria-hidden="true">
          ▼
        </span>
        <span className="sr-only">선택지 보기</span>
      </button>
    );
  return (
    <>
      <span className="speaker-name">{state.name}</span>
      <EventDialog
        state={state}
        busy={busy}
        eventId={eventId}
        onChoose={onChoose}
        onDone={onDone}
        hideLead
      />
    </>
  );
}

// The outcome of a choice, read like the next lines of the scene.
export function AftermathScene({ state, night, lines, onDone }) {
  const [index, setIndex] = useState(0);
  const line = lines[index];
  const last = index === lines.length - 1;
  return (
    <NarrativeStage state={state} night={night} label="선택의 결과">
      <button
        type="button"
        className="event-intro"
        onClick={() => (last ? onDone() : setIndex(index + 1))}
      >
        <span className="speaker-name">{line.title}</span>
        <p>{publicText(line.text)}</p>
        <span className="story-more" aria-hidden="true">
          ▼
        </span>
        <span className="sr-only">{last ? '계속' : '다음'}</span>
      </button>
    </NarrativeStage>
  );
}

export function StoryScene({ state, busy, night, chapterId, onProgress, onNavigate, onClose }) {
  const chapter = availableChapters(state).find((item) => item.id === chapterId);
  if (!chapter) return null;
  return (
    <StoryStage
      key={chapterId}
      {...{ state, busy, night, chapter, onProgress, onNavigate, onClose }}
    />
  );
}

function StoryStage({ state, busy, night, chapter, onProgress, onNavigate, onClose }) {
  const story = useStoryPage(state, chapter);
  return (
    <NarrativeStage
      state={state}
      night={night}
      label={chapter.title}
      dim={!playerSpeaks(story.page)}
    >
      <StoryPanel
        state={state}
        chapter={chapter}
        story={story}
        busy={busy}
        onProgress={onProgress}
        onNavigate={onNavigate}
        onClose={onClose}
      />
    </NarrativeStage>
  );
}
