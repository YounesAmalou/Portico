// Holds the site's copy of the interface to screens captured from the real one.

import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import type { Line } from '../src/tui/cells.ts';
import { Demo } from '../src/tui/demo.ts';
import { match } from '../src/tui/fuzzy.ts';

const fixture = (name: string) => readFileSync(new URL(`fixtures/${name}`, import.meta.url), 'utf8');
const KEYS: Record<string, string> = { Up: 'ArrowUp', Down: 'ArrowDown' };

/** Rows of text with each change of style marked, without what differs from run to run. */
const tidy = (row: string) =>
  row
    .replace(/pid \d+(\)?)/g, 'pid N$1')
    .replace(/│\d+, since/, '│N, since')
    .replace(/\d\d:\d\d(?!\d*:)/g, 'HH:MM')
    .replace(/(pid N\)?|HH:MM)([^│]*?) *(│|$)/g, '$1$2$3')
    .trimEnd();

/** A captured screen as text and as style letters per character. */
function captured(ansi: string): { text: string[]; style: string[] } {
  const text: string[] = [];
  const style: string[] = [];
  let on = new Set<string>();
  const colours: Record<string, string> = { 1: 'e', 2: 'g', 3: 'y', 6: 'c' };
  for (const row of ansi.replace(/\n$/, '').split('\n')) {
    let [t, s] = ['', [] as string[]];
    for (const part of row.split(/(\x1b\[[\d;]*m)/)) {
      const codes = /^\x1b\[([\d;]*)m$/.exec(part)?.[1];
      if (codes === undefined) {
        for (const c of part) [t, s] = [t + c, [...s, [...on].sort().join('')]];
        continue;
      }
      const colour = /^38;5;(\d)$/.exec(codes);
      if (colour) on.add(colours[colour[1]!]!);
      else
        for (const code of codes.split(';')) {
          if (code === '' || code === '0') on = new Set();
          else if (code === '39') for (const c of 'egyc') on.delete(c);
          else on.add({ 1: 'b', 2: 'd', 4: 'u', 7: 'r' }[code] ?? '?');
        }
    }
    text.push(t);
    style.push(s.join(' ').trimEnd());
  }
  return { text, style };
}

const drawn = (rows: Line[]) => ({
  text: rows.map((row) => row.map(([c]) => c).join('')),
  style: rows.map((row) => row.map(([, s]) => [...s].sort().join('')).join(' ').trimEnd()),
});

for (const [size, width, height] of [
  ['wide', 120, 26],
  ['narrow', 56, 32],
  ['phone', 48, 28],
] as const) {
  for (const scenario of ['scenario.txt', 'hosts-scenario.txt']) {
    describe(`${size} ${scenario}`, () => {
      // As many digits as in the captures, where the first process had two.
      let processes = 0;
      const demo = new Demo({ clock: () => '06:18', pid: () => (processes++ ? 200 : 60) });
      for (const row of fixture(scenario).trim().split('\n')) {
        const [name, ...keys] = row.split(' ');
        // Each screen goes on from the one before it.
        test(name!, () => {
          for (const key of keys) {
            demo.press(KEYS[key] ?? key);
            demo.finish();
          }
          const real = captured(fixture(`${size}-${name}.ansi`));
          const ours = drawn(demo.screen(width, height));
          expect(ours.text.map(tidy)).toEqual(real.text.map(tidy));
          // A row's styles line up only where nothing was tidied away.
          real.style.forEach((style, y) => {
            if (!/pid|\d\d:\d\d/.test(real.text[y]!)) expect(ours.style[y], `row ${y}`).toBe(style);
          });
        });
      }
    });
  }
}

test('matches like src/domain/fuzzy.rs', () => {
  expect(match('prdb', ['prod-db'])).toEqual([[0, 1, 5, 6]]);
  expect(match('bdrp', ['prod-db'])).toBeNull();
  expect(match('db prod', ['prod-db'])).toBeTruthy();
  expect(match('db web', ['prod-db'])).toBeNull();
  expect(match('app nginx', ['web-app', 'nginx:1.27'])).toEqual([
    [4, 5, 6],
    [0, 1, 2, 3, 4],
  ]);
});

test('quitting leaves the tunnels open, and leaving a shell says so', () => {
  const demo = new Demo();
  demo.press('q');
  expect(demo.open).toEqual([{ port: 1080, name: 'socks' }]);
  expect(demo.press('Enter')).toBe(true);
  expect(demo.shell).toBeNull();
  demo.press('Enter');
  for (const key of 'exit') demo.press(key);
  demo.press('Enter');
  const status = drawn(demo.screen(120, 26)).text.find((row) => row.startsWith('Disconnected'));
  expect(status?.trim()).toBe('Disconnected from bastion');
});
