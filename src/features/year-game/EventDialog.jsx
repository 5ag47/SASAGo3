import { useState } from 'react';
import { events, quizzes } from '../../domain/catalog.js';
import { choiceOptions } from '../../domain/choices.js';
import { ChoiceButton, Empty } from './ui.jsx';
import InterviewPanel from './InterviewPanel.jsx';
import CardGamePanel from './CardGamePanel.jsx';
import AimInterview from './AimInterview.jsx';
import { publicText } from './public-text.js';

// Generic filler some option details carry; it says nothing, so it is not shown.
const FILLER = '선택 결과는 이야기와 다음 일정에 반영됩니다.';

// hideLead: the narrative stage already told the story line before the choices.
export default function EventDialog({ state, busy, onChoose, onDone, eventId, hideLead }) {
  const [selection, setSelection] = useState(null);
  const [typed, setTyped] = useState('');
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
  if (event.minigame === 'aim')
    return (
      <AimInterview
        state={state}
        event={event}
        busy={busy}
        onFinish={(option) => onChoose({ event: id, option })}
      />
    );
  const quiz = event.kind === 'quiz';
  // A quiz is a line of conversation (the scene already asked it), answered by typing.
  if (quiz) {
    const submit = (e) => {
      e.preventDefault();
      if (typed.trim()) onChoose({ event: id, option: typed.trim() });
    };
    return (
      <form className="quiz-answer" onSubmit={submit}>
        {!hideLead && <h3 className="event-title">{event.name}</h3>}
        <p className="dialog-lead">{publicText(quizzes[event.quiz].question)}</p>
        <input
          type="text"
          value={typed}
          maxLength={30}
          autoFocus
          placeholder="정답을 입력해 봐"
          aria-label="정답 입력"
          onChange={(e) => setTyped(e.target.value)}
        />
        <button className="primary full" disabled={busy || !typed.trim()}>
          정답 말하기
        </button>
      </form>
    );
  }
  const options = choiceOptions(state, id);
  const lead = !hideLead ? <p className="dialog-lead">{publicText(event.description)}</p> : null;
  // With only one possible answer there is nothing to change before confirming, so a
  // single button does it in one click.
  if (options.length === 1 && !options[0].locked)
    return (
      <>
        <h3 className="event-title">{event.name}</h3>
        {lead}
        <button
          className="primary full"
          disabled={busy || state.money < (options[0].cost ?? 0)}
          onClick={() => onChoose({ event: id, option: options[0].id })}
        >
          {options[0].label}
        </button>
      </>
    );
  const detail = (option) => {
    const text = option.locked ? option.requirement : option.detail;
    return text === FILLER ? '' : publicText(text);
  };
  return (
    <>
      <h3 className="event-title">{event.name}</h3>
      {lead}
      <div className="choices">
        {options.map((option) => (
          <ChoiceButton
            key={option.id}
            title={option.label}
            description={detail(option)}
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
