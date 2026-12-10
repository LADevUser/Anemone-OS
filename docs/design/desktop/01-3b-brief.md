# Brief: Spike 01.3b – `anemone-shell`, start on the desktop

**Branch:** `spike/01-orientation`, created fresh from
`origin/feature/desktop-v1` with `--no-track`. PR into
`feature/desktop-v1`.
**Background:** `01-2-gap-analysis.md` (section "Svar: Overview vid start"),
`01-2-runtime-check.md`, and the brainstorming reference images.
**Mode:** Start in plan mode. Lars pastes the plan into the planning chat
before he approves it.

## Decision (made by Lars)

The session must not start in Overview. Anyone who meets the app grid at
login "turns the computer off and goes home".

We do this with **our own minimal GNOME Shell extension, `anemone-shell`**.
It is not a Shell patch and not a borrowed extension. It is the first
Anemone code in the image and the future home of Anemone's Shell
behaviour, so it starts small and clean.

In 01.3b it does **one thing**: when the session starts, the user lands on
the desktop instead of Overview. Nothing else.

## Step 0: verify before writing code

1. **The mechanism.** Find out how GNOME Shell 48 decides to show Overview
   at startup, and how an extension can prevent it. Use the upstream
   gnome-shell source at the tag that matches the installed version
   (48.7). Cite file and function in the plan. A known approach is to set
   `Main.sessionMode.hasOverview = false` while
   `Main.layoutManager._startingUp` is true, and to restore it on
   `startup-complete`. Confirm or refute it against the 48.x code; don't
   assume.
2. **Loading order.** Confirm that a system-wide extension in
   `/usr/share/gnome-shell/extensions/` is enabled before startup is
   complete, so that it gets there in time.
3. **Private API.** List every private (`_`-prefixed) member the solution
   relies on. That is our maintenance risk across GNOME versions.
4. **Activation.** Confirm the key for enabling a system extension
   (`org.gnome.shell enabled-extensions`), and that
   `disable-user-extensions` is `false` in the image.

Report this in the plan before writing any files.

## Design

| Question | Proposal (Code may challenge it in the plan) |
| --- | --- |
| UUID | `anemone-shell@anemone-os`. Confirm that GNOME Shell accepts it for a system extension. |
| Location in the repo | Directly in the image tree: `live-build/config/includes.chroot_after_packages/usr/share/gnome-shell/extensions/anemone-shell@anemone-os/`. One source of truth; packaging as a .deb is a later step. |
| Files | `metadata.json` (`shell-version: ["48"]`), `extension.js` (ES module, `Extension` class with `enable()`/`disable()`), and a short `README.md` saying what it does and why. No `prefs.js`, no schema, no stylesheet. |
| Activation | New keyfile `12-anemone-shell` in `db/local.d/`: `[org/gnome/shell] enabled-extensions=['anemone-shell@anemone-os']`. No locks. |
| Licence | `SPDX-License-Identifier: GPL-2.0-or-later` in `extension.js`, compatible with GNOME Shell, which the code runs inside. |
| `disable()` | Restore everything `enable()` changed, and disconnect every signal. Turning it off must leave a vanilla GNOME. |
| Safe fallback | `shell-version: ["48"]` only. If GNOME is upgraded to a version we haven't tested, the extension isn't loaded, and the user gets vanilla Overview instead of a broken session. |

The code should be short, readable and commented, so it can be reviewed
line by line. Use no private API beyond what step 0 shows is necessary.

## Build loop

The same chain and roles as before (see `loop-01-region-fix.md`). Code
builds (Lars approves), restores the stamp, pushes and opens the PR. Lars
publishes, cold-starts, forwards SPICE via Tailscale, views and verifies.

## Acceptance criteria

**Code**
- [ ] The step 0 findings are reported with sources (upstream file and
      function, and the version).
- [ ] The PR contains the brief, the extension files, `12-anemone-shell`
      and nothing else.
- [ ] The build is clean, the stamp names the commit, and the stamp file is
      not committed.
- [ ] In the new chroot: the extension directory is in place, and the
      compiled dconf database contains `enabled-extensions` with the UUID.

**Lars, in the live session**
- [ ] **After autologin, the user lands on the desktop with the
      wallpaper, not in Overview.** This is the main criterion.
- [ ] `gnome-extensions info anemone-shell@anemone-os` shows the extension
      as enabled and active, without errors.
- [ ] Super still opens Overview, the hot corner still works, and
      Super → "tst" still shows only Filer (01.3a intact).
- [ ] `journalctl --user -b | grep -i anemone` shows no errors or warnings
      from the extension.
- [ ] `gnome-extensions disable anemone-shell@anemone-os` and then
      `enable` work without errors or a hanging Shell.
- [ ] Nothing else has changed: region, favourites, boot, apps.

## Out of scope

- Any UI: Arbetsrum, Platser panel, bottom bar, Bibliotekarien. That is
  later and gets its own briefs.
- Hot corner, favourites, week numbers and other candidates from the gap
  analysis.
- Packaging as a .deb.
- A licence for the whole repository. The repo has no LICENSE file today.
  This is a separate decision for Lars; list it as a follow-up in the PR.
