import boy from './assets/characters/character-01.png';
import girl from './assets/characters/character-02.png';
import dayRoom from '../배경낮.png';
import nightRoom from '../배경밤.png';
import characters from '../data/characters.json';

export { boy, girl, dayRoom, nightRoom };
// Vacation art slot: when a 방학 background drawn in the same style as 배경낮/밤.png is added,
// register it here and vacation weeks will use it. Until then every scene uses the dorm art.
const vacationRooms = { day: null, night: null };
export const roomImage = (vacation, night) =>
  (vacation && vacationRooms[night ? 'night' : 'day']) || (night ? nightRoom : dayRoom);

export const CHARACTER_IMAGES = Object.freeze({ boy, girl });
export const characterImage = (character) => CHARACTER_IMAGES[character] ?? boy;
export const characterLabel = (character) => characters[character]?.name ?? '캐릭터';
