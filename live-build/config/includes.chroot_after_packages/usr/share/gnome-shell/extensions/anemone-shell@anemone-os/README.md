# anemone-shell

Anemone's own GNOME Shell extension, and the home of Anemone's Shell
behaviour. It is not a patch to GNOME Shell.

Briefs: `docs/design/desktop/01-3b-brief.md` (spike 01.3b, start on the
desktop), `docs/design/desktop/01-4-brief.md` (spike 01.4, the hall) and
`docs/design/desktop/01-5-brief.md` (spike 01.5, the bowl).

## What it does

- After login, the session starts on the desktop instead of in the Overview
  (the app grid). Super and the hot corner still open the Overview.
- The hall (hallen, `hall.js`): an always-visible band at the bottom of the
  primary monitor, with two doors: Sök, and the bowl (skålen, `bowl.js`) for
  Aktiva resurser. The slots for Platser, Kontakt and Lyktan are reserved
  but empty, so every door already stands at its final address.
- The bowl: the door "Framme", with an empty bowl when nothing is open, the
  same bowl with one apple when something is. A click on it opens a list of the open windows that
  rises out of the hall; choosing a row goes to that window.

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

## How the bowl works (GNOME Shell 48)

- Two states, never more: `icons/placeholder-skalen-tom.svg` (nothing open)
  and `icons/placeholder-skalen-applet.svg` (something open). Always one
  apple, whatever the number of windows. The drawings are placeholders; the
  real ones replace the files without touching the code.
- **Each SVG must start with `<svg`** (no XML declaration, comments after the
  opening tag). St loads a `Gio.FileIcon` as a stream without its file name
  (`st-icon-theme.c`), so gdk-pixbuf recognises an SVG only from its first
  bytes: either the loader's own signature (`<svg` after optional
  whitespace) or the MIME magic, which finds `<svg` only within the first
  256 bytes. An apple drawing with a long comment first was not recognised
  and never showed.
- The door holds both icons and shows one of them; the state only switches
  which one is visible.
- What counts: windows of type `NORMAL`, not `skip_taskbar`, not attached
  and without a transient parent, on every workspace, minimised ones too.
  A dialog belongs to its document's row. Browsers are binders: one window
  is one row, whatever its tabs.
- Followed with `global.display` `window-created` and each window's
  `unmanaging`, `notify::window-type` and `notify::skip-taskbar`. The state
  is re-evaluated before the next frame (`Meta.Laters`), because a Wayland
  window can get its parent just after it is created.
- The list: a Shell `PopupMenu` with its arrow at the bottom, so it opens
  above the door, managed by a `PopupMenuManager` (modal grab; Esc and a
  click outside close it). Heading and hover text "Det du har framme". One
  row per window, sorted by `Meta.Window.get_stable_sequence()` (opening
  order, never most-recently used); the document's name first, the
  program's name below it, or only once when they are the same (e.g.
  Kalkylator). Max height half the work area, then it scrolls.
- The document's name: the title is cut at its last " — ", " – " or " - "
  only if what follows names the program (shares a word with the app's
  name, e.g. "Mozilla Firefox" and "Firefox ESR"). Otherwise the whole
  title is shown.
- Choosing a row calls `Main.activateWindow()`: the window comes to the
  front, unminimised, on its workspace. If a window closes while the list
  is open, its row goes and the list stays; it closes with the last one.
- A click on the empty bowl does nothing. Keyboard: Ctrl+Alt+Tab → Hallen,
  arrows to the bowl, Enter (or Space, or Up) opens the list with the first
  row focused.
- The hover text uses the theme's own `dash-label`, shown after 300 ms, as
  the dash does. In the Overview the bowl fades with the hall and takes no
  clicks or focus.

## Private API and version policy

- Private: `Main.layoutManager._startingUp`. The hall and the bowl use
  public API only.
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

`extension.js`, `hall.js` and `bowl.js`: GPL-2.0-or-later, the same as
GNOME Shell, which the code runs inside.
