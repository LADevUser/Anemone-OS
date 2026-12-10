# Brief: Loop 01 – region keyfile fix, first complete build/test loop

**Branch:** `chore/fix-region-keyfile` from `origin/main` (create with
`--no-track`), PR into `main`. After merge: sync PR `main` →
`feature/desktop-v1`.
**Background:** `docs/design/desktop/01-2-gap-analysis.md`, section
"Iakttaget utanför briefen".

## Why

`02-regional-defaults` writes `region` under `[org/gnome/system/locale]`,
but the schema `org.gnome.system.locale` lives at `/system/locale/`. The
value is never read, so Swedish regional formats only show up because
`LANG` happens to cover for it.

The change is one line, but it changes the image. That makes it the right
first run of the whole chain:

dev-builder → build → publish → Veriton → cold start → view from the
FreeBSD workstation → verify in the running session.

The same session is used for the 10-point runtime checklist from 01.2.

## The change

In `live-build/config/includes.chroot_after_packages/etc/dconf/db/local.d/02-regional-defaults`:

```
[org/gnome/system/locale]   →   [system/locale]
```

Nothing else. Don't touch `clock-format` or any other key in the file.

## Who does what

| Step | Who | What |
| --- | --- | --- |
| 1 | Code | Branch, make the change, commit it. |
| 2 | Code, Lars approves | Run `./scripts/build-anemone.sh` from the repo root. It's on the ask list because it uses sudo internally. Code waits for Lars to approve the prompt. |
| 3 | Code | After the build: the build stamp shows the new commit. Then `git restore` the stamp file (TD-02) so it's never committed. Push and open the PR. Don't merge. |
| 4 | Lars, in his own SSH session on dev-builder | `ANEMONE_VERITON_SSH=<user>@<veriton> ./scripts/dev-publish-latest-iso.sh`. This is interactive (sudo on Veriton). |
| 5 | Lars, on Veriton | Run `dev-start-test-vm.sh`. First compare Veriton's copy with the repo version (`sha256sum`) and replace it if they differ. Note the SPICE port from `domdisplay`. |
| 6 | Lars, on the FreeBSD workstation | One-time setup: `pkg install bash virt-viewer`, then fetch `scripts/dev-view-test-vm.sh` from dev-builder. Run it with `ANEMONE_VERITON_SSH` set to the workstation's SSH alias for Veriton, and `ANEMONE_SPICE_PORT` if it isn't 5900. |
| 7 | Lars, in the live session | Verify (see below) and work through the 01.2 checklist. |

Don't put hostnames, IPs or user names in the repo or the PR. Use
placeholders.

Leave Veriton's CPU to the build while it runs; don't run Ollama at the
same time.

## Acceptance criteria

**Code (steps 1–3)**
- [ ] The diff is exactly one line in `02-regional-defaults`.
- [ ] `build-anemone.sh` finishes without errors and produces
      `artifacts/anemone-os-latest.iso`.
- [ ] The build stamp names the fix commit. Report the stamp value.
- [ ] After `git restore` of the stamp, `git status` is clean, and the PR
      contains only the one-line change.

**Publish and start (steps 4–5)**
- [ ] `dev-publish-latest-iso.sh` reports the same SHA256 locally and on
      Veriton.
- [ ] `dev-start-test-vm.sh` starts `anemone-test`, and `domblklist` shows
      the new ISO behind `anemone-os-latest.iso`.

**View (step 6)**
- [ ] `dev-view-test-vm.sh` opens SPICE from the FreeBSD workstation with
      the native `remote-viewer` (the script prints which viewer it uses).
- [ ] The tunnel closes cleanly when the viewer is closed.

**Verify in the live session (step 7)**
- [ ] The booted ISO is the new one: the stamp in
      `/run/live/medium/boot/grub/anemone-build-stamp.cfg` matches step 3.
- [ ] `gsettings get org.gnome.system.locale region` returns
      `'sv_SE.UTF-8'` (before the fix it was `''`).
- [ ] Settings → System → Region & Language shows Swedish formats.
- [ ] Nothing else visibly changed: same boot, same desktop, same apps.
- [ ] The 01.2 checklist (10 points) has been worked through, and the
      answers noted.

## Results

- **Chain results** (one row per criterion, PASS / FAIL / note) go in the
  PR #N description before merge. Code adds steps 1–3; Lars reports steps
  4–7 and Code adds them.
- **Checklist answers** come back to the planning chat and become
  `docs/design/desktop/01-2-runtime-check.md` in the desktop track.
- If a step fails: stop and report. Don't fix the scripts within this loop;
  a fix gets its own chore PR.

## Merge

Only when every criterion above is PASS. Then sync `main` →
`feature/desktop-v1` as usual.
