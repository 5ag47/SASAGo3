import { useEffect, useRef } from 'react';
import { characterImage, roomBackground } from '../../assets.js';
import { events } from '../../domain/catalog.js';
import EventDialog from './EventDialog.jsx';
export default function EventScene({
  state,
  busy,
  night,
  eventId,
  onChoose,
  onDone,
  onPause,
  feedback,
}) {
  const ref = useRef(null);
  const interview = events[eventId]?.kind === 'interview';
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const content = (
    <>
      <EventDialog
        key={eventId}
        state={state}
        busy={busy}
        eventId={eventId}
        onChoose={onChoose}
        onDone={onDone}
        onPause={interview ? onPause : undefined}
      />
      {feedback && (
        <p className="event-feedback" role="status">
          {feedback}
        </p>
      )}
    </>
  );
  return (
    <dialog
      ref={ref}
      className={interview ? 'event-stage interview-stage' : 'event-stage'}
      aria-label={interview ? events[eventId].name : '새로운 이야기'}
      onCancel={(event) => {
        event.preventDefault();
        if (interview && !busy) onPause?.();
      }}
      style={{ '--event-bg': `url("${roomBackground(state.week, night)}")` }}
    >
      {interview ? (
        content
      ) : (
        <>
          <div className="event-scene-art">
            <img src={characterImage(state.character)} alt="" />
          </div>
          <section className="event-dialogue">
            <span className="speaker-name">{state.name}</span>
            {content}
          </section>
        </>
      )}
    </dialog>
  );
}
