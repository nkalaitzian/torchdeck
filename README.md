# Torchdeck

A solo card dungeon crawler for the browser and phones. Each room deals four cards: fight the monsters, drink one potion, pick up weapons that weaken as they kill, and choose which card to leave behind. Play today's Daily Dungeon with the hero everyone gets, or a Free Run with any hero and any seed, or see how long you last in Endless.

**[Play Torchdeck](https://nkalaitzian.github.io/torchdeck/)** - free, no ads, no accounts, no tracking. Add it to your home screen to install it; it works offline.

<p align="center">
  <img src="docs/screenshots/home.png" width="250" alt="Home screen in the Torchlit theme: Daily Dungeon, Free Run, Endless, Past Dailies and Settings">
  <img src="docs/screenshots/dungeon.png" width="250" alt="A dungeon room in the Parchment theme: four cards, health, weapon and the Flee button">
  <img src="docs/screenshots/end.png" width="250" alt="Victory screen in the Bold flat theme with the run's stats">
</p>

## Features

- **Daily Dungeon:** the same deck and hero for everyone each day, checked by a solver so it can always be won.
- **Past Dailies:** a calendar to replay any earlier day.
- **Free Run:** any hero, with a random deck or a seed a friend sent you.
- **Endless:** room after room until you fall. Every 5 rooms the monsters grow and you pick an upgrade.
- **Twists:** make a Free Run stranger with Darkness (one card per room is face down) or The current (flee room after room, for 2 health each).
- **Forgiving runs:** undo the first card of a room, restart the run, or leave and continue later.
- **Feats:** nine goals beyond the score, such as winning without fleeing or in Darkness.
- **End screen:** run stats, your best score, and a Share button that copies the run as an image.
- **Keyboard and controller:** play a whole run without a mouse; the buttons are listed in How to play.
- **Three themes:** Parchment, Torchlit and Bold flat, each with its own music. Volumes and track are in Settings.

The full rules, including how to play with a real deck of cards, are in the game under How to play.

## Heroes

| Hero | Difficulty | Ability |
|------|------------|-------|
| Knight | Easy | A weapon may also hit a monster equal to its last kill |
| Cleric | Hard | The second potion in a room heals half its value |
| Mage | Medium | Two Fireballs per run, each destroys a monster of 7 or lower |
| Barbarian | Easy | Starts with 26 health instead of 20 and can never flee, but Rage beats any one monster per run |
| Paladin | Medium | The first monster fought in each room deals 1 less damage |
| Rogue | Hard | May flee after playing one card of a room, and two rooms in a row |
| Ranger | Hard | Always sees the next card of the deck |
| Warlock | Easy | Starts with 16 health; the first monster beaten in each room heals 1 |

## Development

TypeScript and Vite, plain DOM and CSS, no server.

```sh
npm install
npm run dev      # then open the URL it prints
npm run check    # lint, type check and tests
npm run build    # static site in dist/
```

Every push to `main` is published to GitHub Pages once CI passes. Daily decks are generated ahead of time with `npm run dailies`; read the seed rules in [AGENTS.md](AGENTS.md) before touching them.

## Docs

- [Handover](docs/HANDOVER.md) - status, past rulings, open items
- [Agent instructions](AGENTS.md) - rules for contributors and AI agents, and which file to read for what
- [Design](docs/superpowers/specs/2026-12-21-torchdeck-design.md) - rules, heroes, modes, screens, themes
- [Later designs](docs/superpowers/specs/) - end-screen stats, game menu, new heroes, winnable dailies
- [Build plan](docs/superpowers/plans/2026-12-21-torchdeck.md) - the original 11 tasks, all done
- [Brand kit](docs/brand/README.md) - logo, colours, icons

## Support

If you enjoy it, you can [buy me a coffee on Ko-fi](https://ko-fi.com/pastouris).

## Credits

Room rules inspired by the solitaire card game Scoundrel by Zach Gage and Kurt Bieg.
