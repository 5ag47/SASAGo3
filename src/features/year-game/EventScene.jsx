import { useEffect, useRef, useState } from 'react';
import { characterImage, roomImage } from '../../assets.js';
import { events } from '../../domain/catalog.js';
import { publicText } from './public-text.js';
import EventDialog from './EventDialog.jsx';
import WinterWindow from './WinterWindow.jsx';

// Full-screen visual-novel stage: room background, the player's character and a dialogue
// box at the bottom. Events and choice aftermaths share it.
function NarrativeStage({ state, night, vacation, label, children }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`event-stage ${night && !vacation ? 'is-night' : ''}`}
      aria-label={label}
      onCancel={(event) => event.preventDefault()}
      style={{ '--event-bg': `url("${roomImage(vacation, night)}")` }}
    >
      {state.week === 0 && <WinterWindow fixed={false} />}
      <div className="event-scene-art">
        <img src={characterImage(state.character)} alt="" />
      </div>
      <section className="event-dialogue">{children}</section>
    </dialog>
  );
}

export default function EventScene({
  state,
  busy,
  night,
  vacation = false,
  eventId,
  onChoose,
  onDone,
}) {
  return (
    <NarrativeStage state={state} night={night} vacation={vacation} label="새로운 이야기">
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
        <span className="sr-only">{event.kind === 'quiz' ? '답하기' : '선택지 보기'}</span>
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
export function AftermathScene({
  state,
  night,
  vacation = false,
  label = '선택의 결과',
  lines,
  onDone,
}) {
  const [index, setIndex] = useState(0);
  const line = lines[index];
  const last = index === lines.length - 1;
  return (
    <NarrativeStage state={state} night={night} vacation={vacation} label={label}>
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
