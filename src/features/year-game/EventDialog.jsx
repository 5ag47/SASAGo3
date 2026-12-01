import { useState } from 'react';
import { events, quizzes } from '../../domain/catalog.js';
import { choiceOptions } from '../../domain/choices.js';
import { interviewGame } from '../../domain/minigames.js';
import { ChoiceButton, Empty } from './ui.jsx';
import InterviewPanel from './InterviewPanel.jsx';
import CardGamePanel from './CardGamePanel.jsx';
import { publicText } from './public-text.js';
export default function EventDialog({ state, busy, onChoose, onDone, onPause, eventId }) {
  const [selection, setSelection] = useState(null);
  const id = eventId ?? state.pending[0];
  const savedGame =
    events[id]?.kind === 'interview'
      ? interviewGame(state, id)
      : id === 'dorm_cards'
        ? state.minigames.cards
        : null;
  const event = state.pending.includes(id) || savedGame ? events[id] : null;
  if (!event) return <Empty>지금은 결정할 새 소식이 없어요.</Empty>;
  if (event.kind === 'interview')
    return (
      <InterviewPanel
        title={event.name}
        game={savedGame}
        busy={busy}
        onAction={(option) => onChoose({ event: id, option })}
        onDone={onDone}
        onPause={onPause}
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
  return (
    <>
      <h3 className="event-title">{event.name}</h3>
      <p className="dialog-lead">
        {publicText(event.kind === 'quiz' ? quizzes[event.quiz].question : event.description)}
      </p>
      <div className="choices">
        {options.map((option) => (
          <ChoiceButton
            key={option.id}
            title={option.label}
            description={eventOptionDetail(option, state.money)}
            selected={selection === option.id}
            onClick={() => setSelection(option.id)}
            disabled={busy || option.locked || state.money < (option.cost ?? 0)}
          />
        ))}
      </div>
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

function eventOptionDetail(option, money) {
  if (option.locked) return publicText(option.requirement);
  if (money < (option.cost ?? 0)) return `용돈 부족 · ${option.cost.toLocaleString()}원 필요`;
  const detail = publicText(option.detail);
  if (detail && detail !== '선택 결과는 이야기와 다음 일정에 반영됩니다.') return detail;
  return option.cost ? `${option.cost.toLocaleString()}원` : null;
}
