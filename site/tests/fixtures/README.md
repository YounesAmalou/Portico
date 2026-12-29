# Screens of the real Portico

What Portico 0.9.0 drew in a terminal of 120×26 (`wide-*`), 56×32 (`narrow-*`) and 48×28
(`phone-*`), captured with `tmux capture-pane -e` in a sandbox: made-up hosts on `example.com` and
203.0.113.0/24, a throwaway key and a local `sshd`. `tests/tui.test.ts` presses the keys of
`scenario.txt` and `hosts-scenario.txt` in the site's copy of the interface and compares every
screen with these.

Each line of a scenario is a screen's name followed by the keys pressed since the screen before it.
When the interface changes, capture the screens again and change `src/tui/` until the test passes.
