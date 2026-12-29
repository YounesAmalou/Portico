# Project Website Implementation Plan

**Goal:** A landing page and the user documentation for Portico as a static Astro site in `site/`, built, checked and deployed from CI.

**Architecture:** Astro 7 with content collections and no UI framework. One stylesheet of tokens shared by the landing page and the docs. The playable terminal is a pure TypeScript model (`update`, `render`) used at build time and in the browser. Pagefind indexes the output.

**Tech Stack:** Astro, TypeScript (strict), Pagefind, `@astrojs/sitemap`; Bun as package manager, runtime and test runner.

**Spec:** `docs/superpowers/specs/2026-12-29-project-website-design.md`

## Global Constraints

- Nothing invented; no unpublished install channel; no real host, user, key or address.
- No third-party requests at runtime.
- Every internal URL goes through the base path.
- Keep `ci.yml` edits minimal: a parallel session changes the same file.
- Conventional Commits, no AI attribution.

## Review Focus

1. The terminal model matches the binary's screens character for character. → `site/tests/tui.test.ts`.
2. A flag that does not exist cannot appear in the docs. → `site/scripts/check.ts`, `tests/docs.rs`.
3. A `site/`-only change runs no Rust, macOS or Windows job; an edited help snapshot still runs the doc guards. → `ci.yml` `changes` job.
4. The published crate does not contain `site/`. → `tests/package.rs`, `Cargo.toml`.
5. The site works under `/Portico/` and at a domain root. → build with and without `COOLIFY_FQDN`.

## Tasks

- [x] Capture reference screens from the real binary in a sandbox.
- [x] Tokens, fonts, layout shell, theme switch.
- [x] Terminal model, its tests, and its keyboard and touch controls.
- [x] Landing page.
- [x] Docs content, navigation, contents, search, copy buttons, previous and next.
- [x] CLI help snapshot, its Rust guard, and the site checker.
- [x] Titles, descriptions, canonical URLs, sitemap, Open Graph image, favicon, 404.
- [x] Workflow, `ci.yml` filter, `Cargo.toml` exclude, Dependabot, `CONTRIBUTING.md`, `ROADMAP.md`.
- [x] Browser review at 375, 768, 1280 and 1920 px in both themes; keyboard, reduced motion, no JavaScript; Lighthouse.
