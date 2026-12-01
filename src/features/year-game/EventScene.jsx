import { useEffect, useRef } from 'react';
import { characterImage, roomBackground } from '../../assets.js';
import EventDialog from './EventDialog.jsx';
export default function EventScene({ state, busy, night, eventId, onChoose, onDone, feedback }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="event-stage"
      aria-label="새로운 이야기"
      onCancel={(event) => event.preventDefault()}
      style={{ '--event-bg': `url("${roomBackground(state.week, night)}")` }}
    >
      <div className="event-scene-art">
        <img src={characterImage(state.character)} alt="" />
      </div>
      <section className="event-dialogue">
        <span className="speaker-name">{state.name}</span>
        <EventDialog
          key={eventId}
          state={state}
          busy={busy}
          eventId={eventId}
          onChoose={onChoose}
          onDone={onDone}
        />
        {feedback && (
          <p className="event-feedback" role="status">
            {feedback}
          </p>
        )}
      </section>
    </dialog>
  );
}
