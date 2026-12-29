// Checks the built site: every internal link and anchor resolves under the path the site is served
// from, and every `portico` command in a page exists, with the options it is shown with.
//   bun run build && bun run check

import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { commands } from '../src/data/cli.ts';

const dist = 'dist';
const files = readdirSync(dist, { recursive: true, encoding: 'utf8' });
const pages = new Map(
  files
    .filter((file) => file.endsWith('.html'))
    .map((file) => [file, readFileSync(join(dist, file), 'utf8')]),
);
const problems = new Set<string>();

// Links. The canonical address of the front page is where the site is served from.
const home = /<link rel="canonical" href="([^"]+)"/.exec(pages.get('index.html')!)![1]!;
const base = new URL(home).pathname;
const unescape = (text: string) =>
  text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll(/&#(x?)([\da-f]+);/gi, (_, hex, code) =>
      String.fromCodePoint(parseInt(code, hex ? 16 : 10)),
    )
    .replaceAll('&amp;', '&');

for (const [file, html] of pages) {
  const here = new URL(file.replace(/index\.html$/, ''), home);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
  for (const id of ids) if (ids.indexOf(id) !== ids.lastIndexOf(id)) problems.add(`${file}: two elements have the id ${id}`);
  for (const [, link] of html.matchAll(/\s(?:href|src|data-index)="([^"]*)"/g)) {
    const target = new URL(unescape(link!), here);
    if (target.origin !== here.origin || !/^https?:/.test(target.protocol)) continue;
    if (!target.pathname.startsWith(base)) {
      problems.add(`${file}: ${link} leaves ${base}`);
      continue;
    }
    let path = decodeURIComponent(target.pathname.slice(base.length));
    if (path === '' || path.endsWith('/')) path += 'index.html';
    if (!files.includes(path)) problems.add(`${file}: ${link} leads nowhere`);
    else if (target.hash && pages.has(path)) {
      const id = decodeURIComponent(target.hash.slice(1));
      if (!pages.get(path)!.includes(` id="${id}"`)) problems.add(`${file}: ${link} has no such heading`);
    }
  }
}

// Commands.
const known = new Map(
  commands(readFileSync('src/data/cli-help.txt', 'utf8')).map((command) => [
    command.name,
    command.options.flatMap(({ term }) => term.match(/(?<![\w-])--?[a-zA-Z][a-z-]*/g) ?? []),
  ]),
);
/** Options of the other systems' `desktop install`; the snapshot is made on Linux. */
known.get('portico desktop install')!.push('--no-login', '--from', '--tray-only');
let checked = 0;

for (const [file, html] of pages) {
  const code = [...html.matchAll(/<(pre|code)\b[^>]*>(.*?)<\/\1>/gs)].map(([, , body]) =>
    unescape(body!.replaceAll(/<[^>]+>/g, '')).replaceAll('\\\n', ' '),
  );
  for (const [, line] of code.join('\n').matchAll(/(?:^|[\s`(])portico((?: +[^\s`|;&#]+)+)/gm)) {
    const words = line!.trim().split(/\s+/);
    let name = 'portico';
    while (known.has(`${name} ${words[0]}`)) name += ` ${words.shift()}`;
    const known_ = known.get(name)!;
    // `portico` alone, a version or a placeholder: not a command. Anything else has to be one.
    if (name === 'portico' && !/^[a-z][a-z-]+$/.test(words[0] ?? '')) continue;
    checked++;
    if (name === 'portico') problems.add(`${file}: there is no command portico ${words[0]}`);
    for (const word of words) {
      const option = /^\[?(--?[a-zA-Z][a-z-]*)/.exec(word)?.[1];
      if (option && option !== '--help' && !known_.includes(option)) {
        problems.add(`${file}: ${name} has no option ${option}`);
      }
    }
  }
}

for (const problem of problems) console.error(problem);
console.log(`${pages.size} pages, ${checked} commands, ${problems.size} problems in ${relative('.', dist)}/`);
if (problems.size || !checked) process.exit(1);
