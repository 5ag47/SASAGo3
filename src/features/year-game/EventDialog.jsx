import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { events, quizzes } from '../../domain/catalog.js';
import { choiceOptions } from '../../domain/choices.js';
import { ChoiceButton, Empty } from './ui.jsx';
import InterviewPanel from './InterviewPanel.jsx';
import CardGamePanel from './CardGamePanel.jsx';
import { publicText } from './public-text.js';
export default function EventDialog({ state, busy, onChoose, onDone, eventId }) {
  const [selection, setSelection] = useState(null);
  const id = eventId ?? state.pending[0];
  const savedGame =
    id === 'interview_day'
      ? state.minigames.interview
      : id === 'dorm_cards'
        ? state.minigames.cards
        : null;
  const event = state.pending.includes(id) || savedGame ? events[id] : null;
  if (!event) return <Empty>지금은 결정할 새 소식이 없어요.</Empty>;
  if (event.kind === 'interview')
    return (
      <InterviewPanel
        state={state}
        game={savedGame}
        busy={busy}
        onAnswer={(answer) => onChoose({ event: id, option: `answer:${answer}` })}
        onDone={onDone}
      />
    );
  if (id === 'dorm_cards' && savedGame)
    return (
      <CardGamePanel
        game={savedGame}
        busy={busy}
        onChoose={(option) => onChoose({ event: id, option })}
        onDone={onDone}
      />
    );
  const options = choiceOptions(state, id);
  // With only one possible answer there is nothing to change before confirming, so a
  // single button does it in one click.
  if (options.length === 1 && !options[0].locked)
    return (
      <>
        <h3 className="event-title">{event.name}</h3>
        <p className="dialog-lead">
          {publicText(event.kind === 'quiz' ? quizzes[event.quiz].question : event.description)}
        </p>
        <button
          className="primary full"
          disabled={busy || state.money < (options[0].cost ?? 0)}
          onClick={() => onChoose({ event: id, option: options[0].id })}
        >
          {options[0].label}
        </button>
      </>
    );
  return (
    <>
      <span className="event-kicker">
        <Sparkles size={14} /> 새로운 이야기 · {state.pending.length}개의 소식
      </span>
      <h3 className="event-title">{event.name}</h3>
      <p className="dialog-lead">
        {publicText(event.kind === 'quiz' ? quizzes[event.quiz].question : event.description)}
      </p>
      <div className="choices">
        {options.map((option) => (
          <ChoiceButton
            key={option.id}
            title={option.label}
            description={publicText(option.locked ? option.requirement : option.detail)}
            selected={selection === option.id}
            onClick={() => setSelection(option.id)}
            disabled={busy || option.locked || state.money < (option.cost ?? 0)}
          />
        ))}
      </div>
      <p className="choice-help">확정 전에는 다른 선택지로 바꿀 수 있어요.</p>
      <button
        className="primary full"
        disabled={
          busy ||
          !selection ||
          !options.some((o) => o.id === selection && !o.locked && state.money >= (o.cost ?? 0))
        }
        onClick={() => onChoose({ event: id, option: selection })}
      >
        선택 확정
      </button>
    </>
  );
}
