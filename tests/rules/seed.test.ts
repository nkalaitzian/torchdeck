import { codeFromString, parseSeedInput, shuffleDeck } from '../../src/rules/seed';

test('parseSeedInput normalises codes', () => {
  expect(parseSeedInput('  ')).toBeNull();
  expect(parseSeedInput('7k3q-92xm')).toBe('7K3Q92XM');
  expect(parseSeedInput('7K3Q 92XM')).toBe('7K3Q92XM');
  expect(parseSeedInput('ilo0-1111')).toBe('1100' + '1111');
});
test('any text becomes a valid code and never throws', () => {
  for (const s of ['pizza', '🔥🔥', 'x'.repeat(500), 'UUUU-UUUU']) {
    expect(parseSeedInput(s)).toMatch(/^[0-9A-HJKMNP-TV-Z]{8}$/);
  }
  expect(parseSeedInput('pizza')).toBe(parseSeedInput(' pizza '));
});
test('same code same deck, different code different deck', () => {
  expect(shuffleDeck('7K3Q92XM')).toEqual(shuffleDeck('7K3Q92XM'));
  expect(shuffleDeck('7K3Q92XM')).not.toEqual(shuffleDeck('7K3Q92XN'));
  expect(shuffleDeck('7K3Q92XM')).toHaveLength(44);
});
test('CONTRACT: pinned outputs never change', () => {
  expect(codeFromString('pizza')).toMatchInlineSnapshot(`"JC4R4X2D"`);
  expect(shuffleDeck('7K3Q92XM').slice(0, 8).map(c => c.id)).toMatchInlineSnapshot(`
    [
      "S2",
      "S10",
      "H4",
      "C13",
      "C2",
      "D7",
      "S4",
      "H5",
    ]
  `);
  expect(shuffleDeck('0000ZZZZ').slice(0, 8).map(c => c.id)).toMatchInlineSnapshot(`
    [
      "S9",
      "S7",
      "H7",
      "D5",
      "C14",
      "S4",
      "H5",
      "C8",
    ]
  `);
});
test('typed text seeds ignore case, spaces and dashes', () => {
  expect(parseSeedInput('PIZZA')).toBe(parseSeedInput('pizza'));
  expect(parseSeedInput('Pizza')).toBe(parseSeedInput('pi zza'));
  expect(parseSeedInput('pizza')).not.toBe(parseSeedInput('pasta'));
});
