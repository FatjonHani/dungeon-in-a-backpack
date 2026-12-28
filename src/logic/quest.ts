/**
 * The main quest: the dungeon has 100 floors and no hero has ever reached the bottom.
 * The deepest anyone ever got is floor 55. These rules decide what the title screen, the HUD
 * and the gate show about the goal, the legendary record and the player's own deepest floor.
 */
export const GOAL_FLOOR = 100;
export const LEGEND_RECORD = 55;

/** What a new floor means for the quest when the player arrives there. */
export type RecordNews = 'none' | 'personal' | 'legend' | 'goal';

/** The deepest floor after arriving on `floor` (the camp, floor 0, never counts). */
export function deepestAfter(previous: number, floor: number): number {
  return Math.max(0, previous, Math.floor(floor));
}

/** How far down the way to the goal a floor lies, from 0 (floor 1) to 1 (floor 100). */
export function depthFraction(floor: number): number {
  if (floor <= 1) return 0;
  return Math.min(1, (floor - 1) / (GOAL_FLOOR - 1));
}

/** Pixel position of a floor on a gauge that starts at `left` and is `width` pixels long. */
export function gaugeX(floor: number, left: number, width: number): number {
  return left + Math.round(depthFraction(floor) * width);
}

/** Floors still left between the deepest floor and the bottom of the dungeon. */
export function floorsLeft(deepest: number): number {
  return Math.max(0, GOAL_FLOOR - Math.max(0, deepest));
}

/**
 * Whether arriving on `floor` is news: reaching floor 100 beats everything, going deeper than
 * the legendary record comes next, then a new personal deepest floor. The very first floor of
 * a new game is not news.
 */
export function recordNews(previousDeepest: number, floor: number): RecordNews {
  if (floor <= previousDeepest) return 'none';
  if (floor >= GOAL_FLOOR) return 'goal';
  if (floor > LEGEND_RECORD && previousDeepest <= LEGEND_RECORD) return 'legend';
  if (previousDeepest >= 1) return 'personal';
  return 'none';
}

/** The German message for a record (empty when there is no news). */
export function recordMessage(news: RecordNews, floor: number): string {
  switch (news) {
    case 'goal': return `Etage ${GOAL_FLOOR}! Du hast den Grund erreicht!`;
    case 'legend': return `Etage ${floor}: tiefer als jeder Held vor dir!`;
    case 'personal': return `Etage ${floor}: neue Bestmarke!`;
    default: return '';
  }
}

/** A short German line about the way still ahead. */
export function questLine(deepest: number): string {
  if (deepest >= GOAL_FLOOR) return 'Du hast den Grund erreicht';
  if (deepest > LEGEND_RECORD) return `Neuer Rekord!  Noch ${floorsLeft(deepest)} Etagen bis zum Grund`;
  if (deepest < 1) return `Niemand war je unten.  Der Rekord ist Etage ${LEGEND_RECORD}`;
  return `Noch ${floorsLeft(deepest)} Etagen bis zum Grund`;
}

/** The record the player has to beat: the legend until the player went deeper. */
export function recordToBeat(deepest: number): number {
  return Math.max(LEGEND_RECORD, deepest);
}
