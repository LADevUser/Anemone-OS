# anemone-shell

Anemone's own GNOME Shell extension, and the home of Anemone's Shell
behaviour. It is not a patch to GNOME Shell.

Briefs: `docs/design/desktop/01-3b-brief.md` (spike 01.3b, start on the
desktop) and `docs/design/desktop/01-4-brief.md` (spike 01.4, the hall).

## What it does

- After login, the session starts on the desktop instead of in the Overview
  (the app grid). Super and the hot corner still open the Overview.
- The hall (hallen, `hall.js`): an always-visible band at the bottom of the
  primary monitor, with one door, Sök. The slots for Platser, Kontakt,
  Aktiva resurser and Lyktan are reserved but empty, so Sök already stands at
  its final address.

Everything else is vanilla GNOME Shell.

## How the start on the desktop works (GNOME Shell 48)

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

## How the hall works (GNOME Shell 48)

- Added with `Main.layoutManager.addChrome()` with `affectsStruts` (maximised
  windows stop above it) and `trackFullscreen` (real fullscreen covers it),
  as Shell does for its top bar. It follows the primary monitor on
  `monitors-changed`.
- The Sök door calls `Main.overview.focusSearch()`. When search was opened
  from the door, one Esc goes back to the desktop: a `captured-event::key`
  handler on the stage, active only while that Overview visit lasts. In
  vanilla Shell the first Esc after typing only clears the search.
- Keyboard access through Ctrl+Alt+Tab, where the hall is listed as
  "Hallen".
- The hall belongs to the working day: it fades out while the Overview is
  showing and back in when it hides (Overview `showing` and `hiding`, in
  step with `ANIMATION_TIME`). Only its opacity changes, so the reserved
  space stays and windows don't jump. A faded hall takes no clicks or focus.
- Frosted glass: `Shell.BlurEffect` in background mode, radius 12, under a
  translucent tint (`stylesheet.css`). The tint alone carries the label's
  contrast. Set `BLUR_RADIUS` in `hall.js` to 0 for the tint without blur.
- The extension is off on the lock screen, so the hall is not shown there.
  `disable()` destroys the hall, which frees its reserved space.

## Private API and version policy

- Private: `Main.layoutManager._startingUp`. The hall uses public API only.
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

`extension.js` and `hall.js`: GPL-2.0-or-later, the same as GNOME Shell, which the code
runs inside.
