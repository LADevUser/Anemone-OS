# Brief: Spike 01.3a – Quiet search, quiet updates

**Branch:** `spike/01-orientation`, created fresh from
`origin/feature/desktop-v1` with `--no-track`. If the old remote branch of
that name still exists, delete it first; it is fully merged. PR into
`feature/desktop-v1`.
**Background:** `01-2-gap-analysis.md`, `01-2-runtime-check.md`.
**Mode:** Start in plan mode. Present the plan and wait for approval.

## Decisions (made by Lars)

1. **Search only covers the workplace.** Keep these search providers:
   Filer, Kontakter, Kalender, Inställningar, Miniräknare. Turn off:
   Klockor, Programvara, Terminal, Tecken, Väder. Sort order: Filer,
   Kontakter, Kalender, Inställningar. Programvara is also the provider that
   searches online, which a live session should not do.
2. **Updates are neither downloaded nor announced automatically.**
   Programvara stops downloading in the background and stops notifying. The
   user can still open Programvara and update when she chooses to.

Searching for applications by name is unaffected and keeps working.

## Step 0: verify before changing anything (static, read-only)

The `live-build/chroot/` from the loop 01 build (`74438c9`) is on disk.
Read from it:

- The exact `DesktopId` of every provider in
  `/usr/share/gnome-shell/search-providers/*.ini`. Use those IDs, don't
  guess them.
- The schema keys in `org.gnome.desktop.search-providers` (`disabled`,
  `enabled`, `sort-order`, `disable-external`) and how a provider with
  `DefaultDisabled=true` behaves.
- The schema keys in `org.gnome.software` that control automatic download
  and update notifications (expected: `download-updates`,
  `download-updates-notify`). Confirm their names, types and defaults in
  the installed version. If the keys are not there, or the behaviour is
  controlled somewhere else, stop and report.

Report the findings in the plan before you write any files.

## The change

Two new keyfiles in
`live-build/config/includes.chroot_after_packages/etc/dconf/db/local.d/`:

- `10-anemone-search`: `disabled` (the five providers by their real IDs)
  and `sort-order` (the four in the order above).
- `11-anemone-updates`: the keys from step 0 set so that nothing is
  downloaded or announced automatically. Don't set `allow-updates` to
  false; manual updates must still work.

Each file starts with a short comment saying what it does and which brief
it comes from. No locks: everything stays user-overridable, as with the
existing keyfiles. Don't touch `01-background` or `02-regional-defaults`.

## Build loop

The same chain and roles as `docs/operations/briefs/loop-01-region-fix.md`:

- **Code:** commit, run the build (Lars approves), then `git restore` the
  build stamp, push, and open the PR. Report the stamp and the ISO's
  SHA256.
- **Lars:** publish → cold-start on Veriton → forward SPICE via Tailscale
  → `dev-view-test-vm.sh` from the workstation → verify.

## Acceptance criteria

**Code**
- [ ] The step 0 findings are reported, with sources (file and key).
- [ ] The PR contains this brief, the two new keyfiles and nothing else.
- [ ] The build is clean. The stamp names the commit, and the stamp file
      is not committed.
- [ ] The compiled dconf database in the new chroot contains both new keys.

**Lars, in the live session** (the session keeps no files between boots,
so test files are created fresh)
- [ ] `gsettings get org.gnome.desktop.search-providers disabled` and
      `sort-order` show the values from the keyfiles.
- [ ] Save `tstDoc.txt` in Dokument, then Super → "tst": only Filer shows a
      hit. No Klockor, no Programvara.
- [ ] Create a contact, then Super → its first name: Kontakter shows the
      hit.
- [ ] Super → "12*4": Miniräknare answers.
- [ ] Super → "firefox": the application is found.
- [ ] `gsettings get org.gnome.software download-updates` (and the other
      keys from step 0) show the new values.
- [ ] Leave the session running at least 30 minutes. The notification came
      after about 20 minutes last time. No update notification may appear.
- [ ] Programvara opens, and updates can be checked and started by hand.
- [ ] Nothing else has changed: region still `sv_SE.UTF-8`, same favourites,
      same boot.

## Results

Chain and session results go in the PR description, one row per criterion
with PASS or FAIL. The PR is merged only when everything is PASS.

## Out of scope

- The Overview-at-startup extension (`anemone-shell`). That is 01.3b.
- Favourites, hot corner, week numbers, the weekday in the clock and other
  candidates from the gap analysis.
- Anything from the visual reference images (Arbetsrum, Platser panel,
  Bibliotekarien).
