import { better, resultOf } from '../../src/rules/score';
import { newGame } from '../../src/rules/game';

test('ranking', () => {
  expect(better({won:true,health:1,cleared:44},{won:false,health:0,cleared:43})).toBe(true);
  expect(better({won:true,health:5,cleared:44},{won:true,health:9,cleared:44})).toBe(false);
  expect(better({won:false,health:0,cleared:30},{won:false,health:0,cleared:20})).toBe(true);
  expect(better({won:false,health:0,cleared:43},{won:true,health:1,cleared:44})).toBe(false);
  expect(better({won:true,health:9,cleared:44},{won:true,health:9,cleared:44})).toBe(false);
});
test('resultOf reports 0 health when dead', () => {
  const s = newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' });
  expect(resultOf({ ...s, status: 'dead', health: -4, cleared: 12 })).toEqual({ won: false, health: 0, cleared: 12 });
  expect(resultOf({ ...s, status: 'won', health: 7, cleared: 44 })).toEqual({ won: true, health: 7, cleared: 44 });
});

test('an Endless result is its rooms, as a loss with no health, so equal rooms tie', () => {
  const s = { ...newGame({ mode: 'endless', code: '7K3Q92XM', hero: 'knight' }), rooms: 37, cleared: 113, health: 9 };
  expect(resultOf(s)).toEqual({ won: false, health: 0, cleared: 111 });
  expect(better(resultOf(s), resultOf({ ...s, status: 'dead', cleared: 112 }))).toBe(false);
});
