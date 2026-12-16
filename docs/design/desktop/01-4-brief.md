# Brief: Spike 01.4 – Hallen och sökdörren

**Branch:** `spike/01-orientation`, created fresh from
`origin/feature/desktop-v1` with `--no-track`. PR into
`feature/desktop-v1`.
**Background:** `01-2-gap-analysis.md`, `01-3b-brief.md`, and the
placement map in the planning chat (summarised below).
**Mode:** Plan mode. **Lars turns auto mode off first** and pastes the plan
into the planning chat before he approves it.

## Decisions (made by Lars)

- **Fixed addresses.** Nothing ever moves. The screen has two bands:
  - Top bar: the clock stays **in the centre**. This revises the July
    decision, which put it at the top right.
  - Bottom: **the hall** (hallen), a band that is **always visible**. It
    never auto-hides and never pops up.
- **The hall's final layout:**
  - left/centre group: `Platser · Sök · Kontakt`
  - a flexible space
  - right group: `Aktiva resurser · Lyktan`, with the lantern always
    outermost on the right.
- **Overview becomes the back room** (Vaktmästeriet). It is reached with
  Super and is never shown to the user as part of the working day.
- **Aktiva resurser** (a later slice) changes state while any program is
  open: a calm colour change plus a change of form, never a counter or a
  red dot.
- **We don't give the user things she never needs or has asked for.**

## Goal of this slice

The hall is born, with **one door: Sök**, at its final address. This slice
tests the address and the feel of the hall (always visible, frosted glass,
contrast) before the hall is filled.

## Carried-over follow-ups (first commits on the branch)

1. `anemone-shell` `metadata.json`: `"name": "Anemone"`. The
   `description` stays exactly as it is.
2. `99anemone-no-auto-updates`: correct the brief path in the comment to
   `docs/operations/briefs/loop-02-housekeeping.md`.

## Step 0: verify before writing code (GNOME Shell 48.7)

Report with the upstream file and function for each:

1. **Hall as chrome.** How an extension adds a full-width actor at the
   bottom of the **primary monitor** that reserves space, so that
   maximised windows stop above it (`Main.layoutManager.addChrome`, with
   struts). It should hide only for real fullscreen (video,
   presentations). Show how it follows monitor changes.
2. **Opening search.** The supported way to open Overview straight into
   search with the cursor in the search field. Esc should bring the user
   back to the desktop.
3. **Frosted glass.** Shell's blur effect (`Shell.BlurEffect`) on the
   hall's background: what it costs, and how it behaves on a software
   renderer, which is what our VM uses.
4. **Private API.** List everything private (`_`) the solution needs.
   Keep it to a minimum.

## Design

| Part | Proposal (Code may challenge it in the plan) |
| --- | --- |
| Where | Lives in `anemone-shell`, as a new module (for example `hall.js`) imported by `extension.js`. The existing startup behaviour is unchanged. |
| Height | About 48 logical px, scaling with the text scaling. |
| Layout | The slots for Platser and Kontakt are **reserved but empty** (invisible, keep their width), so that Sök stands exactly where it will stand when they arrive. The right group is reserved the same way. |
| The Sök door | Icon (`system-search-symbolic`) **and** the word "Sök". Click or Enter opens search. It can be reached with the keyboard and has an accessible name. |
| Look | Frosted glass: blur plus a translucent tint. The label's contrast must be at least 4.5:1 against the tint, whatever the wallpaper. Report the colours and the computed contrast against both extremes (white and black behind the tint). |
| Fallback | If blur performs badly (step 0), fall back to a translucent tint with no blur. Code decides in the plan and gives the reason. |
| Lock screen | The hall is not shown on the lock screen (the extension is turned off there, as it is today). |
| `disable()` | Removes the hall completely and frees the reserved space. |

Keep the code small and commented, like the existing extension.

## Build loop

The same chain as before (`docs/operations/dev-loop.md`). Code builds
(Lars approves), restores the stamp, pushes, and opens the PR. Lars
publishes → cold-starts → views → verifies. **Check the `ISO:` line when
cold-starting** and the stamp in the session.

## Acceptance criteria

**Code**
- [ ] The step 0 findings are reported with sources.
- [ ] The PR contains this brief, the two carried-over follow-ups, the hall
      module, the changes to `extension.js`, and nothing else.
- [ ] The build is clean, the stamp names the commit, and the stamp file is
      not committed.

**Lars, in the live session**
- [ ] The hall is visible at the bottom when the session starts, on the
      desktop, with Sök at its address.
- [ ] A maximised window (for example Firefox) stops above the hall; the
      hall is never covered.
- [ ] Real fullscreen (F11 in Firefox) covers the hall, and it comes back
      when you leave fullscreen.
- [ ] Clicking Sök opens search with the cursor in the field. "tst" →
      only Filer. Esc → back to the desktop.
- [ ] Super still opens Overview (the back room), and the hot corner and
      Alt-Tab work as before.
- [ ] "Sök" is easy to read on the hall, and the frosted look feels calm,
      not flashy. This is Lars's aesthetic verdict.
- [ ] No noticeable sluggishness in the VM when windows move or the hall
      is redrawn.
- [ ] `journalctl --user -b -g 'JS ERROR|JS WARNING'` has no entries from
      the extension.
- [ ] `gnome-extensions disable anemone-shell@anemone-os` removes the hall
      and gives back the space; `enable` brings it back.
- [ ] The stamp in `/run/live/medium/boot/grub/anemone-build-stamp.cfg`
      matches the build.

## Out of scope

- Platser, Kontakt, Aktiva resurser and Lyktan (only reserved space).
- A separate search room. The door opens GNOME's search for now, and that
  is **deliberately temporary**.
- Engraved-style icons, special fonts, and restyling Overview.
- The hall on secondary monitors.
