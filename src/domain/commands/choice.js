import { applyChoice, choiceOptions } from '../choices.js';
import { events } from '../catalog.js';
import { requireRule } from '../errors.js';
import { chooseInterview } from '../interview-flow.js';

export const choiceCommands = {
  choose: {
    fields: ['type', 'event', 'option', 'answers'],
    apply(state, command) {
      requireRule(
        state.pending.includes(command.event),
        'EVENT_INVALID',
        '이미 결정했거나 아직 발생하지 않은 이벤트예요.',
      );
      if (events[command.event]?.kind === 'interview') return chooseInterview(state, command);
      const option = choiceOptions(state, command.event).find((o) => o.id === command.option);
      requireRule(option, 'OPTION_INVALID', '선택지를 다시 골라 주세요.');
      requireRule(
        !option.locked,
        'OPTION_LOCKED',
        option.requirement || '선택 조건을 아직 충족하지 못했습니다.',
      );
      requireRule(
        state.money >= (option.cost ?? 0),
        'MONEY_LOW',
        '용돈이 부족해요. 다른 선택지를 골라 주세요.',
      );
      applyChoice(state, command.event, command.option);
      return state;
    },
  },
};
