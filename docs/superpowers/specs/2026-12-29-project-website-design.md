# Project Website Design

**Status:** Implemented; waits for the maintainer to deploy it

## Purpose

Portico has no website. Its only user documentation is a README of more than 600 lines, which is a poor first impression and a poor manual. This slice implements the "Project website and documentation" item of `ROADMAP.md`: a static site in `site/`, built with Astro and checked in CI, with a landing page and the user documentation on separate pages.

The reader is a developer or sysadmin who lives in a terminal. Within seconds they should know what Portico does, see that OpenSSH stays in charge, and be able to install it.

## Goals

- A landing page whose centrepiece is Portico's own interface, which the visitor can operate from the keyboard.
- The user documentation, reorganised by what a reader wants to do, with search, navigation and working anchors on a static host.
- Commands and flags in the documentation that cannot drift from the binary unnoticed.
- One setting to move from `younesamalou.github.io/Portico/` to a custom domain.
- WCAG 2.2 AA, full keyboard use, a designed reduced-motion mode, and all content readable without JavaScript.

## Non-goals

- Trimming the README. Several guards in `tests/docs.rs` require its full text, the packages and the crate ship it as their offline manual, and crates.io renders it. It stays whole and gains no link until the site is live.
- Versioned documentation, a blog, analytics, translations.
- Publishing: creating the application on the host is left to the maintainer.

## Anti-goals

- A page that could belong to another tool.
- Anything invented: testimonials, numbers, or a feature or message the binary does not have.
- An install command that does not work today. Homebrew, winget and the AUR are not published, so they are absent.

## The idea

A portico is a row of columns holding up a lintel, with doors behind them. Portico's icon draws exactly that, with one door lit. On this site **the lit door in Portico's own mark becomes the thing that shows what is open**:

- The first screen is a portico. The terminal stands in the wide bay, and the narrow bays beside it are the local ports of the demo's saved tunnels. Start a tunnel in the terminal and its door opens and throws light across the floor; stop it and the door closes.
- Below, structure is post and lintel: a heavy slab carries a heading, and solid columns, not hairlines or cards, divide what stands under it.
- A container shell is drawn as an enfilade: a door within a door within a door.
- The accent colour is lamplight. It only marks what is open, current or the primary action.
- Light and dark are day and night at the same building. By day the columns cast hard shadows; at night they do not, and the doors do the lighting.

The competitor test: another SSH manager could not use this sentence, because it comes from Portico's name and icon.

## Visual system

- **Type.** Commissioner, one variable family in two voices. Headings use its flared cut (`FLAR` and `VOLM` at 100), whose spreading stroke ends come from inscriptions cut in stone; text uses the plain cut. Terminal and code use Iosevka: at half an em per character it fits a real 120-column Portico at 16 px, and it draws the box characters. Both are under the SIL Open Font License, subset and self-hosted.
- **Colour.** Chalk, viridian and lamplight, defined once as custom properties. The icon keeps its geometry; its colours follow the site here only, and `packaging/desktop/portico.svg` is unchanged.
- **Form.** Flat fills, square corners, no gradients, no shadows other than the drawn ones, no hairlines.
- **Motion.** Doors open (a leaf slides, light extends), letters that match a filter light up, a beam joins two ports. The doors, the beam, the panel and the footer's name follow the scroll, both ways, where the browser has scroll-driven animations; elsewhere they play once when they come into view. Text rises a few pixels, line by line. A theme change crosses the page as dusk from above or sunrise from below, and the lit bar of the docs sidebar slides to the page you open. Transform and opacity only, plus the clip of the theme change. With reduced motion each of these is a cut to its finished state, and nothing is hidden waiting for an animation.

Decisions taken along the way: monospace is only for terminal output and code; the interface takes the place of photographs; the Install section is one field of lamplight, so the page itself ends as an open door.

## The playable terminal

`site/src/tui/` holds a small TypeScript model of the TUI: tabs, moving, filtering, testing a connection, connecting, containers on a host, quick forwards, starting and stopping tunnels. It renders a grid of styled characters, the same function at build time (so the page shows the interface without JavaScript) and in the browser. The demo has three saved tunnels (db, grafana, socks) behind four doors, and is drawn at the terminal sizes that fit the screen: 48 to 120 columns.

It is a copy, so it must be proven. `site/tests/fixtures/` holds screens captured from the real binary running in a sandbox with made-up hosts (`example.com` names), and `site/tests/tui.test.ts` drives the model with the same keys and compares every character. Keys the copy does not cover say so under the terminal instead of pretending.

The terminal takes keys only while it has focus. `Tab` belongs to the page there, so the terminal is never a keyboard trap; the number keys switch tabs.

## Documentation

Markdown in `site/src/content/docs/`, rendered by a small layout of this site rather than Starlight, which would have to be restyled completely. `docs/json-output.md` stays the single source for the JSON reference and is rendered from there.

Drift is caught in two steps:

1. `site/src/data/cli-help.txt` is a snapshot of `--help` for every command. `tests/docs.rs` compares it with the binary, so a changed flag fails CI until it is written again with `PORTICO_BLESS=1 cargo test --test docs`. The CLI reference page is rendered from it; the descriptions `--help` leaves empty are filled in by `site/src/data/cli.ts`.
2. `site/scripts/check.ts` reads every `portico …` command in the built pages and fails on a subcommand or flag the snapshot does not have. It also checks internal links, anchors and the base path.

Search is Pagefind, which builds a static index after the build and is loaded only when search is opened.

## Hosting

The address is the host's `COOLIFY_FQDN` (its first domain, without scheme or port), or else `SITE_URL` in `site/astro.config.ts`; origin and base path are derived from it. `.github/workflows/site.yml` builds and checks on pull requests that touch the site, `docs/json-output.md` or `Cargo.toml` (the install commands carry its version). It has read access only and publishes nothing. A change only to `site/` skips the Rust, macOS and Windows jobs of `ci.yml`.

`site/Dockerfile` is what gets deployed: Bun builds the pages, and `site/server.ts` serves them from memory at the root of a domain. Coolify builds it from the repository root and passes `COOLIFY_FQDN` itself; the build stops without it, so a site with the wrong canonical address cannot go out. Compression and TLS are left to the proxy in front.

## Risks

- The terminal copy can fall behind the real TUI. The fixtures record which version they came from; recapturing is manual.
- The documentation and the README now both describe behaviour. Commands and flags are checked, prose is not. Trimming the README once the site is live is the follow-up.
