// The ways to install that work today: the files of the GitHub release and the crate. Homebrew,
// winget and the AUR join this list once their packages are published.

import { REPOSITORY, VERSION as v } from '../site.ts';

// shortcut: a release commit deploys the site some minutes before its files are attached; if that
// matters, read the version of the latest release instead.
const release = `${REPOSITORY}/releases/download/v${v}`;

const tarball = (target: string, install: string) =>
  `curl -L ${release}/portico-v${v}-${target}.tar.gz | tar -xz\n${install.replaceAll('DIR', `portico-v${v}-${target}`)}`;
const local = 'install -Dm755 DIR/portico ~/.local/bin/portico';
const system = 'sudo mkdir -p /usr/local/bin\nsudo install -m 755 DIR/portico /usr/local/bin/portico';
const file = (name: string, command: string) => `curl -LO ${release}/${name}\n${command} ./${name}`;
const zip = (target: string) =>
  `curl.exe -LO ${release}/portico-v${v}-${target}.zip\nExpand-Archive portico-v${v}-${target}.zip "$env:LOCALAPPDATA\\Programs\\Portico"`;

type Way = { id: string; name: string; x64: string; arm64: string; note: string };

export const ways: Way[] = [
  {
    id: 'cargo',
    name: 'Cargo',
    x64: 'cargo install portico-ssh',
    arm64: 'cargo install portico-ssh',
    note: 'Builds the portico binary from crates.io. Needs Rust 1.88 or newer.',
  },
  {
    id: 'debian',
    name: 'Debian, Ubuntu',
    x64: file(`portico_${v}-1_amd64.deb`, 'sudo apt install'),
    arm64: file(`portico_${v}-1_arm64.deb`, 'sudo apt install'),
    note: 'The package needs only the OpenSSH client.',
  },
  {
    id: 'fedora',
    name: 'Fedora, RHEL',
    x64: file(`portico-${v}-1.x86_64.rpm`, 'sudo dnf install'),
    arm64: file(`portico-${v}-1.aarch64.rpm`, 'sudo dnf install'),
    note: 'The package needs only the OpenSSH client.',
  },
  {
    id: 'arch',
    name: 'Arch Linux',
    x64: file(`portico-${v}-1-x86_64.pkg.tar.zst`, 'sudo pacman -U'),
    arm64: tarball('aarch64-unknown-linux-musl', local),
    note: 'The release has a pacman package for x86_64. On ARM, use the static binary.',
  },
  {
    id: 'linux',
    name: 'Other Linux',
    x64: tarball('x86_64-unknown-linux-musl', local),
    arm64: tarball('aarch64-unknown-linux-musl', local),
    note: 'A static binary that runs on any distribution. ~/.local/bin has to be on your PATH.',
  },
  {
    id: 'macos',
    name: 'macOS',
    x64: tarball('x86_64-apple-darwin', system),
    arm64: tarball('aarch64-apple-darwin', system),
    note: 'The binary is not notarized. A copy downloaded with a browser needs xattr -d com.apple.quarantine portico first; one downloaded with curl does not.',
  },
  {
    id: 'windows',
    name: 'Windows',
    x64: zip('x86_64-pc-windows-msvc'),
    arm64: zip('aarch64-pc-windows-msvc'),
    note: 'For PowerShell. Then add that folder to your PATH. The binary is not code-signed, so SmartScreen may warn about it.',
  },
];
