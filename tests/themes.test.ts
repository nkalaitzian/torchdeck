import { readFileSync } from 'node:fs';

// The design doc and the themes mockup repeat the card colours of themes.css. This keeps them the same.
const read = (path: string) => readFileSync(path, 'utf8');
const css = read('src/styles/themes.css');
const mockup = read('docs/mockups/themes.html');
const spec = read('docs/superpowers/specs/2026-12-21-torchdeck-design.md').split('## Themes')[1];

test.each([['parchment', 'a', 0], ['torchlit', 'b', 1], ['flat', 'k', 2]])('%s: the docs show the card colours of the game', (theme, cls, column) => {
  const block = css.split(`[data-theme='${theme}'] {`)[1].split('}')[0];
  for (const [token, kind] of [['mon', 'Monster'], ['pot', 'Potion'], ['wep', 'Weapon']]) {
    // The colour that tells the type: the card's own, or its symbol's where every card has the same face.
    const colour = (block.match(`--${token}-bg: (#\\w+)`) ?? block.match(`--${token}: (#\\w+)`))![1];
    expect(mockup.match(`\\.${cls} \\.${token}\\{[^}]*\\}`)![0]).toContain(colour);
    expect(spec.match(`\\| ${kind} \\|.*`)![0].split('|')[column + 2]).toContain(colour);
  }
});
