// CONTRACT: everything in this file decides deck order for every daily and shared seed.
// Never change it once Daily #1 ships; tests/rules/seed.test.ts pins it.
import { buildDeck, type Card } from './cards';

export type HeroId = 'knight' | 'cleric' | 'mage' | 'barbarian' | 'paladin' | 'rogue' | 'ranger' | 'warlock';
// Append only: the daily failsafe picks from the first four by position.
export const HERO_ORDER: HeroId[] = ['knight', 'cleric', 'mage', 'barbarian', 'paladin', 'rogue', 'ranger', 'warlock'];

/** Crockford base32: 0-9 A-Z without I L O U. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_RE = /^[0-9A-HJKMNP-TV-Z]{8}$/;

/** FNV-1a 32-bit over UTF-16 code units, unsigned. */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32 PRNG: floats in [0,1). */
export function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 8 Crockford chars from 40 bits: hash32('a:'+s) then low 8 bits of hash32('b:'+s), MSB first. */
export function codeFromString(s: string): string {
  const bits40 = hash32('a:' + s) * 256 + (hash32('b:' + s) & 0xff); // < 2^40, exact in a double
  let code = '';
  for (let i = 7; i >= 0; i--) code += ALPHABET[Math.floor(bits40 / 32 ** i) % 32];
  return code;
}

/** null when blank; a valid code (normalised) as itself; any other text hashed, after the same normalising, into a code. */
export function parseSeedInput(input: string): string | null {
  const trimmed = input.trim();
  if (trimmed === '') return null;
  const norm = trimmed.toUpperCase().replace(/[\s-]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0');
  // Typed text is hashed after the same clean-up, so "pizza", "PIZZA" and "pi-zza" share a deck
  // (phones auto-capitalise the field, desktops don't).
  return CODE_RE.test(norm) ? norm : codeFromString(norm);
}

export function randomCode(): string {
  // 256 is a multiple of 32, so & 31 stays uniform
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), b => ALPHABET[b & 31]).join('');
}

/** "7K3Q92XM" -> "7K3Q-92XM" */
export function formatCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

function fisherYates(cards: Card[], seed: string): Card[] {
  const deck = [...cards];
  const rand = mulberry32(hash32(seed));
  for (let i = deck.length - 1; i >= 1; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** Fisher-Yates over buildDeck(), driven by mulberry32(hash32(code)). */
export const shuffleDeck = (code: string): Card[] => fisherYates(buildDeck(), code);

/** Endless's nth shuffle, from 1, over `cards` in buildDeck() order. Permanent, like shuffleDeck. */
export const endlessShuffle = (code: string, n: number, cards: Card[]): Card[] => fisherYates(cards, `${code}:shuffle:${n}`);
