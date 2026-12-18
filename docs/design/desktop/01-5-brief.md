# Brief: Spike 01.5 – Skålen (Aktiva resurser)

**Branch:** `spike/01-orientation`, created fresh from
`origin/feature/desktop-v1` with `--no-track`. PR into
`feature/desktop-v1`.
**Background:** `01-4-brief.md` (the hall and its fixed addresses) and the
design conversation in the planning chat on 2026-12-16 (summarised below).
**Mode:** Plan mode. **Lars turns auto mode off first** and pastes the plan
into the planning chat before he approves it.

## Decisions (made by Lars)

- **The door is a bowl (skålen) by the front door.** It takes the reserved
  slot for Aktiva resurser, between the flexible space and Lyktan. The
  metaphor is the fruit bowl that welcomes a visitor, not a counter.
- **Two states, never more:**
  - **Rest:** nothing is open → an **empty bowl**.
  - **Something is open:** the **same bowl with one apple** in it.
  - Always exactly one apple, whether one window or twenty is open. A
    fuller bowl would be a counter in disguise. No numbers, no badges, no
    red dots, no animation that calls for attention.
- **What counts as open:** application windows, **including minimised
  ones**, on any workspace. The hall itself, Shell's own surfaces, and
  windows that don't belong in a task list (dialogs attached to a parent,
  `skip_taskbar` windows) do not count.
- **One click on a bowl with an apple** opens a list that rises out of the
  hall:
  - The **document's name first**, the program second.
  - **Fixed order:** the order the windows were opened, never most-recently
    used. What was opened first stays at the top until it is closed.
  - The only thing you do in the list is **go there**: the window comes to
    the front, unminimised, on its workspace.
  - **Max height, then scroll.** The list never grows past the max height.
  - Esc, or a click outside, closes the list. So does choosing an entry.
- **A click on the empty bowl does nothing.** The empty bowl is already the
  answer.
- **Explaining text:** while the user is still learning the symbol
  language, hovering the bowl shows **"Det du har framme"**. The same text
  is the list's heading. It is canonical: copy it character for character.
- **The drawing is a placeholder.** The bowl and the apple are drawn as
  simple placeholder shapes in this slice. The real (watercolour) drawing
  arrives with *Hallens glans* and replaces the files without touching the
  code.
- **Browsers are binders.** GNOME sees windows, not tabs. A Firefox window
  with ten tabs is one row, titled after the tab in front. That is the
  intended boundary for v1: we don't look inside other programs' binders.

## Goal of this slice

The hall gets its second door. This slice tests whether a calm state change
(empty bowl / bowl with an apple) and a fixed-order list give the user an
overview of what she has out on her desk, without counting anything and
without anything moving.

## Step 0: verify before writing code (GNOME Shell 48.7)

Report with the upstream file and function for each:

1. **Which windows count.** The public way to list application windows on
   all workspaces, including minimised ones, and the filter that leaves
   out dialogs with a parent, `skip_taskbar` windows and non-normal window
   types. The signals to follow windows being created, closed and
   minimised, so that the bowl's state is always right.
2. **Fixed order.** Is `Meta.Window.get_stable_sequence()` public, and is
   it assigned in creation order? If so, sort the list by it. If not,
   propose another way to keep the opening order.
3. **The list.** The supported way to open a popup anchored to a chrome
   actor at the bottom of the screen so that it rises upwards (for example
   `PopupMenu` / `BoxPointer`, as the top bar's menus do, but pointing
   up), with a max height and scrolling, keyboard navigation, and closing
   on Esc and on a click outside.
4. **Going there.** Confirm that `Main.activateWindow()` brings a window to
   the front, unminimises it and switches to its workspace.
5. **The hover text.** How Shell shows a hover label for an actor (as the
   dash does for its icons) with public API only.
6. **Titles.** In the image, open Writer, Calc, Firefox (with a few tabs),
   the PDF viewer, Filer and Kalender, and report each window's title and
   its app name (`Shell.WindowTracker`). Propose the rule that puts the
   document's name first, for example removing a trailing ` - <program>`
   or ` — <program>` from the title. If a rule would be fragile, show the
   title as it is and say so.
7. **Private API.** List everything private (`_`) the solution needs. The
   goal is none.

## Design

| Part | Proposal (Code may challenge it in the plan) |
| --- | --- |
| Where | In `anemone-shell`, as a new module (for example `bowl.js`) that `hall.js` puts into the first reserved slot of the right group. Lyktan's slot stays reserved and empty. The door keeps the common door width, so no address moves. |
| The door | Icon only: the bowl, empty or with the apple. Same hover and focus look as Sök (no new hover design; that belongs to *Hallens glans*). Reachable with the keyboard: Ctrl+Alt+Tab → Hallen → arrow keys → Enter. |
| Drawing | Two placeholder SVG files in the extension (for example `icons/skalen-tom.svg` and `icons/skalen-applet.svg`), shaped like the sketch: a shallow bowl in outline; the apple sits in it with a short stem and leaf. Name them so that it is obvious they are placeholders. |
| Colour and form | The **form** carries the meaning: the bowl and the apple's outline use the label colour (`#f2f2f2`) and reach at least 3:1 (WCAG 1.4.11) against the tint with both white and black behind it. The apple's warm red fill is the colour signal on top. Report the colours and the computed contrast, as in 01.4. |
| Hover text | "Det du har framme", shown above the door after the usual short hover delay. |
| The list | Heading "Det du har framme". One row per window: the document's name (from step 0.6) on the first line, the program's name smaller and quieter below it, with the program's icon. Sorted by opening order. Max height about half the work area, then it scrolls. |
| While the list is open | It never shows a dead row: if a window in it closes, the row disappears (or the list closes; Code chooses and says why). The bowl's state follows the windows at all times. |
| Empty bowl | Clicking it does nothing, and no list opens. |
| Accessibility | Accessible name "Det du har framme". The list's rows have the window title as their accessible name. |
| Overview | The bowl fades with the hall and can't be clicked or focused there. Today `_fade()` only turns off the Sök door: generalise it so that it covers every door. |
| `disable()` | Removes the bowl, its signal handlers and any open list. |

Keep the code small and commented, like the existing extension.

## Build loop

The same chain as before (`docs/operations/dev-loop.md`). Code builds
(Lars approves), restores the stamp, pushes, and opens the PR. Lars
publishes → cold-starts → views → verifies. **Check the `ISO:` line when
cold-starting** and the stamp in the session.

## Acceptance criteria

**Code**
- [ ] The step 0 findings are reported with sources.
- [ ] The PR contains this brief, the bowl module, the two placeholder
      SVGs, the changes to `hall.js`, `extension.js` and `stylesheet.css`
      as needed, and nothing else. The package lists are unchanged.
- [ ] The build is clean, the stamp names the commit, and the stamp file is
      not committed.

**Lars, in the live session**
- [ ] When the session starts, the hall shows Sök and an **empty bowl** at
      its address. Nothing else in the hall has moved.
- [ ] Hovering the bowl shows "Det du har framme".
- [ ] A click on the empty bowl does nothing.
- [ ] Open Writer → the **apple** appears. Open Calc, Firefox and Filer →
      still one apple.
- [ ] Click the bowl → the list rises out of the hall with the heading
      "Det du har framme", the documents in the order they were opened,
      the document's name first.
- [ ] Firefox with several tabs is one row.
- [ ] Switch between the windows a few times and open the list again → the
      order is unchanged.
- [ ] Minimise a window → it is still in the list. Choosing it brings it
      back to the front.
- [ ] Esc, or a click outside, closes the list.
- [ ] Open many windows (for example a dozen Filer windows) → the list
      stops at its max height and scrolls.
- [ ] Close every window → the bowl is empty again.
- [ ] Keyboard: Ctrl+Alt+Tab → Hallen → arrows to the bowl → Enter → arrows
      in the list → Enter brings the window forward.
- [ ] In the Overview (Super) the bowl fades with the hall and can't be
      clicked. Sök works as before.
- [ ] The bowl and the apple are easy to tell apart on the hall, and the
      bowl feels calm. This is Lars's aesthetic verdict on the placeholder.
- [ ] `journalctl --user -b -g 'JS ERROR|JS WARNING'` has no entries from
      the extension.
- [ ] `gnome-extensions disable anemone-shell@anemone-os` removes the hall
      with the bowl; `enable` brings both back, with the right state.
- [ ] The stamp in `/run/live/medium/boot/grub/anemone-build-stamp.cfg`
      matches the build.

## Out of scope

- Grouping the list per Plats or per program. Platser doesn't exist yet;
  the order may change once, when it does.
- Closing windows from the list, thumbnails, and tabs inside programs.
- A third state ("a window wants your attention") and the later variant
  "something is open that you can't see".
- The final drawing, the hall's tone and the hover look (*Hallens glans*).
- Platser, Kontakt and Lyktan (still reserved space).
- The hall on secondary monitors.
