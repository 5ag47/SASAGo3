import dialogue from '../../../data/lobby-dialogue.json' with { type: 'json' };

export function dialogueLines({ stats, week }, night) {
  const setting = week === 0 ? dialogue.home : dialogue.dorm;
  const reaction =
    stats.hp < 30
      ? dialogue.tired
      : stats.stress >= 70
        ? dialogue.tense
        : stats.focus < 30
          ? dialogue.distracted
          : [];
  return [...reaction, ...(night ? dialogue.evening : []), ...setting, ...dialogue.everyday];
}
