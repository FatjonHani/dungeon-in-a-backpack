/** The title menu: which entries it has and how the selection moves with the arrow keys. */
export type MenuEntry = 'new' | 'continue';

/** With a save game, "Weiterspielen" comes first and is selected, so Enter never starts over by accident. */
export function titleMenu(hasSave: boolean): MenuEntry[] {
  return hasSave ? ['continue', 'new'] : ['new'];
}

/** Moves the selection up (-1) or down (+1) and wraps around at the ends. */
export function moveSelection(index: number, delta: number, count: number): number {
  if (count <= 0) return 0;
  return (((index + delta) % count) + count) % count;
}

export const MENU_LABELS: Record<MenuEntry, string> = { new: 'Neues Spiel', continue: 'Weiterspielen' };
