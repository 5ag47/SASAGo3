import { transition } from '../../src/domain/engine.js';
import { nextInterviewOption } from '../../tools/simulation/interview.js';

export function finishInterview(state, event = 'interview_day') {
  for (let step = 0; step < 10 && state.pending.includes(event); step++)
    state = transition(state, { type: 'choose', event, option: nextInterviewOption(state, event) });
  return state;
}
