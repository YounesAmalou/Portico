// Portico's terminal interface, as far as this site plays it: the hosts, tunnels and container
// tabs of `src/tui/` with made-up machines. It draws what the real one draws, and
// `tests/tui.test.ts` holds it to screens captured from the binary.

import { Grid, highlight, line, text, wrap, type Line } from './cells.ts';
import { containers, hosts, tunnels, type Container, type Forward, type Host } from './data.ts';
import { match } from './fuzzy.ts';

export const TABS = ['Hosts', 'Tunnels', 'Docker', 'Podman', 'Proxmox'] as const;
type Backend = 'Docker' | 'Podman' | 'Proxmox';
type Running = { pid: number; since: string };
type Tunnel = Forward & { running?: Running };
type Mode = 'browse' | 'filter' | 'trust' | 'remove' | 'save';

type Dialog = {
  title: string;
  /** The name in the forward's status line and temporary name. */
  short: string;
  host: string;
  offers: { port: number; note: string; destination: string }[];
  container?: { reference: string; backend: string; label: string };
  remote: string;
  local: string;
  localEdited: boolean;
  field: 'remote' | 'local';
  /** The selected suggestion while the list is open. */
  pick: number | null;
  loading: boolean;
  starting: boolean;
  error?: string;
};

/** The shell Enter opens: what the visitor would be typing into. */
type Shell = { prompt: string; typed: string; lines: string[]; back: string; quit?: boolean };

/** Something that takes time; `run` completes it. */
type Task = { ms: number; run: () => void };

export type Options = { clock?: () => string; pid?: () => number };

const FINGERPRINT = 'SHA256:qF9fLNlUmHC5+Q2IHDyEvkFNGHjzalRHmznVeXTUo0s';
const temporary = (tunnel: Forward) => tunnel.name.startsWith('_');
const listens = (tunnel: Forward) =>
  tunnel.destination ? `127.0.0.1:${tunnel.local}` : `socks ${tunnel.local}`;
const rows = (value: string) => value.split('\n').map((row) => text(row));

export class Demo {
  tab = 0;
  mode: Mode = 'browse';
  shell: Shell | null = null;
  dialog: Dialog | null = null;
  tunnels: Tunnel[] = tunnels.map((tunnel) => ({ ...tunnel }));
  /** What the page says about the last key, when this copy cannot do what Portico does. */
  note = '';
  /** Text for the clipboard, taken by the page after a key. */
  copied = '';
  task: Task | null = null;

  private filters = ['', '', '', '', ''];
  private before = '';
  private selected = [0, 0, 0, 0, 0];
  private status: string[] = ['', '', '', '', ''];
  private results = new Map<string, { passed: boolean; lines: string }>();
  private trusted = false;
  private testing = '';
  private starting = '';
  private saveName = '';
  private target = '';
  private containerTab = 2;
  private clock: () => string;
  private pid: () => number;

  constructor({ clock, pid }: Options = {}) {
    this.clock = clock ?? (() => new Date().toTimeString().slice(0, 5));
    let next = 48120;
    this.pid = pid ?? (() => (next += 7));
    this.tunnels.find((tunnel) => tunnel.name === 'socks')!.running = this.run();
  }

  /** The local ports that are open now, with the tunnel behind each. */
  get open(): { port: number; name: string }[] {
    return this.tunnels.filter((t) => t.running).map((t) => ({ port: t.local, name: t.name }));
  }

  /** Back to the hosts without a filter, a dialog or a shell; the tunnels stay as they are. */
  home() {
    this.shell = null;
    this.dialog = null;
    this.task = null;
    this.testing = this.starting = this.note = '';
    this.mode = 'browse';
    this.tab = 0;
    this.filters.fill('');
    this.selected.fill(0);
    this.status.fill('');
  }

  /** Completes what is running, as the page does when its time is up. */
  finish() {
    const task = this.task;
    this.task = null;
    task?.run();
  }

  /** Handles a key named as in `KeyboardEvent.key`; false when Portico has no use for it. */
  press(key: string): boolean {
    this.note = '';
    if (this.shell) return this.shellKey(key);
    if (this.dialog) return this.dialogKey(key);
    this.status[this.tab] = '';
    if (key === 'Escape' && this.task && this.mode === 'browse') {
      if (this.testing) this.status[0] = 'Test cancelled';
      if (this.starting) this.status[1] = 'Start cancelled';
      this.testing = this.starting = '';
      this.task = null;
      return true;
    }
    if (this.mode === 'filter') return this.filterKey(key);
    if (this.mode === 'trust') return this.trustKey(key);
    if (this.mode === 'remove') return this.removeKey(key);
    if (this.mode === 'save') return this.saveKey(key);
    if (/^[1-5]$/.test(key)) return this.show(Number(key) - 1);
    switch (key) {
      case 'ArrowUp':
      case 'k':
        return this.move(-1);
      case 'ArrowDown':
      case 'j':
        return this.move(1);
      case '/':
        this.before = this.filters[this.tab]!;
        this.mode = 'filter';
        return true;
      case 'Escape':
        if (!this.filters[this.tab]) return false;
        this.refilter('');
        return true;
      case 'T':
        return this.show(1);
      case 'c':
        if (this.tab === 0 && this.host) this.retarget(this.host.alias);
        return this.show(this.containerTab);
      case ',':
        return this.say(', opens the settings: which tabs show, and the desktop integration.');
      case 'q':
        this.shell = {
          prompt: 'deploy@workstation:~$ ',
          typed: '',
          lines: [],
          back: 'portico',
          quit: true,
        };
        return true;
    }
    if (this.tab === 0) return this.hostKey(key);
    if (this.tab === 1) return this.tunnelKey(key);
    return this.containerKey(key);
  }

  private run(): Running {
    return { pid: this.pid(), since: this.clock() };
  }

  private say(note: string): true {
    this.note = note;
    return true;
  }

  private wait(ms: number, run: () => void): true {
    this.task = { ms, run };
    return true;
  }

  private show(tab: number): true {
    this.tab = tab;
    if (tab > 1) this.containerTab = tab;
    return true;
  }

  // Rows and selection. `selected` indexes the visible rows of the tab.

  private visible(tab = this.tab): { fields: string[]; key: string }[] {
    const all =
      tab === 0
        ? hosts.map((host) => ({ key: host.alias, fields: [host.alias] }))
        : tab === 1
          ? this.tunnels.map((t) => ({
              key: t.name,
              fields: [t.name, t.host, t.reaches, `${listens(t)} ${t.destination ?? ''}`],
            }))
          : (this.listed(tab) ?? []).map((c) => ({
              key: c.id,
              fields: [c.label, c.name, c.project ?? '', c.service ?? '', c.image ?? ''],
            }));
    return all.filter((row) => match(this.filters[tab]!, row.fields));
  }

  private key(tab = this.tab): string {
    return this.visible(tab)[this.selected[tab]!]?.key ?? '';
  }

  private get host(): Host | undefined {
    return hosts.find((host) => host.alias === this.key(0));
  }

  private get tunnel(): Tunnel | undefined {
    return this.tunnels.find((tunnel) => tunnel.name === this.key(1));
  }

  private get container(): Container | undefined {
    return this.listed(this.tab)?.find((container) => container.id === this.key());
  }

  private listed(tab: number): Container[] | undefined {
    return containers[TABS[tab] as Backend]![this.target];
  }

  private move(by: number): true {
    const last = this.visible().length - 1;
    this.selected[this.tab] = Math.max(0, Math.min(last, this.selected[this.tab]! + by));
    return true;
  }

  private select(tab: number, key: string) {
    this.selected[tab] = Math.max(0, this.visible(tab).findIndex((row) => row.key === key));
  }

  private refilter(filter: string) {
    const key = this.key();
    this.filters[this.tab] = filter;
    this.select(this.tab, key);
  }

  private retarget(target: string) {
    if (target === this.target) return;
    this.target = target;
    for (const tab of [2, 3, 4]) [this.selected[tab], this.filters[tab]] = [0, ''];
  }

  private filterKey(key: string): boolean {
    const filter = this.filters[this.tab]!;
    if (key === 'Enter') this.mode = 'browse';
    else if (key === 'Escape') {
      this.refilter(this.before);
      this.mode = 'browse';
    } else if (key === 'Backspace') this.refilter(filter.slice(0, -1));
    else if ([...key].length === 1) this.refilter(filter + key);
    else return false;
    return true;
  }

  // Hosts.

  private hostKey(key: string): boolean {
    const host = this.host;
    if (key === 'a') return this.say('a opens the form that adds a host.');
    if (key === 'r') return this.say('r reads the SSH configuration again.');
    if (!host) return false;
    switch (key) {
      case 't':
        return this.test(host);
      case 'f':
        return this.forward({
          title: `Forward a port of ${host.alias}`,
          short: host.alias,
          host: host.alias,
          offers: host.ports.map(([port, loopback]) => ({
            port,
            note: loopback ? 'loopback only' : '',
            destination: `localhost:${port}`,
          })),
        });
      case 'Enter':
        this.results.delete(host.alias);
        return this.enter(`${host.user}@${host.alias}:~$ `, `Disconnected from ${host.alias}`);
      case 'n':
        return this.say(`n opens ssh ${host.alias} in a new terminal window.`);
      case 'm':
        return this.say(
          host.managed
            ? `m moves ${host.alias} back to your own SSH config, after showing the change.`
            : `m adopts ${host.alias}: it shows the change to both files and asks first.`,
        );
      case 'e':
      case 'x':
        if (!host.managed) return false;
        return this.say(
          key === 'e' ? `e opens the form that edits ${host.alias}.` : `x removes ${host.alias}, after asking.`,
        );
    }
    return false;
  }

  private test(host: Host): true {
    this.testing = host.alias;
    return this.wait(host.jump ? 900 : 600, () => {
      this.testing = '';
      const at = `${host.address}:${host.port ?? 22}`;
      const name = `${host.alias}.example.com`;
      if (host.alias === 'build') {
        if (!this.trusted) {
          this.mode = 'trust';
          return;
        }
        this.status[0] = 'build: failed — the server refused the login';
        this.results.set('build', {
          passed: false,
          lines:
            `failed — the server refused the login at ${this.clock()}\n` +
            '  user:    ci@build.example.com:22\n' +
            '  offered: ~/.ssh/id_ed25519 (agent)\n' +
            '  next:    check User and IdentityFile for build, and that the public key is in the\n' +
            "           server's authorized_keys",
        });
        return;
      }
      const passed = host.jump
        ? `authenticated as ${host.user}@${name}:22 via ${host.jump} (publickey)`
        : `authenticated as ${host.user}@${at} (publickey)`;
      this.status[0] = `${host.alias}: ${passed}`;
      this.results.set(host.alias, { passed: true, lines: `${passed} at ${this.clock()}` });
    });
  }

  private trustKey(key: string): boolean {
    if (key === 'y') {
      this.trusted = true;
      this.mode = 'browse';
      return this.test(this.host!);
    }
    if (key !== 'n' && key !== 'Escape') return false;
    this.mode = 'browse';
    this.status[0] = 'Host key not trusted';
    this.results.set('build', {
      passed: false,
      lines: `failed — host key not trusted at ${this.clock()}`,
    });
    return true;
  }

  // The shell behind Enter.

  private enter(prompt: string, back: string): true {
    this.shell = { prompt, typed: '', lines: [], back };
    return true;
  }

  private shellKey(key: string): boolean {
    const shell = this.shell!;
    if (key === 'Enter') {
      const typed = shell.typed.trim();
      shell.lines.push(shell.prompt + shell.typed);
      shell.typed = '';
      if (shell.quit ? ['', 'portico'].includes(typed) : ['exit', 'logout'].includes(typed)) {
        this.leave();
      }
    } else if (key === 'Backspace') shell.typed = shell.typed.slice(0, -1);
    else if (key === 'Escape') return this.leave();
    else if ([...key].length === 1) shell.typed += key;
    else return false;
    return true;
  }

  leave(): true {
    if (this.shell && !this.shell.quit) this.status[this.tab] = this.shell.back;
    this.shell = null;
    return true;
  }

  // Tunnels.

  private tunnelKey(key: string): boolean {
    const tunnel = this.tunnel;
    if (key === 'a') return this.say('a opens the form that adds a tunnel.');
    if (key === 'r') return this.say('r asks again which tunnels are running.');
    if (!tunnel) return false;
    const stop = `${tunnel.name} is running; stop it first (s)`;
    switch (key) {
      case 's':
        if (temporary(tunnel)) this.mode = 'remove';
        else if (tunnel.running) {
          tunnel.running = undefined;
          this.status[1] = `Stopped ${tunnel.name}`;
        } else return this.start(tunnel);
        return true;
      case 'x':
        if (temporary(tunnel)) this.mode = 'remove';
        else if (tunnel.running) this.status[1] = stop;
        else return this.say(`x removes ${tunnel.name}, after asking.`);
        return true;
      case 'e':
        if (temporary(tunnel)) return false;
        if (tunnel.running) this.status[1] = stop;
        else return this.say(`e opens the form that edits ${tunnel.name}.`);
        return true;
      case 'w':
        if (!temporary(tunnel)) return false;
        this.saveName = tunnel.name.slice(1);
        this.mode = 'save';
        return true;
      case 'y':
      case 'b':
        if (!tunnel.destination) {
          this.status[1] = `no local address to ${key === 'y' ? 'copy' : 'open'}`;
          return true;
        }
        if (key === 'b') return this.say(`b opens http://${listens(tunnel)} in your browser.`);
        this.copied = listens(tunnel);
        this.status[1] = `copied ${this.copied}`;
        return true;
    }
    return false;
  }

  private holder(tunnel: Tunnel): Tunnel | undefined {
    return this.tunnels.find((t) => t !== tunnel && t.running && t.local === tunnel.local);
  }

  private start(tunnel: Tunnel): true {
    const holder = this.holder(tunnel);
    if (holder) {
      this.status[1] = `${tunnel.name}: tunnel ${holder.name} is running on the same port; stop it first`;
      return true;
    }
    if (this.starting) {
      this.status[1] = `${this.starting} is still starting (Esc to cancel)`;
      return true;
    }
    this.starting = tunnel.name;
    return this.wait(650, () => {
      this.starting = '';
      tunnel.running = this.run();
      this.status[1] = `Started ${tunnel.name} (pid ${tunnel.running.pid})`;
    });
  }

  private removeKey(key: string): boolean {
    if (key === 'n' || key === 'Escape') this.mode = 'browse';
    else if (key === 'y' || key === 'Enter') {
      const { name } = this.tunnel!;
      this.mode = 'browse';
      this.tunnels = this.tunnels.filter((tunnel) => tunnel.name !== name);
      this.selected[1] = 0;
      this.status[1] = `Stopped and removed ${name}`;
    } else return false;
    return true;
  }

  private saveKey(key: string): boolean {
    if (key === 'Escape') this.mode = 'browse';
    else if (key === 'Backspace') this.saveName = this.saveName.slice(0, -1);
    else if (key === 'Enter') {
      const tunnel = this.tunnel!;
      const name = this.saveName;
      if (!/^[A-Za-z0-9][\w.-]*$/.test(name)) return true;
      if (this.tunnels.some((other) => other.name === name)) return true;
      this.mode = 'browse';
      tunnel.name = name;
      tunnel.running = this.run();
      this.sort();
      this.select(1, name);
      this.status[1] = `saved ${name}; restarted it (connections through it were interrupted)`;
    } else if (/^[\w.-]$/.test(key)) this.saveName += key;
    else return false;
    return true;
  }

  private sort() {
    const order = (t: Tunnel) => (temporary(t) ? `~${t.name}` : t.name);
    this.tunnels.sort((a, b) => (order(a) < order(b) ? -1 : 1));
  }

  // Containers.

  private containerKey(key: string): boolean {
    if (key === 'L') {
      this.retarget('');
      return true;
    }
    if (key === 'h') return this.say('h picks the host whose containers are listed.');
    if (key === 'r') return this.say('r lists the containers again.');
    const container = this.container;
    if (!container) return false;
    const on = this.target || 'this machine';
    const proxmox = this.tab === 4;
    switch (key) {
      case 'Enter': {
        const host = proxmox ? container.name : container.id.slice(0, 12);
        return this.enter(`root@${host}:/# `, `Shell on ${on} closed`);
      }
      case 'n':
        return this.say(`n opens the shell in ${container.label} in a new terminal window.`);
      case 'u':
        if (proxmox) return false;
        return this.say('u sets the user the shell runs as, and remembers it.');
      case 'f':
        if (!container.offers) {
          return this.say(
            this.target
              ? 'f forwards a port of the container; this copy does it on the Docker tab of web-01.'
              : 'On this machine, f shows where each port already answers.',
          );
        }
        return this.forward({
          title: `Forward a port of ${container.label.split('#')[0]} on ${on}`,
          short: container.label.split('#')[0]!,
          host: this.target,
          container: {
            reference: container.project ? `${container.project}/${container.service}#${container.label.split('#')[1] ?? 1}` : container.name,
            backend: 'docker',
            label: `${container.label.split('#')[0]} on ${on}`,
          },
          offers: container.offers.map(([port, published, address]) => ({
            port,
            note: published ? `published ${published}` : '',
            destination: `${address}:${port}`,
          })),
        });
    }
    return false;
  }

  // The forward dialog.

  private forward(
    dialog: Pick<Dialog, 'title' | 'short' | 'host' | 'offers' | 'container'>,
  ): true {
    this.dialog = {
      ...dialog,
      remote: '',
      local: '',
      localEdited: false,
      field: 'remote',
      pick: null,
      loading: true,
      starting: false,
    };
    return this.wait(450, () => {
      if (!this.dialog) return;
      this.dialog.loading = false;
      this.suggest(false);
    });
  }

  private suggestions(): Dialog['offers'] {
    const { offers, remote } = this.dialog!;
    return offers.filter((offer) => String(offer.port).startsWith(remote));
  }

  private suggest(asked: boolean) {
    const dialog = this.dialog!;
    const items = this.suggestions();
    const exact = dialog.offers.some((offer) => String(offer.port) === dialog.remote);
    dialog.pick = dialog.field === 'remote' && items.length && (asked || !exact) ? 0 : null;
  }

  /** The remote port's number here when it is free, or the next free one. */
  private freePort(port: number): number {
    if (port < 1024) port += 8000;
    while (this.tunnels.some((tunnel) => tunnel.running && tunnel.local === port)) port++;
    return port;
  }

  private follow() {
    const dialog = this.dialog!;
    if (dialog.localEdited) return;
    const port = Number(dialog.remote);
    dialog.local = port > 0 && port < 65536 ? String(this.freePort(port)) : '';
  }

  private dialogKey(key: string): boolean {
    const dialog = this.dialog!;
    if (dialog.starting) {
      if (key !== 'Escape') return false;
      dialog.starting = false;
      this.task = null;
      return true;
    }
    if (dialog.pick !== null) {
      const items = this.suggestions();
      if (key === 'ArrowUp' || key === 'ArrowDown') {
        const next = dialog.pick + (key === 'ArrowUp' ? -1 : 1);
        dialog.pick = Math.max(0, Math.min(items.length - 1, next));
        return true;
      }
      if (key === 'Enter') {
        dialog.remote = String(items[dialog.pick]!.port);
        dialog.pick = null;
        this.follow();
        return true;
      }
      if (key === 'Escape') {
        dialog.pick = null;
        return true;
      }
    }
    if (key === 'Escape') {
      this.dialog = null;
      this.task = null;
    } else if (key === 'Enter') return this.submit(dialog);
    else if (key === 'ArrowUp' || key === 'ArrowDown') {
      dialog.field = dialog.field === 'remote' ? 'local' : 'remote';
      dialog.pick = null;
    } else if (key === 'Backspace' || /^\d$/.test(key)) {
      const field = dialog.field;
      dialog[field] = key === 'Backspace' ? dialog[field].slice(0, -1) : dialog[field] + key;
      dialog.error = undefined;
      if (field === 'local') dialog.localEdited = true;
      else {
        this.follow();
        this.suggest(false);
      }
    } else return false;
    return true;
  }

  private submit(dialog: Dialog): true {
    const valid = (port: string) => Number(port) > 0 && Number(port) < 65536;
    if (!valid(dialog.remote)) {
      dialog.field = 'remote';
      dialog.error = 'Type the remote port, from 1 through 65535';
      return true;
    }
    if (dialog.local && !valid(dialog.local)) {
      dialog.field = 'local';
      dialog.error = 'The local port is from 1 through 65535';
      return true;
    }
    const remote = Number(dialog.remote);
    const local = Number(dialog.local) || this.freePort(remote);
    dialog.error = undefined;
    dialog.starting = true;
    return this.wait(700, () => {
      dialog.starting = false;
      const holder = this.tunnels.find((tunnel) => tunnel.running && tunnel.local === local);
      if (holder) {
        dialog.error = `port ${local} on 127.0.0.1 is in use by tunnel ${holder.name}`;
        return;
      }
      const base = `_${dialog.short}-${remote}`;
      let name = base;
      for (let n = 2; this.tunnels.some((t) => t.name === name); n++) name = `${base}-${n}`;
      const offer = dialog.offers.find(({ port }) => port === remote);
      const { container } = dialog;
      this.tunnels.push({
        name,
        host: dialog.host,
        reaches: container?.label ?? dialog.host,
        local,
        destination: offer?.destination ?? `localhost:${remote}`,
        container: container && `${container.reference}:${remote} (${container.backend})`,
        running: this.run(),
      });
      this.sort();
      this.dialog = null;
      this.show(1);
      this.filters[1] = '';
      this.select(1, name);
      this.status[1] = `Forwarding 127.0.0.1:${local} → ${dialog.short}:${remote} (temporary forward ${name})`;
    });
  }

  /** The line Portico answered the last key with. */
  said(): string {
    return this.shell ? this.shell.prompt : this.statusLine();
  }

  /** Selects the tunnel that listens on `port`. */
  goTo(port: number) {
    const tunnel =
      this.tunnels.find((t) => t.running && t.local === port) ??
      this.tunnels.find((t) => t.local === port);
    if (tunnel) this.select(1, tunnel.name);
  }

  /** A click on a cell: the tab or the row under it; false when there is neither. */
  click(x: number, y: number, width: number): boolean {
    if (this.shell || this.dialog || this.mode !== 'browse') return false;
    if (y === 0) {
      const bar = this.tabBar(width).map(([c]) => c).join('');
      const tab = bar.slice(0, Math.max(0, x)).split('│').length - 1;
      this.show(tab);
      return true;
    }
    if (this.tab > 1) return false;
    const row = y - 2;
    const inside = x < width * (this.tab === 0 ? 0.35 : 0.5);
    if (!inside || row < 0 || row >= this.visible().length) return false;
    this.selected[this.tab] = row;
    return true;
  }

  /** The keys worth offering as buttons now, for a visitor without a keyboard. */
  keys(): [key: string, label: string][] {
    const move: [string, string][] = [
      ['ArrowUp', '↑'],
      ['ArrowDown', '↓'],
    ];
    if (this.shell) return [this.shell.quit ? ['portico', 'portico'] : ['exit', 'exit']];
    if (this.dialog?.starting) return [['Escape', 'Esc cancel']];
    if (this.dialog) {
      return this.dialog.pick === null
        ? [['Enter', 'Enter forward'], ['Escape', 'Esc cancel']]
        : [...move, ['Enter', 'Enter pick'], ['Escape', 'Esc close']];
    }
    if (this.mode === 'filter') {
      return [
        ...[...(this.tab === 0 ? 'prdbwe' : this.tab === 1 ? 'dbgrsk' : 'apiweb')].map(
          (letter): [string, string] => [letter, letter],
        ),
        ['Backspace', '⌫'],
        ['Enter', 'Enter apply'],
        ['Escape', 'Esc cancel'],
      ];
    }
    if (this.mode === 'trust') return [['y', 'y trust'], ['n', 'n keep it untrusted']];
    if (this.mode === 'remove') return [['y', 'y stop and remove'], ['n', 'n cancel']];
    if (this.mode === 'save') return [['Enter', 'Enter save'], ['Escape', 'Esc cancel']];
    const tabs: [string, string][] = [['1', '1 Hosts'], ['2', '2 Tunnels'], ['3', '3 Docker']];
    const own: [string, string][] =
      this.tab === 0
        ? [['t', 't test'], ['Enter', 'Enter connect'], ['f', 'f forward'], ['c', 'c containers']]
        : this.tab === 1
          ? [['s', this.tunnel?.running ? 's stop' : 's start']]
          : this.container
            ? [['Enter', 'Enter shell'], ['f', 'f forward']]
            : [];
    const clear: [string, string][] = this.filters[this.tab] ? [['Escape', 'Esc clear']] : [];
    return [...move, ['/', '/ filter'], ...clear, ...own, ...tabs.filter(([, l]) => !l.endsWith(TABS[this.tab]!))];
  }

  // Drawing.

  screen(width: number, height: number): Line[] {
    const grid = new Grid(width, height);
    if (this.shell) {
      const { lines, prompt, typed } = this.shell;
      const all = [...lines.map((row) => text(row)), line(prompt, typed, text(' ', 'r'))];
      all.slice(-height).forEach((row, y) => grid.put(0, y, row));
      return grid.rows;
    }
    grid.put(1, 0, this.tabBar(width));
    const footer = this.footer();
    const footerHeight = Math.ceil([...footer].length / width);
    const footerLines = wrap(text(footer), width, true).slice(0, footerHeight);
    footerLines.forEach((row, i) => grid.put(0, height - footerHeight + i, row));
    const status = this.statusLine();
    if (status) grid.put(0, height - footerHeight - 1, text(status));
    const bottom = height - footerHeight - (status ? 1 : 0);
    if (this.tab === 0) this.drawHosts(grid, bottom);
    else if (this.tab === 1) this.drawTunnels(grid, bottom);
    else this.drawContainers(grid, bottom);
    if (this.dialog) this.drawDialog(grid, this.dialog);
    return grid.rows;
  }

  private tabBar(width: number): Line {
    const bar = (short: boolean) =>
      TABS.flatMap((name, i) => {
        const active = i === this.tab;
        const label = short && !active ? `${i + 1}` : `${i + 1} ${name}`;
        return line(i ? ' │ ' : '', text(label, active ? 'br' : ''));
      });
    const full = bar(false);
    return full.length < width ? full : bar(true);
  }

  private statusLine(): string {
    if (this.status[this.tab]) return this.status[this.tab]!;
    if (this.tab === 0 && this.testing) return `Testing ${this.testing}… (Esc to cancel)`;
    if (this.tab === 1 && this.starting) return `Starting ${this.starting}… (Esc to cancel)`;
    return '';
  }

  footer(): string {
    const clear = this.filters[this.tab] ? '  Esc clear filter' : '';
    const end = 'Tab/1-5 tabs  , settings  q quit';
    if (this.mode === 'filter') return 'type to filter  ←→ move  Enter apply  Esc cancel';
    if (this.mode === 'trust') return 'y trust and test again  n/Esc keep it untrusted';
    if (this.mode === 'remove') return 'y stop and remove  n cancel';
    if (this.mode === 'save') return 'type a name  Enter save  Esc cancel';
    if (this.tab === 0) {
      const host = this.host;
      if (!host) return `/ filter${clear}  a add  r refresh  ${end}`;
      const output = this.results.get(host.alias)?.lines.includes('refused') ? 'o ssh output  ' : '';
      const own = host.managed ? 'm export  e edit  x remove' : 'm adopt';
      return `↑↓ move  / filter${clear}  a add  ${own}  r refresh  ${output}t test  Enter connect  n new terminal  f forward  c containers  ${end}`;
    }
    if (this.tab === 1) {
      const tunnel = this.tunnel;
      const toggle = tunnel ? (tunnel.running ? 's stop  ' : 's start  ') : '';
      const edit = tunnel && temporary(tunnel) ? 'w save' : 'e edit';
      const address = tunnel?.destination ? 'y copy  b open  ' : '';
      return `↑↓ move  / filter  ${toggle}a add  ${edit}  x remove  ${address}r refresh  ${end}`;
    }
    const own = this.container ? `${this.tab === 4 ? '' : '  u user'}  f forward` : '';
    return `↑↓ choose  / filter${clear}  Enter shell  n new terminal${own}  h target  L this machine  r refresh  ${end}`;
  }

  private title(name: string): Line {
    return line(
      `${name} /`,
      this.filters[this.tab]!,
      text(this.mode === 'filter' ? ' ' : '', 'r'),
    );
  }

  /** A list row, reversed across the pane when it is the selected one. */
  private row(cells: Line, index: number, width: number): Line {
    if (index !== this.selected[this.tab]) return cells;
    const pad = Math.max(0, width - cells.length);
    return [...cells, ...text(' '.repeat(pad))].map(([c, style]) => [c, `${style}r`]);
  }

  private drawHosts(grid: Grid, bottom: number) {
    const left = Math.round(grid.width * 0.35);
    const list = this.visible().map(({ key }, i) => {
      const host = hosts.find(({ alias }) => alias === key)!;
      const result = this.results.get(key);
      const cells = line(
        result ? (result.passed ? '✓ ' : '✗ ') : '  ',
        highlight(key, match(this.filters[0]!, [key])?.[0]),
        host.managed ? '  managed' : '  external',
      );
      return this.row(cells, i, left - 2);
    });
    grid.pane(0, 1, left, bottom - 1, this.title('Hosts'), list);
    const room = grid.width - left - 2;
    const trust = this.mode === 'trust';
    const right = (trust ? rows(
      `build.example.com presents an ED25519 key with fingerprint\n${FINGERPRINT}\n` +
        "Compare it with the fingerprint from the server's administrator or console.\n\n" +
        'Trust it and test again? y/N',
    ) : rows(this.hostDetails())).flatMap((row) => wrap(row, room));
    grid.pane(left, 1, room + 2, bottom - 1, text(trust ? 'Trust host key' : 'Details'), right);
  }

  private hostDetails(): string {
    const host = this.host;
    if (!host) return 'No host selected';
    const result = this.results.get(host.alias);
    const key = '~/.ssh/id_ed25519  ✓ in agent  deploy@workstation';
    return [
      `Ownership: ${host.managed ? 'managed' : 'external'}`,
      `Source: /home/deploy/.ssh/${host.managed ? 'portico/' : ''}config`,
      '',
      `HostName     ${host.alias}.example.com`,
      `User         ${host.user}`,
      `Port         ${host.port ?? 22}`,
      `ProxyJump    ${host.jump ?? '—'}`,
      '',
      'Agent        SSH agent · 1 key  /run/user/1000/ssh-agent.sock',
      ...(host.identity
        ? [`IdentityFile ${key}`]
        : [`Identity     ${key}`, '             other OpenSSH defaults: none present']),
      'Also offered none',
      ...(result ? ['', `Connection test: ${result.lines}`] : []),
    ].join('\n');
  }

  private state(tunnel: Tunnel): Line {
    if (this.starting === tunnel.name) return text('starting…', 'c');
    if (tunnel.running) return text('running', 'g');
    return this.holder(tunnel) ? text('port-in-use', 'y') : text('stopped', 'd');
  }

  private drawTunnels(grid: Grid, bottom: number) {
    const left = grid.width / 2;
    const shown = this.visible().map(({ key }) => this.tunnels.find(({ name }) => name === key)!);
    const name = (t: Tunnel) => t.name.length + (temporary(t) ? 10 : 0);
    const widest = (size: (t: Tunnel) => number) => Math.max(0, ...shown.map(size));
    const [w0, w1, w2] = [
      widest(name),
      widest((t) => t.reaches.length),
      widest((t) => listens(t).length),
    ];
    const list = shown.map((t, i) =>
      this.row(
        line(
          highlight(t.name, match(this.filters[1]!, [t.name])?.[0]),
          temporary(t) ? line(' ', text('temporary', 'd')) : '',
          ' '.repeat(w0 - name(t) + 2),
          t.reaches.padEnd(w1 + 2),
          listens(t).padEnd(w2 + 2),
          this.state(t),
        ),
        i,
        left - 2,
      ),
    );
    const running = this.open.length ? ' running tunnels keep running after q ' : undefined;
    grid.pane(0, 1, left, bottom - 1, this.title('Tunnels'), list, running);
    const tunnel = this.tunnel;
    const [title, lines] =
      this.mode === 'remove'
        ? ['Stop forward', rows(`Stop and remove ${tunnel!.name}? (y/n)`)]
        : this.mode === 'save'
          ? [
              'Save forward',
              [
                ...rows(`Save ${tunnel!.name} as a tunnel.\n`),
                line('> Name: ', this.saveName, text(' ', 'r')),
              ],
            ]
          : ['Details', this.tunnelDetails(tunnel)];
    const wrapped = lines.flatMap((row) => wrap(row, left - 2));
    grid.pane(left, 1, left, bottom - 1, text(title), wrapped);
  }

  private tunnelDetails(tunnel?: Tunnel): Line[] {
    if (!tunnel) {
      return rows(
        'A tunnel is one forward through a host, started on demand as an ssh process that keeps running after Portico exits.',
      );
    }
    const holder = this.holder(tunnel);
    const detail = tunnel.running
      ? ` — pid ${tunnel.running.pid}, since ${tunnel.running.since}`
      : holder
        ? ` — 127.0.0.1:${tunnel.local} is used by tunnel ${holder.name}`
        : '';
    const flag = tunnel.destination
      ? `-L 127.0.0.1:${tunnel.local}:${tunnel.destination}`
      : `-D ${tunnel.local}`;
    const kind = tunnel.destination ? 'local' : 'dynamic';
    const forward = tunnel.container ? `127.0.0.1:${tunnel.local} → ${tunnel.container}` : flag;
    return [
      text(`Name:    ${tunnel.name}${temporary(tunnel) ? ' (temporary)' : ''}`),
      text(`Reaches: ${tunnel.reaches}`),
      text(`Host:    ${tunnel.host}`),
      text(`Forward: ${kind} ${forward}`),
      line('Status:  ', this.starting === tunnel.name ? text('stopped', 'd') : this.state(tunnel), detail),
      text(
        'Command: ssh -f -N -o ExitOnForwardFailure=yes -o BatchMode=yes -o ControlMaster=no ' +
          `-o ControlPath=none -o RemoteCommand=none ${tunnel.container ? '-o LogLevel=DEBUG1 ' : ''}` +
          `-E /run/user/1000/portico/tunnels/${tunnel.name}.log ${flag} -- ${tunnel.host}`,
      ),
    ];
  }

  private drawContainers(grid: Grid, bottom: number) {
    const backend = TABS[this.tab] as Backend;
    const left = grid.width / 2;
    grid.put(
      0,
      1,
      line(`Target: ${this.target || 'this machine'}`, text('   h change  L this machine', 'd')),
    );
    const lines = this.containerLines(backend, left - 2);
    grid.pane(0, 2, left, bottom - 2, this.title(backend), lines);
    const container = this.container;
    const user = this.tab === 4 ? 'root (Proxmox)' : 'image default';
    const details = container
      ? Object.entries({
          name: container.name,
          id: container.id,
          image: container.image,
          status: container.status,
          ports: container.ports,
          project: container.project,
          service: container.service,
          'working dir': container.dir,
          networks: container.networks,
          user,
        }).flatMap(([label, value]) => (value ? [text(`${label}: ${value}`)] : []))
      : [];
    const wrapped = details.flatMap((row) => wrap(row, left - 2));
    grid.pane(left, 2, left, bottom - 2, text('Container'), wrapped);
  }

  private containerLines(backend: Backend, width: number): Line[] {
    const on = this.target || 'this machine';
    const all = this.listed(this.tab);
    const user =
      backend === 'Proxmox' && all
        ? text('user: root (Proxmox)')
        : line('user: ', text('image default', 'd'));
    if (!all) {
      const missing =
        backend === 'Proxmox'
          ? `pct is not available on ${on}: it is not a Proxmox VE node.`
          : `${backend} is not installed on ${on}, or it is not on the PATH of a non-interactive shell there.\n` +
            `Install ${backend} from the distribution's packages, then list again.`;
      return [...rows(missing).flatMap((row) => wrap(row, width)), user];
    }
    const lines: Line[] = [];
    let group: string | null = null;
    this.visible().forEach(({ key, fields }, i) => {
      const container = all.find(({ id }) => id === key)!;
      const heading = container.project ?? (backend === 'Proxmox' ? 'Proxmox containers' : 'Other');
      if (heading !== group) lines.push(text((group = heading), 'b'));
      lines.push(
        line(
          i === this.selected[this.tab] ? '> ' : '  ',
          highlight(container.label, match(this.filters[this.tab]!, fields)?.[0]),
          '  ',
          text(container.status, 'd'),
        ),
      );
    });
    if (!lines.length) lines.push(text(`No containers match "${this.filters[this.tab]}".`));
    return [...lines, user];
  }

  private drawDialog(grid: Grid, dialog: Dialog) {
    const width = Math.min(grid.width, 64);
    const lines: Line[] = [];
    for (const field of ['remote', 'local'] as const) {
      const focused = dialog.field === field && !dialog.starting;
      const label = field === 'remote' ? 'Remote port' : 'Local port';
      lines.push(
        line(`${focused ? '>' : ' '} ${label}: `, dialog[field], text(focused ? ' ' : '', 'r')),
      );
      if (field === 'remote' && dialog.pick !== null) {
        const items = this.suggestions().map(({ port, note }) => (note ? `${port}  ${note}` : `${port}`));
        const column = Math.max(...items.map((item) => item.length));
        const indent = ' '.repeat(15);
        lines.push(text(`${indent}┌${'─'.repeat(column + 3)}┐`));
        items.forEach((item, i) => {
          const on = i === dialog.pick;
          const cell = `${on ? '>' : ' '} ${item.padEnd(column)} `;
          lines.push(line(`${indent}│`, text(cell, on ? 'r' : ''), '│'));
        });
        lines.push(text(`${indent}└${'─'.repeat(column + 3)}┘`));
      }
    }
    lines.push([]);
    if (dialog.loading) lines.push(text('Looking for listening ports… (type a port meanwhile)', 'd'));
    else if (!dialog.offers.length) lines.push(text('No listening port found; type one'));
    if (dialog.starting) lines.push(text('Starting the forward… (Esc to cancel)'));
    if (dialog.error) lines.push(...wrap(text(dialog.error, 'e'), width - 2));
    lines.push([]);
    const footer = dialog.starting
      ? 'Esc cancel the start'
      : dialog.pick !== null
        ? '↑↓ choose  Enter pick  Esc close'
        : 'Tab field  Ctrl+Space suggest  Enter forward  Esc cancel';
    // The dialog's own wrapping keeps one space between words, but only once it has to wrap.
    const wraps = footer.length > width - 2;
    lines.push(...wrap(text(wraps ? footer.replace(/ +/g, ' ') : footer, 'd'), width - 2));
    const height = lines.length + 2;
    const x = Math.floor((grid.width - width) / 2);
    grid.pane(x, 1 + Math.floor((grid.height - 1 - height) / 2), width, height, text(dialog.title), lines);
  }
}
