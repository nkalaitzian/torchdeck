// Optional rule changes for a Free Run. Dailies never have any: the solver doesn't know them.
export type Twist = 'darkness' | 'current';

/** Runs list their twists in this order, so the same pair always has the same bests. */
export const TWIST_ORDER: Twist[] = ['darkness', 'current'];

export const TWISTS: Record<Twist, { name: string; blurb: string }> = {
  darkness: { name: 'Darkness', blurb: 'One card is face down' },
  current: { name: 'The current', blurb: 'Flee at will: −2 health' },
};

/** Health paid per flee in The current. */
export const FLEE_COST = 2;

/** " · Darkness + The current", or nothing for a run without twists. */
export const twistText = (twists: Twist[]): string =>
  twists.length > 0 ? ` · ${twists.map(t => TWISTS[t].name).join(' + ')}` : '';
