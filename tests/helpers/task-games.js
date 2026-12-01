export {
  solveTaskGame,
  solveActiveTaskGames,
  runPlannedWeek,
} from '../../tools/simulation/task-games.js';
import { WINTER_WEEKS } from '../../src/domain/winter.js';

// Jumps a new game to the last winter sub-week, so the next completed week is March.
// For tests written about the school year rather than the winter practice weeks.
export function lastWinter(state) {
  state.flags.winterWeek = WINTER_WEEKS - 1;
  return state;
}
