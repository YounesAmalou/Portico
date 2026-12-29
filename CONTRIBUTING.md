# Contributing

Thanks for helping improve Portico.

## Development checks

```sh
cargo fmt --check
cargo clippy --all-targets --all-features -- -D warnings
cargo test --all-targets
scripts/ci-checks.sh e2e
scripts/ci-checks.sh desktop
scripts/ci-checks.sh tray
```

The tests use temporary SSH homes and never connect to remote machines. `scripts/ci-checks.sh e2e` runs the end-to-end suite (`tests/e2e.rs`, ignored by a plain `cargo test`): the real binary, through a real pseudo-terminal where a terminal is involved, against a throwaway `sshd` that each test starts on `127.0.0.1` as the current user, so it needs OpenSSH's server (`/usr/bin/sshd`) installed. The terminal tests need OpenSSH installed (they drive a pseudo-terminal through the `portable-pty` crate, ConPTY on Windows), and on Linux and macOS also `python3` and `stty`, and the suite must run as a regular user: several tests prove that Portico refuses unreadable or unwritable SSH files, which root can always access. `scripts/ci-checks.sh desktop` checks the desktop panel and needs `qt6-declarative` and `quickshell`. `scripts/ci-checks.sh tray` checks the macOS and Windows tray app (`desktop/tray/`, its own Cargo project): `cargo fmt --check`, `cargo clippy` and `cargo test` there, including its model tests against the golden files in `tests/fixtures/json/`; the menu and event loop it cannot build on Linux are checked by the macOS and Windows jobs below. It needs nothing beyond Rust. `scripts/build-tray.sh <version> <target> <directory>` builds and packages the app for one target and prints the archive's path; `portico desktop install --from <archive>` installs it. `scripts/ci-container.sh <check>` runs a CI check as an unprivileged user from inside a root container. Continuous integration runs these same checks, plus `cargo audit`, `cargo deny`, a minimum-Rust-version check and `cargo package`.

## Website

`site/` holds the website: the landing page and the user documentation, built with [Astro](https://astro.build) into static files. It is not part of the published crate. It needs [Bun](https://bun.sh) and nothing else; `site/bunfig.toml` makes Astro and its type checker run on it too:

```sh
cd site
bun install
bun run dev                     # http://localhost:4321/Portico/
bun run test                    # the playable terminal against screens captured from the real TUI
bun run build && bun run check  # types, links, anchors, and every command shown
```

- Search needs the index that `bun run build` makes: `bun run build && bun run preview` shows it, `bun run dev` does not.
- The documentation pages are in `site/src/content/docs/`. The README still holds the same documentation, so a change to one belongs in the other until the README becomes the short entry point (see the roadmap). `docs/json-output.md` is rendered from where it is.
- The command reference is rendered from `site/src/data/cli-help.txt`. A test compares it with the binary; after changing the command line, run `PORTICO_BLESS=1 cargo test --test docs` on Linux and commit the file.
- The terminal on the landing page is `site/src/tui/`, a small copy of the TUI's screens with made-up hosts. When a screen changes, capture it again as `site/tests/fixtures/README.md` describes.
- The address is the domain in `COOLIFY_FQDN` when the host sets it, otherwise `SITE_URL` in `site/astro.config.ts`.
- `site/Dockerfile` builds the site and serves it with Bun (`site/server.ts`), at the root of a domain. Build it from the repository root: `docker build -f site/Dockerfile --build-arg COOLIFY_FQDN=portico.example .`

## Continuous integration and releases

Five workflows live in `.github/workflows/`:

| Workflow | File | Runs when |
|---|---|---|
| CI | `ci.yml` | on every pull request, on every push to `main`, once a day, and when called by the release workflow |
| Release PR | `release-plz.yml` | on every push to `main` that changes more than `site/` |
| Pull request title | `pr-title.yml` | when a pull request is opened or its title changes |
| Release | `release.yml` | on pushing a `vX.Y.Z` tag, and on a manual run |
| Site | `site.yml` | when `site/`, `docs/json-output.md`, `Cargo.toml` or the workflow itself changes, on a pull request and on a push to `main` |

CI runs the eight jobs (`fmt`, `clippy`, `test`, `e2e`, `msrv`, `audit`, `deny`, `package`) in an Arch Linux container, as an unprivileged user, and `macos` runs `clippy`, `test` and `e2e` on an Apple silicon macOS runner as its own user, against macOS's OpenSSH (`/usr/sbin/sshd`), as three parallel jobs (`macos (clippy)`, `macos (test)`, `macos (e2e)`) so one failing never hides another. `windows` does the same on a Windows x64 runner as its own user (`windows (clippy)`, `windows (test)`, `windows (e2e)`), running `scripts/ci-checks.sh` in Git for Windows' `bash`, whose `sh` also runs the tests' shell-script fakes, and the end-to-end suite against Windows' own OpenSSH server (`C:\Windows\System32\OpenSSH\sshd.exe`), whose optional capability the `e2e` job adds first when the runner lacks it. A pull request, a merge to `main` and a release all go through the same checks, so a green pull request is what a release will see. A first `changes` job decides which checks a change needs, and a job with nothing to check is skipped, which still counts as passing: a change that touches only Markdown files or `docs/` runs just the doc guards (`cargo test --test docs`), a change that touches only `site/` runs none of these jobs (`site.yml` checks it; only its snapshot of the command help, `site/src/data/cli-help.txt`, runs the doc guards), while a change to the desktop panel's `desktop/quickshell/` runs the Rust checks too, since the binary embeds the panel (the tray app is not embedded, so a change in `desktop/tray/` runs only its own jobs and the doc guards, except the bundle's plist and icons in `desktop/tray/macos/` and `desktop/tray/assets/`, which the release script tests read), and `audit` and `deny` run only when `Cargo.toml`, `Cargo.lock`, `deny.toml` or the CI files change (the tray app's `Cargo.toml` and `Cargo.lock` too), plus in the daily run, because advisories are published independently of the code. The tray app has three jobs of its own, run when `desktop/tray/`, the golden files, `scripts/build-tray.sh`, the CI scripts, `deny.toml` or the workflows change: `tray (linux)` runs `scripts/ci-checks.sh tray` in the Arch Linux container, and `macos (tray)` and `windows (tray)` run `cargo clippy` for the native menu and event loop, which Linux cannot build, then build and package the archive with `scripts/build-tray.sh` and fail when it is larger than 4 MiB (the app's footprint requirement; it is expected at 1 to 2 MB), checking on macOS also its signature and version. `audit` and `deny` cover `desktop/tray/Cargo.lock` as well. Builds are cached per job: runs on `main` save the cache and pull requests restore it. An optional job, `desktop`, runs `scripts/ci-checks.sh desktop` (Qt 6's `qmllint` on the desktop panel and its JSON parsing tested against the golden files with `qmltestrunner`) when `desktop/`, `tests/fixtures/json/`, `docs/json-output.md` or `scripts/ci-checks.sh` change, and does nothing otherwise. It is not a required check, a failure in it does not fail the workflow, and nothing depends on it. A failing `desktop` job still concludes `failure` in the jobs list, so after such a failure on `main` the release workflow runs CI again instead of reusing that run.

Release is not triggered by pull requests or pushes to branches. It has two modes:

- **Pushing a `vX.Y.Z` tag** verifies that the tag matches the Cargo version and that `CHANGELOG.md` has a section for it, re-runs CI unless that commit already passed every CI job on `main` (as the commit release-plz tags has: it is a commit of `main`), builds, verifies and attests the Linux release artifacts (see below), creates the GitHub Release with them, and then publishes in two independent jobs, each starting automatically and each failing or being re-run without affecting the other: `crates` sends `portico-ssh` to crates.io (environment `crates`, which holds the crates.io token), and `aur` updates the AUR package `portico` (environment `aur`, which holds the AUR SSH key). Both run only for tags. `v*` tags are protected: they can only be created by an administrator and can never be moved or deleted. Publishing cannot be undone.
- **A manual run** (Actions, Release, Run workflow, or `gh workflow run release.yml --ref <branch>`) is a rehearsal: it verifies, runs CI, and builds, verifies and attests every release artifact, but never creates a release or publishes. Use it to test workflow changes from a branch.

The release artifacts are built for `x86_64-unknown-linux-musl` and `aarch64-unknown-linux-musl` (static binaries; aarch64 is cross-compiled with Rust's bundled `rust-lld`) by `scripts/build-release.sh`, in an Arch Linux container whose repositories package every tool it uses: per target a tarball (`scripts/package-release.sh`), a `.deb` (`cargo deb`) and an `.rpm` (`cargo generate-rpm`) described by the package metadata in `Cargo.toml`, a CycloneDX SBOM (`cargo cyclonedx`) and, for x86_64, an Arch Linux package (`scripts/package-arch.sh` with `packaging/arch/PKGBUILD`). The `build` job attests their build provenance and the SBOM with `actions/attest` in the same job; `verify-packages` then installs each one in a clean Alpine, Debian, Fedora or Arch Linux container with `scripts/verify-packages.sh` and runs `portico --version`, on an `ubuntu-24.04-arm` runner for aarch64; `checksums` writes and attests `SHA256SUMS`. Only `build`, `build-macos`, `build-windows` and `checksums` may request an OIDC token and write attestations. Both scripts run locally with Docker (`scripts/verify-packages.sh <version> <dir> aarch64` emulates aarch64 through QEMU).

The macOS artifacts are built by `build-macos` on an Apple silicon runner for `aarch64-apple-darwin` and `x86_64-apple-darwin` (cross-compiled) with the same `scripts/build-release.sh`: per target first the tray app's tarball `portico-tray-v<version>-<target>.tar.gz` holding `Portico Tray.app`, built by `scripts/build-tray.sh` and signed ad hoc, whose SHA-256 is exported as `PORTICO_TRAY_SHA256` to the `portico` build of the same target so `portico desktop install` can check its download, then the `portico` tarball and a CycloneDX SBOM, attested in the same job, after the arm64 binary's `--version` is checked; `checksums` waits for them too. They are signed ad hoc by the linker and not notarized. After the release, the `homebrew` job (tags only) renders `packaging/homebrew/portico.rb` with `scripts/homebrew-formula.sh` and pushes it to the `homebrew-tap` repository with the `homebrew` environment's `HOMEBREW_TAP_TOKEN`; while the token is not set it does nothing, and it is independent of `crates` and `aur`.

The Windows artifacts are built by `build-windows` on a Windows x64 runner for `x86_64-pc-windows-msvc` and `aarch64-pc-windows-msvc` (cross-compiled by the runner's Visual Studio) with the same `scripts/build-release.sh`, in Git for Windows' `bash`: per target first the tray app's zip `portico-tray-v<version>-<target>.zip` holding `portico-tray.exe` (whose SHA-256 is baked into `portico.exe` through `PORTICO_TRAY_SHA256`, as on macOS), then a zip holding `portico.exe`, the licences and the README at its root, and a CycloneDX SBOM, attested in the same job, after the x64 binary's `--version` is checked; `checksums` waits for them too. They are not code-signed. A rehearsal's `winget-manifests` job renders the winget manifests of the zips it built with `scripts/winget-manifest.sh` (the templates in `packaging/winget/`: package `YounesAmalou.Portico`, a zip with a nested portable `portico.exe` and the command alias `portico`) and checks them with `winget validate` when the runner has winget. After the release, the `winget` job (tags only) renders them the same way and opens a pull request adding them to `microsoft/winget-pkgs` from the owner's fork of it, with the `winget` environment's `WINGET_TOKEN`; while the token is not set it does nothing, and it is independent of the other publishing jobs. Microsoft's moderators review the first submission; later versions are usually merged automatically.

CodeQL code scanning is managed in the repository's GitHub settings and appears in the Actions tab; it is not defined by files in this repository. Dependabot (`.github/dependabot.yml`) opens weekly pull requests for GitHub Actions, Cargo dependencies, the tray app's included, and the website's npm packages. The tray archives are attested and listed in `SHA256SUMS` like every other artifact, and a rehearsal builds them too; the app's version is the release's, set at build time, while `desktop/tray/Cargo.toml` stays at `0.0.0`. Every action in the workflows is pinned to commit SHAs, with the version in a trailing comment, and the repository refuses to run an action that is not; update them through Dependabot, or look up the SHA of a release tag.

### Commit messages and the changelog

Versions and `CHANGELOG.md` come from commit messages, which follow [Conventional Commits](https://www.conventionalcommits.org/): `feat:` (listed under Added), `fix:` (Fixed), `changed:`, `refactor:` and `perf:` (Changed) and `security:` (Security), plus `docs:`, `test:`, `ci:`, `build:`, `chore:`, `style:` and `revert:`, which never appear in the changelog. Add `!` after the type (`feat!:`) or a `BREAKING CHANGE:` footer for a breaking change. Only `feat`, `fix`, `security`, `perf`, `refactor` and `changed` commits cause a release. A squash merge uses the pull request title, and the `Pull request title` check rejects titles that do not follow the convention, so write the title as the changelog line you want users to read.

Nothing edits `CHANGELOG.md` by hand any more: release-plz writes each version's section when the release pull request is prepared, and the `Unreleased` heading stays as the marker where new sections are inserted. The release workflow extracts the section for that version with `scripts/changelog-notes.sh` and uses it as the GitHub Release notes; a missing section aborts the release before anything is built.

### Cutting a release

1. After a user-visible change merges to `main`, the `Release PR` workflow opens (or updates) a release pull request that sets the version in `Cargo.toml` and `Cargo.lock` and adds the version's changelog section. Before 1.0, a breaking change or a feature raises the minor version and anything else raises the patch version.
2. Review it like any pull request. Merging it is the release decision: the same workflow then tags the commit it lands as on `main` `vX.Y.Z`.
3. The tag starts the release run, which verifies that the tag matches the Cargo version and that the changelog has a section for it, re-runs CI unless that commit already passed every CI job on `main` (as the commit release-plz tags has: it is a commit of `main`), builds, verifies and attests the Linux release artifacts (see below), creates the GitHub Release with them, and publishes in two independent jobs, each starting automatically and each failing or being re-run without affecting the other: `crates` sends `portico-ssh` to crates.io and `aur` updates the AUR package `portico`. Both run only for tags. `v*` tags are protected: they can only be created by an administrator or the release automation and can never be moved or deleted. Publishing cannot be undone. Watch the run with `gh run watch`; if only `crates` or `aur` fails, use "Re-run failed jobs" (re-running the whole workflow fails at release creation because the release already exists), and never re-tag.
4. Verify the GitHub Release and `cargo install portico-ssh` afterwards.
5. The `aur` job runs `scripts/aur-publish.sh`, which pins the tag archive's SHA-256 with `scripts/aur-update.sh`, proves the package builds with `makepkg`, and pushes `PKGBUILD` and `.SRCINFO` to `ssh://aur@aur.archlinux.org/portico.git`. It is independent of `crates` and safe to re-run (a version already on the AUR changes nothing). The copy in `packaging/aur/` is the template: it is only edited when the packaging itself changes, and the version and checksum in it are rewritten at release time.

If the release automation fails, fix it and run it again rather than tagging by hand: a tag on the wrong commit burns that version. A version bump made outside release-plz must also run `cargo update -p portico-ssh`, so `Cargo.lock` carries the same version (release builds use `--locked`).

## Pull requests

- Keep changes focused and include tests for behaviour changes.
- Give the pull request a conventional title (see above); the changelog is generated from it.
- Pull requests are squash-merged, so each one lands on `main` as a single commit named after its title. A linear history is what lets release-plz see every change since the last release: with merge commits it follows only one merged branch and leaves the others out of the changelog.
- Name the branch after the same type, then a short kebab-case description of the change: `feat/jump-host-suggestions`, `fix/rich-error-followups`, `docs/release-plz-spec`, `ci/leaner-ci`. Avoid generic or tool-generated names (`patch-1`, `claude/...`, `worktree-...`); rename the branch before pushing. Only the release automation's `release-plz-*` branches use another scheme.
- Larger features follow the project's spec, plan, implementation flow in `docs/superpowers/`.
- `docs/architecture.md` describes the layers and the dependency rule; read it before adding a backend or a platform.

## Licensing

Portico is dual-licensed under MIT OR Apache-2.0. Unless you state otherwise, any contribution you submit is licensed under those same terms, without additional conditions.

## Repository settings (maintainers)

These GitHub settings are not stored in the repository. They are listed here so they can be recreated or audited:

- **`main` branch protection:** pull request required; the seven CI jobs (`fmt`, `clippy`, `test`, `msrv`, `audit`, `deny`, `package`) must pass on an up-to-date branch; conversations must be resolved; force pushes and deletion are blocked; the rules apply to administrators too.
- **Tag rulesets:** `release tags are immutable` blocks updating and deleting `v*` tags; `only admins create release tags` restricts creating them to the admin role.
- **`crates` environment:** accepts deployments only from `v*` tags (which only administrators can create), and holds `CARGO_REGISTRY_TOKEN` as an environment secret (there is no repository-level copy). Prefer a crates.io token scoped to the `portico-ssh` crate with the `publish-update` scope.
- **`aur` environment:** the same `v*` tag restriction, holding `AUR_SSH_PRIVATE_KEY`, the private half of a dedicated key registered on the maintainer's AUR account. Keeping it apart from `crates` means the AUR job can never read the crates.io token. The AUR host key the job trusts is pinned in `packaging/aur/known_hosts`.
- **Actions:** read-only default permissions, actions must be pinned to commit SHAs, and first-time contributors' workflows need approval.
- **Security features:** secret scanning with push protection, Dependabot security updates, and private vulnerability reporting (the channel named in `SECURITY.md`).

Signed commits are not required.
