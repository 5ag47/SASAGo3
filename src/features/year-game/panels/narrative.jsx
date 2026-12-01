import { availableChapters } from '../../../domain/story.js';
import StoryPanel from '../StoryPanel.jsx';
import EventDialog from '../EventDialog.jsx';
import NoticesPanel from '../NoticesPanel.jsx';
import { RecordsPanel, WeekResult } from '../RecordPanels.jsx';
export default function NarrativePanels(context) {
  const { state, modal, tutorial, ui, night } = context;
  const { busy, send } = context.game;
  const { choose, close, open, openEvent, continueWeek, setModal } = ui;
  return (
    <>
      {modal.type === 'events' && (
        <EventDialog
          key={modal.eventId ?? state.pending[0] ?? 'empty'}
          state={state}
          eventId={modal.eventId}
          busy={busy}
          onChoose={choose}
          onDone={close}
        />
      )}
      {modal.type === 'records' && (
        <RecordsPanel
          state={state}
          onRead={tutorial.readResult}
          onStory={(chapterId) => setModal({ type: 'story', chapterId })}
        />
      )}
      {modal.type === 'story' &&
        availableChapters(state).some((chapter) => chapter.id === modal.chapterId) && (
          <StoryPanel
            key={modal.chapterId}
            state={state}
            chapter={availableChapters(state).find((chapter) => chapter.id === modal.chapterId)}
            busy={busy}
            night={night}
            onProgress={(action) => send({ type: 'story', chapter: modal.chapterId, action })}
            onNavigate={open}
            onClose={close}
          />
        )}
      {modal.type === 'notices' && (
        <NoticesPanel
          state={state}
          onStory={(chapterId) => setModal({ type: 'story', chapterId })}
          onReview={openEvent}
          onTask={(taskId) => setModal({ type: 'tasks', taskId })}
          onAdmissions={() => open('admissions')}
        />
      )}
      {modal.type === 'result' && state.history.at(-1) && (
        <WeekResult
          entry={state.history.at(-1)}
          character={state.character}
          onContinue={continueWeek}
          onRead={tutorial.readResult}
        />
      )}
    </>
  );
}
