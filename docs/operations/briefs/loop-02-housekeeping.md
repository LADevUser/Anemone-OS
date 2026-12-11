# Brief: Loop 02 – housekeeping (updates policy, viewer preflight, operations map)

**Branch:** `chore/loop-02-housekeeping` from `origin/main` (create with
`--no-track`). PR into `main`. After merge: sync `main` →
`feature/desktop-v1`.
**Mode:** Start in plan mode. Lars turns auto mode off before the plan, so
that he approves it himself.

## Decisions (made by Lars)

1. **No automatic updates, neither in the live session nor on installed
   machines.** An unattended upgrade can break a working setup (for
   example, Teams). Updates are a controlled, deliberate act. How
   installed machines will receive tested updates is a separate design
   question for the delivery model; it is not part of this loop.
2. **The viewer script must tell Lars what's wrong, not leave him
   waiting.** The most common mistake is that the way to Veriton isn't
   open (Tailscale, or the wrong network) or that `anemone-test` isn't
   running.
3. **One page that maps which script runs on which machine, including the
   Tailscale step.**

## Change 1: remove unattended-upgrades from the image

- Remove `unattended-upgrades` from
  `live-build/config/package-lists/live.list.chroot`.
- In the plan, confirm statically, from the current chroot or the package
  metadata on the host, that no other package in the image pulls it in
  through Depends or Recommends.
- Check what else in the image can trigger automatic `apt update` or
  upgrades (`APT::Periodic`, `apt-daily*.timer`, PackageKit). Change only
  what's needed for "nothing automatic". Report every decision.

After the build, in the new chroot:
- [ ] `unattended-upgrades` is not installed.
- [ ] `/etc/apt/apt.conf.d/20auto-upgrades` doesn't exist, or doesn't
      enable anything.
- [ ] The effective `APT::Periodic::*` values are 0 or unset.

In the live session (Lars):
- [ ] `systemctl list-timers` and `apt-config dump | grep -i periodic`
      show nothing that updates automatically.
- [ ] Programvara can still check for and install updates by hand.

## Change 2: preflight in `scripts/dev-view-test-vm.sh`

Before the tunnel opens, and before the viewer starts:

1. **Can Veriton be reached?** `ssh -o ConnectTimeout=5 -o BatchMode=yes
   "$VERITON_SSH" true`. If not, exit with a clear message, for example:
   "Cannot reach Veriton via '<alias>'. Is Tailscale up / are you on the
   right network?"
2. **Is SPICE listening on Veriton?** Check that `ANEMONE_SPICE_PORT` is
   listening on 127.0.0.1 on Veriton (for example with
   `ss -ltn` remotely). If not: "anemone-test does not seem to be running
   (no SPICE on port N). Start it on Veriton with dev-start-test-vm.sh."
3. **Has the tunnel come up?** Replace `sleep 1` with a wait of up to
   about 15 seconds until the local port answers (bash `/dev/tcp`, which
   works on Debian, Bazzite and FreeBSD). If it times out, show a message
   that names the likely causes.

Each error gives a short explanation and a suggested next step. No hidden
retries, and no change to how the script works when everything is fine.
Run shellcheck on the result.

Test on dev-builder: the "cannot reach Veriton" path, with a bogus alias.
Lars tests the other paths from the FreeBSD workstation:
- [ ] With the Tailscale step deliberately skipped, the script stops within
      seconds with the "cannot reach" message.
- [ ] With `anemone-test` shut down, the script stops with the "not
      running" message.
- [ ] When everything is up, the viewer opens as before.

## Change 3: `docs/operations/dev-loop.md`

A short page in Swedish:

- A table: script → which machine it runs on → what it needs (env vars,
  sudo) → what it does.
- The whole loop in order: build → publish → cold start → **open the
  Tailscale channel** → view → verify.
- A section "När något inte fungerar" that lists the error messages from
  change 2 and what to do about each.
- No IPs, hostnames or user names; use placeholders. Leave the Tailscale
  step as a clearly marked placeholder: `<Lars fills in the exact step>`.
  Don't guess how Lars has set it up.

## Out of scope

- The name in `anemone-shell`'s `metadata.json`. That goes with the next
  desktop slice (decided: name `Anemone`, description unchanged).
- tmux on dev-builder (Lars installs it himself with apt).
- The lock screen and login screen (CR, design stage).
- A repository licence (PoC; decided to wait).

## Acceptance criteria

- [ ] The PR contains this brief, the package list change, any APT
      configuration the plan justifies, the script change and
      `dev-loop.md`, and nothing else.
- [ ] The build is clean, the stamp names the commit, and the stamp file
      is not committed.
- [ ] All the checks above are PASS.
