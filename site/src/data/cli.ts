// Reads `cli-help.txt`, the snapshot of every command's `--help` that `tests/docs.rs` keeps equal
// to what the binary prints.

export type Option = { term: string; detail: string };
export type Command = {
  name: string;
  about: string;
  usage: string;
  commands: Option[];
  arguments: Option[];
  options: Option[];
};

/** What `--help` leaves without a description, or describes for Portico's own use. */
const missing: Record<string, string> = {
  init: 'Set up the managed config and add its `Include` line to `~/.ssh/config`, after a preview',
  hosts: 'List managed and external hosts',
  show: 'Show a host’s effective configuration and its identities',
  add: 'Add a managed host',
  edit: 'Change the fields you name of a managed host',
  remove: 'Remove a managed host',
  connect: 'Connect with OpenSSH',
  test: 'Check that logging in works, without opening a shell',
  containers: 'List running containers, on this machine or on a host',
  shell: 'Open a shell in a container',
  '[ALIAS]': 'The host; without it, choose one',
  '<ALIAS>': 'The new host’s alias',
  '[ALIASES]...': 'The hosts to move; without any, choose them in a checklist',
  '[CONTAINER]': 'The container: its name, `project/service`, a service or an ID; without it, choose one',
  '[NAME]': 'The tunnel; without it, choose one',
  '<NAME>': 'The new tunnel’s name',
  '[NAMES]...': 'The tunnels; without any, choose one',
  '--yes': 'Do not ask',
  '--all': 'All of them',
  '--force': 'Do not ask',
  '--new-terminal': 'Open it in a new terminal window',
  '--hostname': 'Name or address to connect to',
  '--user': 'User to log in as',
  '--port': 'Port, when it is not 22',
  '--identity': 'Identity file',
  '--jump': 'Jump host: `[user@]host[:port]` or an alias, several separated by commas',
  '--alias': 'Rename the host',
  '--unset': 'Clear a field: `user`, `port`, `identity` or `jump`; can be repeated',
  '--accept-host-key': 'Trust the host’s unknown key only if this is its fingerprint',
  '--name': 'Rename the tunnel',
  '--on': 'Send the tunnel through this host',
};

function section(help: string, title: string): Option[] {
  const body = new RegExp(`^${title}:\\n((?: .*\\n?)+)`, 'm').exec(help)?.[1] ?? '';
  return body
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => {
      const [term, detail = ''] = line.trim().split(/ {2,}(.*)/s);
      const flag = /--[a-z-]+/.exec(term!)?.[0];
      return {
        term: term!,
        detail:
          (detail || missing[flag ?? term!] || '')
            .replace(' (see docs/json-output.md)', '')
            .replace('; with --hold, the backend of the given ID (Docker by default)', ''),
      };
    })
    .filter(({ term }) => term !== 'help' && !term.startsWith('-h,'));
}

export function commands(snapshot: string): Command[] {
  return snapshot
    .split(/^\$ /m)
    .filter(Boolean)
    .map((entry) => {
      const [line, ...rest] = entry.split('\n');
      const help = rest.join('\n');
      const name = line!.replace(' --help', '');
      const about = help.startsWith('Usage:') ? '' : help.split('\n')[0]!;
      return {
        name,
        about: about || missing[name.replace('portico ', '')] || '',
        usage: /^Usage: (.*(?:\n {7}.*)*)/m.exec(help)![1]!.replaceAll(/\n +/g, '\n'),
        commands: section(help, 'Commands'),
        arguments: section(help, 'Arguments'),
        options: section(help, 'Options'),
      };
    });
}
