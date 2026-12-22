// What players read on the What's new page, newest first. Every feature adds a release here; once it is live,
// tag its commit `v<version>` with the same title.
export interface Release { version: string; date: string; title: string; items: string[] }

export const RELEASES: Release[] = [
  {
    version: '1.25', date: '2026-12-23', title: 'Link previews',
    items: ['A shared link to the game now shows a title, a description and a picture.'],
  },
  {
    version: '1.24', date: '2026-12-23', title: 'Share where to play',
    items: ["The image you share after a run now shows the game's address at the bottom."],
  },
  {
    version: '1.23', date: '2026-12-23', title: 'Endless waits for you',
    items: [
      'Endless now has its own save: play the daily or a Free Run and your Endless run stays where you left it.',
      'With both in progress, Home shows a Continue run button for each.',
    ],
  },
  {
    version: '1.22', date: '2026-12-22', title: 'Endless',
    items: [
      'A new mode: play room after room until you fall. Find Endless on Home.',
      'Every 5 rooms, pick an upgrade. The monsters grow stronger too.',
      'A new feat, Bottomless: clear 30 rooms in one run.',
    ],
  },
  {
    version: '1.21', date: '2026-12-22', title: "The Barbarian's Rage",
    items: [
      'Once per run, the Barbarian can use Rage to beat any monster without taking damage.',
      'A Barbarian run you already started finishes without it.',
    ],
  },
  {
    version: '1.20', date: '2026-12-22', title: 'Could I have won?',
    items: [
      'Lost a past daily? Tap Show a winning run to see one way to beat it, move by move.',
      "It is also on that day's page in Past Dailies, once you have finished the day without winning.",
    ],
  },
  {
    version: '1.19', date: '2026-12-22', title: 'Feats',
    items: [
      'Eight goals beyond the score, from winning without fleeing to beating an Ace with a weapon. Find them under Feats on Home.',
      'Wins you already have count where they can. The rest starts now.',
    ],
  },
  {
    version: '1.18', date: '2026-12-22', title: 'Keyboard and controller play',
    items: [
      'On a computer, play with the keys: 1 to 4 for the cards, F to flee, U to undo. How to play lists them all.',
      'Connect a controller and press a button: it works on every screen.',
    ],
  },
  {
    version: '1.17', date: '2026-12-22', title: 'The tutorial for everyone',
    items: [
      'Learn to play is on Home for anyone who has not finished it yet. Not for you? Tap its ✕.',
      'The tutorial replaces the hints during a run, so real runs are free of pop-ups.',
    ],
  },
  {
    version: '1.16', date: '2026-12-22', title: 'Card gallery',
    items: [
      'Cards on Home shows all 44 cards. Tap one to read what it does, and a little about it.',
      'Bold flat theme: monsters are now grey and potions red, so red means something good in every theme.',
    ],
  },
  {
    version: '1.15', date: '2026-12-22', title: 'Learn to play',
    items: [
      'A guided mini dungeon of 11 cards teaches the rules step by step. Start it from Home or How to play.',
      'Hints now light up and point at the part of the screen they are about.',
    ],
  },
  {
    version: '1.14', date: '2026-12-22', title: 'Hints for your first run',
    items: ['New players learn the rules as they play, one short hint at a time.', 'Played before? Turn the hints on from How to play.'],
  },
  {
    version: '1.13', date: '2026-12-22', title: 'See the whole deck',
    items: ['Tap "cards left" in the dungeon to see all 44 cards, with the ones you have played greyed out.'],
  },
  {
    version: '1.12', date: '2026-12-22', title: 'Challenge a friend',
    items: [
      'Copy link on the end screen: your friend opens the same deck, hero and twists with one tap.',
      'Links to a daily work too, also after that day is over.',
    ],
  },
  {
    version: '1.11', date: '2026-12-22', title: "What's new page",
    items: [
      'See what changed since you last looked. The button on Home lights up when there is something new.',
    ],
  },
  {
    version: '1.10', date: '2026-12-22', title: 'Take your progress with you',
    items: [
      'Export your bests and settings to a file from Settings, and import it on another phone or browser.',
      'Importing keeps the better result of each, so nothing is lost.',
    ],
  },
  {
    version: '1.9', date: '2026-12-22', title: 'Daily streak',
    items: [
      'Home counts the days in a row you finish the daily, win or lose.',
      'It also shows how many dailies you have won.',
    ],
  },
  {
    version: '1.8', date: '2026-12-22', title: 'Hero bests',
    items: [
      'Free Run shows your best result with each hero, with or without twists.',
    ],
  },
  {
    version: '1.7', date: '2026-12-22', title: 'Twists: Darkness and The current',
    items: [
      'Darkness: one card in each room is face down until you play another.',
      'The current: flee as often as you like, for 2 health each time.',
      'Switch on one or both in a Free Run.',
    ],
  },
  {
    version: '1.6', date: '2026-12-22', title: 'Music and sound',
    items: [
      'Each theme has its own music.',
      'Every move in the dungeon has a sound.',
      'Choose the track and both volumes in Settings.',
    ],
  },
  {
    version: '1.5', date: '2026-12-22', title: 'Past Dailies',
    items: [
      'Missed a day? Replay any earlier daily from the calendar.',
    ],
  },
  {
    version: '1.4', date: '2026-12-22', title: 'Undo and restart',
    items: [
      'Undo takes back the first card you play in a room.',
      'Restart a run from the pause menu.',
      'Tap the seed in the dungeon to copy it.',
      'Cards keep their place when you play one.',
    ],
  },
  {
    version: '1.3', date: '2026-12-22', title: 'Four new heroes',
    items: [
      'Meet the Paladin, Rogue, Ranger and Warlock.',
      'Each hero is marked Easy, Medium or Hard.',
    ],
  },
  {
    version: '1.2', date: '2026-12-22', title: 'Every daily can be won',
    items: [
      'Each daily deck is now checked in advance: there is always a way to win.',
    ],
  },
  {
    version: '1.1', date: '2026-12-22', title: 'Pause menu and share cards',
    items: [
      'Pause a run and continue it later from Home.',
      'Share a finished run as a picture.',
      'How to play explains the game with a real deck of cards.',
    ],
  },
  {
    version: '1.0', date: '2026-12-22', title: 'The first dungeon',
    items: [
      'A new Daily Dungeon every day, the same for everyone.',
      'Free Run with four heroes: Knight, Cleric, Mage and Barbarian.',
      'Three themes, and it works offline.',
    ],
  },
];
