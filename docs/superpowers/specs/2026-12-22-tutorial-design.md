# Tutorial and highlights

Status: shipped in v1.15. Asked for and approved by the owner (from a mockup) on 2026-12-22. In v1.17 the owner had the hints in real runs removed, and the tutorial offered to everyone.

**Why:** hints in a real run explain the rules, but a new player learns faster by doing them, on a short deck we control.

## Highlight

A glowing ring and an arrow on the exact card or button. The ring and arrow move gently, not with reduced motion.

The rest of the screen goes dark and is `inert`. Only the highlighted item and the panel (Leave tutorial, Got it) respond.

## Tutorial

A run with the real rules and screen, hero Cleric, and 11 cards in a fixed order: `D6 C9 H5 S4 C13 S12 C8 C5 H7 S10 D10`. Twelve steps:

1. Room 1: take the Axe, fight the Goblin with it, see that it got weaker, heal (only the first potion in a room does).
2. Room 2: three strong monsters, so flee.
3. Room 3: use the weakened Axe, see that healing stops at full health, take the Greatsword.
4. Room 4: open the deck view, then fight strongest first.
5. Last room: open the menu, then play the last two cards without help. With 15 health they can't be lost.

- **Start:** "Learn to play" on Home until the tutorial is finished or dismissed with its ✕, whether or not the player has played; always from How to play. It never starts by itself.
- **Kept apart:** it has its own state in memory. The saved run, bests and streak don't change, and a reload ends it.
- **End:** a "You're ready" screen leads to the Daily Dungeon.

## Approaches

- **Reuse the dungeon screen with its own state (chosen):** what players learn is exactly what they get later.
- A separate, simplified tutorial screen: two dungeon screens to keep in step.
- More hints in a real run: a random deck can't promise the right lesson at the right time.
