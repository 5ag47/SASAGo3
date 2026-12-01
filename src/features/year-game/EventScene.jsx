import { useEffect, useRef } from 'react';
import { characterImage, roomImage } from '../../assets.js';
import EventDialog from './EventDialog.jsx';
import WinterWindow from './WinterWindow.jsx';
export default function EventScene({
  state,
  busy,
  night,
  vacation = false,
  eventId,
  onChoose,
  onDone,
}) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`event-stage ${night && !vacation ? 'is-night' : ''}`}
      aria-label="새로운 이야기"
      onCancel={(event) => event.preventDefault()}
      style={{ '--event-bg': `url("${roomImage(vacation, night)}")` }}
    >
      {state.week === 0 && <WinterWindow fixed={false} />}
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
      </section>
    </dialog>
  );
}
