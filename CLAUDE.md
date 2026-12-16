# Anemone OS — working notes for Claude Code

Anemone OS is a Debian 13 (Trixie) live-build distribution for Swedish
public-sector workplaces. It is a workplace, not a Linux distro for
enthusiasts: a calm, human-centred environment that feels like a place, not
technology. It must never read as "yet another Linux distro", and it is never
defined by resemblance to Windows or macOS.

Division of responsibility (protect it in every change):

- Debian: the operating system
- GNOME: desktop infrastructure and interaction
- Anemone: workplace, orientation, working model and UX

## Roles and workflow

- Lars is the director and the only decision-maker. Design decisions are made
  outside this repo and arrive as written briefs. The governing document for
  desktop work is `docs/design/desktop/00-handoff-2026-09-06.md`.
- Desktop briefs live in `docs/design/desktop/`, operations briefs in
  `docs/operations/briefs/`.
- Implement what the brief says. If it is ambiguous, or you think it is wrong,
  stop and say so. Don't reinterpret it silently.
- Never start open-ended work such as "implement the Anemone desktop". Every
  task is small, tests one hypothesis and has explicit acceptance criteria.
- Branches:
  - `main` is the verified demo baseline. Only tested work reaches it.
  - `feature/desktop-v1` is the integration branch for Desktop v1. Each
    desktop slice gets its own branch from it and a PR back into it.
  - Repo and tooling chores branch from `main` and PR to `main`.
- Never commit directly to `main` or `feature/desktop-v1`, never force-push,
  and never merge a PR. Lars merges by hand.
- Test before merge: the ISO is built from the PR branch and booted in
  `anemone-test` before merging.
  - Exception: a PR that changes only `docs/` or `CLAUDE.md` needs no build.
    The same applies to a sync PR that carries only such changes. Its
    description must show that the diff is documentation only (e.g. the
    `git diff --stat` against the base branch).

## Canonical texts — never edit

User-facing Swedish texts decided by Lars are content, not code. Copy them
character for character. Do not shorten, rephrase, translate or "improve"
them, even if they look long for the UI. If a text doesn't fit, report it and
leave the decision to Lars.

GRUB menu entries (decided, but not yet in `grub.cfg`; restoring them is a
separate task):

1. Utforska Anemone utan att lämna några spår
2. Gör Anemone till din egen plats
3. Ta en välförtjänt paus. Anemone väntar tills du är redo

## Visual assets: artistic intent

Visual assets (splash images, wallpapers, illustrations, typography) are
canonical, just like the texts. Things that look unfinished are often
deliberate. The boot splash is an unfinished sketch with the artist's
pencilled margin notes, because the user hasn't "arrived" in Anemone yet.
Never clean up, retouch, crop, recolour or otherwise "fix" an asset, and
never change a font, without a brief. If something looks like a mistake,
ask first.

## Desktop: compose GNOME, never patch it

For every need, go through this order and stop at the first step that works:

1. Does GNOME/Debian already provide it?
2. Can it be used as is?
3. Can dconf/GSettings defaults close the gap?
4. Is there a mature, maintained extension or OSS component?
5. Is a small Anemone component needed (e.g. a small GTK app)?
6. Only then: does this need a new architecture decision? Stop and report.

- User-overridable defaults go in separate Anemone keyfiles in
  `includes.chroot_after_packages/etc/dconf/db/local.d/` (e.g.
  `10-anemone-search`). `hooks/live/0100-dconf-update.hook.chroot` already
  compiles them. Don't invent another configuration mechanism.
- Patching or forking GNOME Shell source is an architecture decision, never
  normal customisation. If something can't be done without it, stop and
  report it. Finding that boundary is a valid result.
- Classify findings with: BEHÅLL / KONFIGURERA / EXTENSION / EGEN KOMPONENT /
  AVSTÅ. Record what we decide not to do as well.
- Preserve basic computer muscle memory: files are files, folders are
  folders, and common shortcuts keep working.
- Demo data must be fictional (e.g. "Björkvik kommun"). Never use real
  organisation data.
- No aesthetic redesign just to make GNOME look different. Don't add UI
  beyond what a brief asks for.

## Boot chain: frozen

GRUB, Plymouth and GDM on `main` are verified and working. Dream Flow and the
"Natten" splash were dropped on purpose. Don't reintroduce boot animations or
fight the native Linux startup. Don't touch `bootloaders/`, Plymouth assets
or boot-related hooks unless a brief explicitly asks for it.

## Build and test

- Build with `./scripts/build-anemone.sh` from the repo root. It uses sudo
  internally for live-build only. Never run git or the script itself with
  sudo. Starting a build needs Lars's approval.
- The build stamp (`includes.binary/boot/grub/anemone-build-stamp.cfg`) must
  stay. It identifies which ISO was booted. A build currently rewrites this
  tracked file. Don't commit those changes and don't remove the mechanism.
  Fixing this is known debt (TD-02) and is only done when asked.
- `scripts/validate-live-baseline.sh` runs inside the booted live system.
- `scripts/dev-*.sh` publish the ISO to the Veriton host, cold-start
  `anemone-test` and open the viewer. VM testing happens on Veriton, not on
  this build VM.
- Generated output (`chroot/`, `binary/`, `cache/`, `*.iso`, logs) is never
  committed.
- Source of truth is the live-build config and real build manifests, not
  `docs/package-snapshots/`.
- Boot proof means a clean UEFI VM (OVMF) or a raw `dd` to USB. Ventoy-style
  tools don't count as proof.

## Repo map

- `live-build/config/package-lists/`: the curated base package set. Don't
  add packages without a brief.
- `live-build/config/includes.chroot_after_packages/`: files baked into the
  image (dconf, gdm3, backgrounds, Plymouth, os-release).
- `live-build/config/hooks/live/`: Anemone's own chroot hooks.
- `docs/decisions/`: ADRs. `docs/design/`: design specs and desktop briefs.
  `docs/operations/`: build and dev-loop docs, operations briefs.

## Conventions

- Code and code comments are in English. User-facing text and design
  documents are in Swedish.
- Every PR that changes `live-build/config/package-lists/` includes the full
  package diff in its description: every package added and removed,
  including dependencies pulled in or dropped as a result.
- Keep each PR small and limited to one concern. If you notice something
  outside the brief, list it as a follow-up in the PR description instead of
  fixing it.
- Ask before any destructive operation, even when permissions would allow it.
