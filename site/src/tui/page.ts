// Runs the terminal of the first screen: keys, taps, the doors beside it and the buttons under it.

import { html } from './cells.ts';
import { Demo } from './demo.ts';

const scene = document.querySelector<HTMLElement>('.scene')!;
const find = <T extends HTMLElement>(selector: string) => scene.querySelector<T>(selector)!;
const terminal = find('.terminal');
const note = find('.note');
const says = find('#terminal-says');
const keys = find('.keys');
const screens = [...scene.querySelectorAll<HTMLElement>('.screen')];
const help = note.innerHTML;
const still = matchMedia('(prefers-reduced-motion: reduce)');

const demo = new Demo();
let drawn = '';
let timer = 0;
let playing = 0;

function draw() {
  const screen = screens.find((candidate) => candidate.offsetParent) ?? screens[0]!;
  const [width, height] = screen.dataset['size']!.split('x').map(Number);
  const rows = demo.screen(width!, height!);
  rows.forEach((row, i) => {
    const line = html(row);
    const element = screen.children[i] as HTMLElement & { line?: string };
    if (element.line !== line) element.innerHTML = element.line = line;
  });
  doors();
  drawKeys();

  // What a screen reader hears: the row the cursor is on and the line Portico answered with.
  const text = rows.map((row) => row.map(([c]) => c).join(''));
  const at = rows.findIndex((row) => row.some(([, s], x) => x === 1 && s === 'r'));
  const now = [demo.dialog?.title, at > 0 ? text[at]!.split('│')[1] : '', demo.said()]
    .filter(Boolean)
    .join('. ')
    .replace(/\s+/g, ' ');
  if (now !== drawn) says.textContent = drawn = now;
}

function doors() {
  const known = new Set<string>();
  const open = new Map(demo.open.map((tunnel) => [String(tunnel.port), tunnel.name]));
  for (const bay of scene.querySelectorAll<HTMLElement>('.bay:not(.spare)')) {
    const port = bay.dataset['port']!;
    known.add(port);
    bay.toggleAttribute('data-open', open.has(port));
    bay.querySelector('button')!.setAttribute('aria-pressed', String(open.has(port)));
  }
  // The last bay belongs to the newest forward to a port without a door of its own.
  const extra = demo.tunnels.filter((t) => t.running && !known.has(String(t.local))).pop();
  const spare = find('.bay.spare');
  spare.toggleAttribute('data-open', Boolean(extra));
  if (extra) find('.bay.spare .beyond').textContent = extra.reaches.split(' ')[0]!;
  // `f` is the key that opens it.
  const [port, name] = find('.sign.spare').childNodes;
  port!.textContent = extra ? String(extra.local) : 'f';
  name!.textContent = extra ? extra.host : 'forward';
}

function drawKeys() {
  if (!keys.offsetParent) return;
  const wanted = demo.keys();
  const now = JSON.stringify(wanted);
  if (keys.dataset['now'] === now) return;
  keys.dataset['now'] = now;
  keys.replaceChildren(
    ...wanted.map(([key, label]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'key';
      button.dataset['key'] = key;
      button.textContent = label;
      return button;
    }),
  );
}

function press(key: string): boolean {
  const used = demo.press(key);
  if (demo.copied) {
    navigator.clipboard?.writeText(demo.copied).catch(() => {});
    demo.copied = '';
  }
  clearTimeout(timer);
  if (demo.task) {
    timer = window.setTimeout(() => {
      demo.finish();
      if (demo.task) wait();
      draw();
    }, demo.task.ms);
  }
  hint();
  draw();
  return used;
}

function wait() {
  timer = window.setTimeout(() => {
    demo.finish();
    draw();
  }, demo.task!.ms);
}

function hint() {
  if (demo.note) note.textContent = `${demo.note} This copy stops there.`;
  else if (demo.shell?.quit) {
    const ports = demo.open.map(({ port }) => port).join(' and ');
    const several = demo.open.length > 1;
    note.textContent = ports
      ? `Portico has quit. ${several ? 'Ports' : 'Port'} ${ports} still ${several ? 'answer: each' : 'answers: the'} tunnel is an ssh process of its own. Enter starts Portico again.`
      : 'Portico has quit, and no tunnel was running. Enter starts it again.';
  } else if (demo.shell) note.textContent = 'From here it is your own ssh. Type exit to come back.';
  else if (!playing) note.innerHTML = help;
}

terminal.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.key === 'Tab') return;
  playing++;
  mark();
  if (press(event.key)) event.preventDefault();
});

// A click on a tab or a row does what its number and the arrows do.
terminal.addEventListener('click', (event) => {
  const screen = screens.find((candidate) => candidate.offsetParent)!;
  const row = (event.target as Element).closest('.screen > div');
  if (!row) return;
  playing++;
  mark();
  const y = [...screen.children].indexOf(row);
  const box = row.getBoundingClientRect();
  const width = Number(screen.dataset['size']!.split('x')[0]);
  const x = Math.floor(((event.clientX - box.left) / box.width) * width);
  if (demo.click(x, y, width)) {
    hint();
    draw();
  }
});

keys.addEventListener('click', (event) => {
  const key = (event.target as HTMLElement).dataset['key'];
  if (!key) return;
  playing++;
  mark();
  if (key.length > 1 && key === key.toLowerCase()) {
    for (const letter of key) press(letter);
    press('Enter');
  } else press(key);
});

for (const bay of scene.querySelectorAll<HTMLElement>('.bay:not(.spare)')) {
  bay.querySelector('button')!.addEventListener('click', () => {
    playing++;
    mark();
    demo.home();
    demo.press('2');
    demo.goTo(Number(bay.dataset['port']));
    press('s');
  });
}

/** Sequences of keys, typed at a pace that can be followed. */
const sequences: Record<string, string[]> = {
  find: ['/', 'p', 'r', 'd', 'b', 'Enter', 't'],
  tunnel: ['2', 's'],
  containers: ['/', 'w', 'e', 'b', 'Enter', 'c', 'ArrowDown', 'ArrowDown', 'ArrowDown'],
  quit: ['2', 'q'],
};

function mark(button?: HTMLElement) {
  for (const each of scene.querySelectorAll<HTMLElement>('[data-action]')) {
    each.toggleAttribute('data-on', each === button);
  }
}

async function play(button: HTMLElement) {
  const run = ++playing;
  mark(button);
  demo.home();
  draw();
  const sequence = sequences[button.dataset['action']!]!;
  const cap = (key: string) => (key.startsWith('Arrow') ? '↓' : key);
  note.innerHTML = `Keys: ${sequence.map((key) => `<kbd>${cap(key)}</kbd>`).join(' ')}`;
  const keysShown = note.innerHTML;
  for (const key of sequence) {
    await new Promise((done) => setTimeout(done, still.matches ? 0 : key.length > 1 ? 480 : 230));
    while (demo.task) await new Promise((done) => setTimeout(done, 60));
    if (run !== playing) return;
    press(key);
    if (!demo.shell) note.innerHTML = keysShown;
  }
}

scene.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLElement>('[data-action]');
  if (button) void play(button);
});

let width = innerWidth;
addEventListener('resize', () => {
  if (innerWidth !== width) draw();
  width = innerWidth;
});
draw();
