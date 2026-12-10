# anemone-shell

Anemone's own GNOME Shell extension, and the home of Anemone's Shell
behaviour. It is not a patch to GNOME Shell.

Brief: `docs/design/desktop/01-3b-brief.md` (spike 01.3b).

## What it does

One thing: after login, the session starts on the desktop instead of in the
Overview (the app grid). Everything else is vanilla GNOME Shell. Super and the
hot corner still open the Overview.

## How it works (GNOME Shell 48)

- `LayoutManager._startupAnimationSession()` in `js/ui/layout.js` opens the
  Overview at startup only if `Main.sessionMode.hasOverview` is true.
  Otherwise Shell runs its own "no overview" startup animation, in which the
  desktop zooms in.
- While `Main.layoutManager._startingUp` is true, `enable()` sets
  `hasOverview` to false. It restores the saved value on the LayoutManager's
  `startup-complete` signal, but only if the session mode is unchanged.
- Assigning to `hasOverview` emits no `updated` signal, so the Overview
  itself is not turned into a dummy. It stays fully available.
- If the extension is enabled after startup (after unlocking the screen,
  or by hand), it does nothing.
- Extensions are enabled asynchronously, and Shell does not wait for them
  before its startup animation. If the extension ever comes too late, the
  user gets the vanilla Overview, never a broken session.

## Private API and version policy

- Private: `Main.layoutManager._startingUp`.
- Unsupported: writing `Main.sessionMode.hasOverview`. Shell itself only
  sets it from `SessionMode._sync()`.
- `shell-version` is `["48"]` only. On an untested GNOME version the
  extension is not loaded, and the user gets the vanilla Overview. Re-check
  `_startingUp`, `_startupAnimationSession()` and how `hasOverview` is read
  before adding a new version.

## Turning it off

```
gnome-extensions disable anemone-shell@anemone-os
```

Or remove the UUID from `org.gnome.shell enabled-extensions`. The default is
set in `/etc/dconf/db/local.d/12-anemone-shell`. Turning it off leaves vanilla
GNOME.

## Licence

`extension.js`: GPL-2.0-or-later, the same as GNOME Shell, which the code
runs inside.
