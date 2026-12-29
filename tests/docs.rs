use std::{fs, path::Path};

fn read(path: &str) -> String {
    fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join(path)).unwrap()
}

#[test]
fn required_project_documents_exist() {
    for path in [
        "CHANGELOG.md",
        "CONTRIBUTING.md",
        "SECURITY.md",
        "ROADMAP.md",
        "docs/architecture.md",
        ".github/ISSUE_TEMPLATE/bug_report.md",
        ".github/ISSUE_TEMPLATE/feature_request.md",
        ".github/pull_request_template.md",
    ] {
        assert!(!read(path).trim().is_empty(), "{path} is empty");
    }
}

#[test]
fn contributing_links_the_architecture_document() {
    assert!(read("CONTRIBUTING.md").contains("docs/architecture.md"));
}

#[test]
fn roadmap_keeps_every_pending_follow_up_slice_from_the_v1_spec() {
    let spec = read("docs/superpowers/specs/2026-09-13-portico-host-management-design.md");
    let slices = spec
        .split("## Follow-up product slices")
        .nth(1)
        .expect("v1 spec lists follow-up slices");
    let (pending, delivered) = slices
        .split_once("### Delivered follow-up slices")
        .expect("v1 spec records which follow-up slices are delivered");
    let roadmap = read("ROADMAP.md");

    fn titles(section: &str) -> Vec<&str> {
        section
            .split("**")
            .skip(1)
            .step_by(2)
            .map(|title| title.trim_end_matches(':'))
            .collect()
    }

    // Every bolded slice title still pending in the spec must survive in the roadmap. A slice
    // that ships leaves the pending list, so the three slices are counted across both lists.
    let pending = titles(pending);
    let shipped = titles(delivered);
    assert!(
        pending.len() + shipped.len() >= 3,
        "expected three slices, found {pending:?} and {shipped:?}"
    );
    for title in pending {
        assert!(roadmap.contains(title), "roadmap dropped slice {title:?}");
    }

    // A delivered slice leaves the roadmap.
    let delivered = titles(delivered);
    assert!(delivered.contains(&"TUI refresh"), "found {delivered:?}");
    for title in delivered {
        assert!(
            !roadmap.contains(title),
            "roadmap still lists delivered slice {title:?}"
        );
    }

    for planned in ["macOS", "Windows", "AUR", "Homebrew"] {
        assert!(roadmap.contains(planned), "roadmap lacks {planned}");
    }
}

#[test]
fn changelog_has_the_current_version_section() {
    let heading = format!("## [{}]", env!("CARGO_PKG_VERSION"));
    assert!(read("CHANGELOG.md").contains(&heading));
}

#[test]
fn security_policy_names_a_private_reporting_channel() {
    let policy = read("SECURITY.md");
    assert!(policy.contains("private"));
    assert!(policy.contains("~/.ssh/config"));
}

#[test]
fn manual_runs_never_release_or_publish() {
    let workflow = read(".github/workflows/release.yml");
    for job in ["release", "crates", "aur", "homebrew", "winget"] {
        let section = workflow
            .split(&format!("\n  {job}:\n"))
            .nth(1)
            .unwrap_or_else(|| panic!("release workflow has no {job} job"))
            .split("\n\n")
            .next()
            .unwrap();
        assert!(
            section.contains("github.event_name == 'push'")
                && section.contains("github.ref_type == 'tag'"),
            "{job} must require a pushed tag, not a manual run on a tag ref"
        );
    }
}

#[test]
fn security_policy_describes_the_include_edit_accurately() {
    let policy = read("SECURITY.md");
    assert!(policy.contains("inserts an `Include` line as the first line"));
    assert!(!policy.contains("rewrites the first line"));
}

#[test]
fn contributing_documents_every_workflow_and_how_it_is_triggered() {
    let contributing = read("CONTRIBUTING.md");
    let workflows = Path::new(env!("CARGO_MANIFEST_DIR")).join(".github/workflows");
    for entry in fs::read_dir(workflows).unwrap() {
        let name = entry.unwrap().file_name().into_string().unwrap();
        assert!(
            contributing.contains(&name),
            "CONTRIBUTING.md does not document workflows/{name}"
        );
    }
    for explained in [
        "pull request",
        "pushing a `vX.Y.Z` tag",
        "manual run",
        "never creates a release or publishes",
    ] {
        assert!(
            contributing.contains(explained),
            "CONTRIBUTING.md does not explain: {explained}"
        );
    }
}

#[test]
fn actions_are_pinned_to_commit_shas() {
    let workflows = Path::new(env!("CARGO_MANIFEST_DIR")).join(".github/workflows");
    for entry in fs::read_dir(workflows).unwrap() {
        let path = entry.unwrap().path();
        for line in fs::read_to_string(&path).unwrap().lines() {
            let Some(reference) = line
                .trim()
                .strip_prefix("- uses: ")
                .or_else(|| line.trim().strip_prefix("uses: "))
            else {
                continue;
            };
            let reference = reference.split_whitespace().next().unwrap();
            if reference.starts_with("./") {
                continue;
            }
            let (_, revision) = reference.split_once('@').unwrap_or_else(|| {
                panic!("{} uses {reference} without a revision", path.display())
            });
            assert!(
                revision.len() == 40 && revision.bytes().all(|b| b.is_ascii_hexdigit()),
                "{} must pin {reference} to a full commit SHA",
                path.display()
            );
        }
    }
}

#[test]
fn dependabot_keeps_actions_and_cargo_dependencies_current() {
    let config = read(".github/dependabot.yml");
    assert!(config.contains("package-ecosystem: github-actions"));
    assert!(config.contains("package-ecosystem: cargo"));
}

#[test]
fn contributing_explains_who_can_publish() {
    let contributing = read("CONTRIBUTING.md");
    for explained in [
        "can only be created by an administrator",
        "`v*` tags are protected",
        "pinned to commit SHAs",
        "Dependabot",
    ] {
        assert!(
            contributing.contains(explained),
            "CONTRIBUTING.md does not explain: {explained}"
        );
    }
}

#[test]
fn contributing_describes_the_changelog_and_every_release_step() {
    let contributing = read("CONTRIBUTING.md");
    for explained in [
        // The changelog is generated from commit messages; the release workflow only reads it.
        "Conventional Commits",
        "extracts the section",
        // A version bump must keep the lock file in step, or `--locked` builds fail.
        "Cargo.lock",
        "cargo update -p portico-ssh",
        // The settings that protect the release are recorded so they can be recreated.
        "release tags are immutable",
        "only admins create release tags",
        "CARGO_REGISTRY_TOKEN",
        "private vulnerability reporting",
    ] {
        assert!(
            contributing.contains(explained),
            "CONTRIBUTING.md does not explain: {explained}"
        );
    }
}

#[test]
fn roadmap_records_the_release_follow_ups_and_no_longer_plans_shipped_release_work() {
    let roadmap = read("ROADMAP.md");
    for planned in ["Trusted Publishing", "crate-scoped token"] {
        assert!(roadmap.contains(planned), "roadmap lacks {planned}");
    }
    // Shipped by docs/superpowers/specs/2026-10-21-linux-release-artifacts-design.md.
    for shipped in ["Linux release artifacts", "Signed releases"] {
        assert!(
            !roadmap.contains(shipped),
            "the roadmap must not plan shipped work: {shipped}"
        );
    }
    assert!(
        !roadmap.contains("First tagged release"),
        "v0.1.0 is released; the roadmap must not wait for it"
    );
    assert!(
        !roadmap.contains("Release automation"),
        "release-plz ships every release; the roadmap must not plan it"
    );
}

#[test]
fn the_publish_plan_records_where_the_work_deviated() {
    let plan = read("docs/superpowers/plans/2026-10-13-publish-foundation.md");
    for deviation in [
        "rust-version = \"1.88\"",
        "ratatui",
        "non-root",
        "manual run",
    ] {
        assert!(
            plan.contains(deviation),
            "the plan does not record the deviation: {deviation}"
        );
    }
}

#[test]
fn aur_package_builds_the_tagged_source_and_installs_the_binary() {
    let pkgbuild = read("packaging/aur/PKGBUILD");
    for expected in [
        "pkgname=portico\n",
        "license=('MIT' 'Apache-2.0')",
        "depends=('openssh'",
        "makedepends=('cargo')",
        "/archive/refs/tags/v$pkgver.tar.gz",
        "cargo fetch --locked",
        "cargo build --frozen --release",
        "install -Dm755 target/release/portico \"$pkgdir/usr/bin/portico\"",
        "LICENSE-MIT LICENSE-APACHE",
        "packaging/desktop/portico.desktop \"$pkgdir/usr/share/applications/portico.desktop\"",
        "packaging/desktop/portico.svg \"$pkgdir/usr/share/icons/hicolor/scalable/apps/portico.svg\"",
    ] {
        assert!(pkgbuild.contains(expected), "PKGBUILD lacks {expected}");
    }
    assert!(
        !pkgbuild.contains("sha256sums=('SKIP')"),
        "the source archive must be pinned by checksum"
    );

    let srcinfo = read("packaging/aur/.SRCINFO");
    assert!(srcinfo.contains("pkgbase = portico"));
}

#[test]
fn aur_update_script_and_release_steps_are_documented() {
    let update = read("scripts/aur-update.sh");
    assert!(update.contains("makepkg --printsrcinfo"));
    assert!(update.contains("sha256sum"));
    assert!(read("scripts/aur-publish.sh").contains("StrictHostKeyChecking=yes"));

    let contributing = read("CONTRIBUTING.md");
    for explained in [
        "scripts/aur-publish.sh",
        "aur.archlinux.org/portico.git",
        "AUR_SSH_PRIVATE_KEY",
    ] {
        assert!(
            contributing.contains(explained),
            "CONTRIBUTING.md lacks {explained}"
        );
    }
    assert!(read("README.md").contains("yay -S portico"));
}

#[test]
fn aur_and_crates_publishing_are_independent_jobs_with_separate_secrets() {
    let workflow = read(".github/workflows/release.yml");
    let section = |job: &str| {
        workflow
            .split(&format!("\n  {job}:\n"))
            .nth(1)
            .unwrap_or_else(|| panic!("release workflow has no {job} job"))
            .split("\n\n")
            .next()
            .unwrap()
            .to_owned()
    };
    let aur = section("aur");
    let crates = section("crates");
    assert!(aur.contains("environment: aur") && aur.contains("AUR_SSH_PRIVATE_KEY"));
    assert!(crates.contains("environment: crates") && crates.contains("CARGO_REGISTRY_TOKEN"));
    assert!(!aur.contains("CARGO_REGISTRY_TOKEN") && !crates.contains("AUR_SSH_PRIVATE_KEY"));
    for (name, needs) in [("aur", &aur), ("crates", &crates)] {
        assert!(
            !needs.contains("crates]")
                && !needs.contains("aur]")
                && !needs.contains("needs: crates")
                && !needs.contains("needs: aur"),
            "{name} must not depend on the other publishing job"
        );
    }
    assert!(read("packaging/aur/known_hosts").contains("ssh-ed25519"));
}

/// The body of a job in the release workflow, up to its first blank line.
fn release_job(job: &str) -> String {
    read(".github/workflows/release.yml")
        .split(&format!("\n  {job}:\n"))
        .nth(1)
        .unwrap_or_else(|| panic!("release workflow has no {job} job"))
        .split("\n\n")
        .next()
        .unwrap()
        .to_owned()
}

#[test]
fn release_artifacts_are_built_verified_checksummed_and_attested() {
    let build = release_job("build");
    for expected in [
        "target: [x86_64-unknown-linux-musl, aarch64-unknown-linux-musl]",
        "container: archlinux:base-devel",
        "pacman -Syu --noconfirm rustup git cargo-deb cargo-generate-rpm cargo-cyclonedx",
        "scripts/build-release.sh",
        "sbom-path:",
    ] {
        assert!(build.contains(expected), "the build job lacks {expected}");
    }
    assert_eq!(build.matches("uses: actions/attest@").count(), 2);

    let macos = release_job("build-macos");
    for expected in [
        "target: [aarch64-apple-darwin, x86_64-apple-darwin]",
        "runs-on: macos-latest",
        "scripts/build-release.sh",
        "sbom-path:",
    ] {
        assert!(
            macos.contains(expected),
            "the build-macos job lacks {expected}"
        );
    }
    assert_eq!(macos.matches("uses: actions/attest@").count(), 2);

    let windows = release_job("build-windows");
    for expected in [
        "target: [x86_64-pc-windows-msvc, aarch64-pc-windows-msvc]",
        "runs-on: windows-latest",
        "scripts/build-release.sh",
        "--version",
        "sbom-path:",
    ] {
        assert!(
            windows.contains(expected),
            "the build-windows job lacks {expected}"
        );
    }
    assert_eq!(windows.matches("uses: actions/attest@").count(), 2);
    assert!(
        release_job("checksums").contains("needs: [verify-packages, build-macos, build-windows]")
    );

    let verify = release_job("verify-packages");
    assert!(verify.contains("runner: ubuntu-24.04-arm"));
    assert!(verify.contains("scripts/verify-packages.sh"));

    let checksums = release_job("checksums");
    assert!(checksums.contains("sha256sum -- * > SHA256SUMS"));
    assert!(checksums.contains("subject-path: dist/SHA256SUMS"));
    assert!(release_job("release").contains("needs: checksums"));

    // Only the jobs that attest may request an OIDC token and write attestations, and
    // the workflow default stays read-only.
    let workflow = read(".github/workflows/release.yml");
    assert!(workflow.contains("\npermissions:\n  contents: read\n"));
    for job in [
        "verify",
        "ci-passed",
        "verify-packages",
        "release",
        "crates",
        "aur",
        "homebrew",
        "winget-manifests",
        "winget",
    ] {
        let section = release_job(job);
        assert!(
            !section.contains("id-token") && !section.contains("attestations"),
            "{job} must not be able to attest"
        );
    }
    for job in ["build", "build-macos", "build-windows", "checksums"] {
        let section = release_job(job);
        assert!(
            section.contains("id-token: write") && section.contains("attestations: write"),
            "{job} attests what it builds"
        );
        assert!(
            !section.contains("contents: write"),
            "{job} must not write the repository"
        );
    }
}

#[test]
fn release_packages_install_the_static_binary_with_the_openssh_client() {
    let manifest = read("Cargo.toml");
    for expected in [
        "[package.metadata.deb]",
        "depends = \"openssh-client\"",
        "[package.metadata.generate-rpm]",
        "auto-req = \"no\"",
        "openssh-clients = \"*\"",
        "target/release/portico",
        "packaging/desktop/portico.desktop",
    ] {
        assert!(manifest.contains(expected), "Cargo.toml lacks {expected}");
    }
    let pkgbuild = read("packaging/arch/PKGBUILD");
    for expected in [
        "pkgname=portico\n",
        "depends=('openssh')",
        "install -Dm755 portico \"$pkgdir/usr/bin/portico\"",
        "portico.desktop \"$pkgdir/usr/share/applications/portico.desktop\"",
    ] {
        assert!(
            pkgbuild.contains(expected),
            "packaging/arch/PKGBUILD lacks {expected}"
        );
    }
}

#[test]
fn readme_explains_how_to_verify_a_download() {
    let readme = read("README.md");
    for expected in [
        "SHA256SUMS",
        "sha256sum --check --ignore-missing SHA256SUMS",
        "gh attestation verify portico-vX.Y.Z-x86_64-unknown-linux-musl.tar.gz --repo YounesAmalou/Portico",
        "--source-ref refs/tags/vX.Y.Z",
        "aarch64-unknown-linux-musl",
        ".deb",
        ".rpm",
        ".pkg.tar.zst",
    ] {
        assert!(readme.contains(expected), "README lacks {expected}");
    }
}

#[test]
fn changelog_header_matches_what_release_plz_writes_above_each_release() {
    let config = read("release-plz.toml");
    let header = config
        .split("header = \"\"\"")
        .nth(1)
        .and_then(|rest| rest.split("\"\"\"").next())
        .expect("release-plz.toml defines a changelog header");
    let changelog = read("CHANGELOG.md");
    assert!(
        changelog.starts_with(header.trim_end()),
        "CHANGELOG.md must start with the header in release-plz.toml, or release-plz will duplicate it"
    );
}

#[test]
fn release_plz_leaves_publishing_and_the_release_to_the_tag_workflow() {
    let config = read("release-plz.toml");
    for setting in [
        "publish = false",
        "git_release_enable = false",
        "git_tag_name = \"v{{ version }}\"",
        "release_always = false",
        "features_always_increment_minor = true",
    ] {
        assert!(config.contains(setting), "release-plz.toml lacks {setting}");
    }
    assert!(
        config.contains("pr_body") && !config.contains("generated with"),
        "release pull requests carry no release-plz credit footer"
    );
}

#[test]
fn readme_documents_the_connection_test() {
    let readme = read("README.md");
    for expected in ["portico test", "--accept-host-key", "`Ctrl+T`"] {
        assert!(readme.contains(expected), "README lacks {expected}");
    }
}

#[test]
fn readme_documents_adoption() {
    let readme = read("README.md");
    for expected in ["portico adopt", "portico export", "| `m` |"] {
        assert!(readme.contains(expected), "README lacks {expected}");
    }
}

#[test]
fn the_release_pr_body_renders_with_the_pinned_release_plz() {
    // release-plz 0.5.1 renders pr_body with Tera 2; a template it cannot parse stops
    // the release pull request from updating.
    let workflow = read(".github/workflows/release-plz.yml");
    assert_eq!(
        workflow.matches("version: 0.5.1").count(),
        2,
        "both release-plz steps pin the version this test renders for"
    );
    let config = read("release-plz.toml");
    let template = config
        .split("pr_body = \"\"\"\n")
        .nth(1)
        .and_then(|rest| rest.split("\"\"\"").next())
        .expect("release-plz.toml defines pr_body as a multi-line string");
    assert!(
        !template.contains('\\'),
        "pr_body must not rely on TOML escapes"
    );

    let mut tera = tera::Tera::default();
    tera.add_raw_template("pr_body", template)
        .expect("pr_body parses");
    let release = std::collections::BTreeMap::from([
        ("package", "portico-ssh"),
        ("previous_version", "0.3.0"),
        ("next_version", "0.4.0"),
        ("semver_check", "skipped"),
        ("title", "[0.4.0] - 2026-10-19"),
        ("changelog", "### Added\n\n- Filter the containers panel"),
    ]);
    let mut context = tera::Context::new();
    context.insert("releases", &vec![release]);
    let body = tera.render("pr_body", &context).expect("pr_body renders");
    assert!(body.contains("`portico-ssh`: 0.3.0 -> 0.4.0"), "{body}");
    assert!(body.contains("- Filter the containers panel"), "{body}");
    assert!(!body.contains("release-plz"), "no credit footer: {body}");
}

#[test]
fn the_json_contract_shows_every_golden_document_verbatim() {
    let page = read("docs/json-output.md");
    let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/json");
    let mut goldens: Vec<String> = fs::read_dir(&dir)
        .unwrap()
        .map(|entry| entry.unwrap().file_name().into_string().unwrap())
        .collect();
    goldens.sort();
    assert!(!goldens.is_empty());
    for name in &goldens {
        let body = fs::read_to_string(dir.join(name)).unwrap();
        let block = format!("<!-- golden: {name} -->\n```json\n{body}```");
        assert!(
            page.contains(&block),
            "docs/json-output.md does not show {name} verbatim after its marker"
        );
    }
    // Every marker names a golden file.
    for marker in page.split("<!-- golden: ").skip(1) {
        let name = marker.split_once(" -->").unwrap().0;
        assert!(
            goldens.iter().any(|golden| golden == name),
            "docs/json-output.md names a missing golden file {name}"
        );
    }
}

#[test]
fn readme_points_consumers_at_the_json_contract() {
    let readme = read("README.md");
    assert!(readme.contains("docs/json-output.md"));
    assert!(readme.contains("--json"));
}

/// The desktop panel reads one schema; a schema bump must not leave it behind unnoticed.
#[test]
fn the_desktop_panel_reads_the_schema_portico_prints() {
    let library = read("desktop/quickshell/portico.js");
    let schema = library
        .lines()
        .find_map(|line| line.strip_prefix("var SCHEMA = "))
        .expect("portico.js declares SCHEMA");
    let tests = read("desktop/quickshell/tests/tst_portico.qml");
    let golden = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/json");
    let mut files = 0;
    for entry in fs::read_dir(golden).unwrap() {
        let path = entry.unwrap().path();
        let name = path.file_name().unwrap().to_str().unwrap().to_owned();
        let document: serde_json::Value =
            serde_json::from_str(&fs::read_to_string(&path).unwrap()).unwrap();
        assert_eq!(
            document["schema"].to_string(),
            schema.trim(),
            "{name} has another schema than the desktop panel reads"
        );
        assert!(
            tests.contains(&format!("\"{name}\"")),
            "{name} is not checked by desktop/quickshell/tests/tst_portico.qml"
        );
        files += 1;
    }
    assert!(files > 0);
}

#[test]
fn the_desktop_panel_manifest_names_files_that_exist() {
    let manifest: serde_json::Value =
        serde_json::from_str(&read("desktop/quickshell/manifest.json")).unwrap();
    assert_eq!(manifest["schemaVersion"], 1);
    assert_eq!(manifest["id"], "portico");
    let entry_points = manifest["entryPoints"].as_object().unwrap();
    assert_eq!(
        entry_points.keys().collect::<Vec<_>>(),
        ["barWidget", "panel"]
    );
    for file in entry_points.values() {
        let file = file.as_str().unwrap();
        assert!(!file.contains(".."), "{file} leaves the plugin directory");
        assert!(
            !read(&format!("desktop/quickshell/{file}")).is_empty(),
            "{file} is empty"
        );
    }
    assert!(!read("desktop/quickshell/shell.qml").is_empty());
}

#[test]
fn readme_documents_the_desktop_integration() {
    let readme = read("README.md");
    let section = readme
        .split("## Desktop integration")
        .nth(1)
        .expect("README has a Desktop integration section");
    for needle in [
        "desktop/quickshell",
        "qs -p",
        "ipc call portico toggle",
        "~/.config/omarchy/plugins/portico",
        "omarchy plugin enable portico",
        "omarchy-shell shell toggle portico",
        "PORTICO_BIN",
        "portico desktop install",
        "portico desktop uninstall",
        "portico desktop status",
        "portico-tray",
        "--from",
        "--no-login",
        "tray-update.log",
        "Gatekeeper",
        "SmartScreen",
    ] {
        assert!(
            section.contains(needle),
            "README's Desktop integration section lacks {needle}"
        );
    }
}

#[test]
fn the_homebrew_tap_is_updated_with_its_own_secret_only_after_the_release() {
    let homebrew = release_job("homebrew");
    for expected in [
        "needs: [verify, release]",
        "environment: homebrew",
        "HOMEBREW_TAP_TOKEN: ${{ secrets.HOMEBREW_TAP_TOKEN }}",
        "scripts/homebrew-formula.sh",
    ] {
        assert!(
            homebrew.contains(expected),
            "the homebrew job lacks {expected}"
        );
    }
    for other in [
        "CARGO_REGISTRY_TOKEN",
        "AUR_SSH_PRIVATE_KEY",
        "WINGET_TOKEN",
        "contents: write",
    ] {
        assert!(
            !homebrew.contains(other),
            "the homebrew job must not use {other}"
        );
    }
}

#[test]
fn winget_gets_a_pull_request_with_its_own_secret_only_after_the_release() {
    let winget = release_job("winget");
    for expected in [
        "needs: [verify, release]",
        "environment: winget",
        "WINGET_TOKEN: ${{ secrets.WINGET_TOKEN }}",
        "scripts/winget-manifest.sh",
        "UPSTREAM: microsoft/winget-pkgs",
    ] {
        assert!(winget.contains(expected), "the winget job lacks {expected}");
    }
    for other in [
        "CARGO_REGISTRY_TOKEN",
        "AUR_SSH_PRIVATE_KEY",
        "HOMEBREW_TAP_TOKEN",
        "contents: write",
    ] {
        assert!(
            !winget.contains(other),
            "the winget job must not use {other}"
        );
    }

    // A rehearsal validates the manifests it renders, and publishes nothing.
    let rehearsal = release_job("winget-manifests");
    for expected in [
        "if: github.event_name == 'workflow_dispatch'",
        "runs-on: windows-latest",
        "scripts/winget-manifest.sh",
        "winget validate --manifest",
    ] {
        assert!(
            rehearsal.contains(expected),
            "the winget-manifests job lacks {expected}"
        );
    }
    assert!(!rehearsal.contains("secrets."));
}

/// The website's command reference is rendered from this snapshot of every command's `--help`,
/// and the site checks the commands in its own pages against it. Linux only: `desktop install`
/// has other options elsewhere.
#[cfg(target_os = "linux")]
#[test]
fn website_command_reference_matches_the_binary() {
    fn help(path: &[&str], out: &mut String) {
        let output = std::process::Command::new(env!("CARGO_BIN_EXE_portico"))
            .args(path)
            .arg("--help")
            .output()
            .unwrap();
        assert!(output.status.success(), "portico {path:?} --help failed");
        let text = String::from_utf8(output.stdout).unwrap();
        let name: String = path.iter().map(|part| format!(" {part}")).collect();
        out.push_str(&format!("$ portico{name} --help\n{}\n\n", text.trim_end()));
        let commands = text
            .lines()
            .skip_while(|line| *line != "Commands:")
            .skip(1)
            .take_while(|line| !line.is_empty())
            // A wrapped description is indented deeper than the command it belongs to.
            .filter(|line| line.starts_with("  ") && !line.starts_with("   "))
            .filter_map(|line| line.split_whitespace().next());
        for command in commands.filter(|command| *command != "help") {
            help(&[path, &[command]].concat(), out);
        }
    }

    let mut current = String::new();
    help(&[], &mut current);
    let snapshot = "site/src/data/cli-help.txt";
    if std::env::var_os("PORTICO_BLESS").is_some() {
        fs::write(
            Path::new(env!("CARGO_MANIFEST_DIR")).join(snapshot),
            &current,
        )
        .unwrap();
    }
    assert!(
        read(snapshot) == current,
        "{snapshot} is out of date; run PORTICO_BLESS=1 cargo test --test docs"
    );
}
