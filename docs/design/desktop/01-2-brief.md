# Brief: Spike 01.2 – Gap analysis (static inventory)

**Branch:** `spike/01-orientation` from `origin/feature/desktop-v1`
(create it with `--no-track`), PR back into `feature/desktop-v1`.
**Background:** `00-handoff-2026-09-06.md`, `01-1-observation.md`.
**Mode:** Start in plan mode. Present your plan and wait for approval
before you run anything.

## Goal

Find out what GNOME, as shipped in today's Anemone image, already offers
for orientation and for each of the five universals. Then propose a
classification for each need. This is an inventory and analysis only: no
configuration, no implementation.

## Method: static and read-only

The `live-build/chroot/` from the last build (`a26cd5f`) is still on this
machine. Use it as the source for what the image contains.

1. First check that the image configuration hasn't changed since that
   build: `git diff a26cd5f HEAD -- live-build/` should show no changes
   that affect the desktop. Report what you find. If there are relevant
   changes, stop and tell me.
2. Read inside the chroot only:
   - GSettings schemas (`/usr/share/glib-2.0/schemas/*.gschema.xml`)
   - Debian and vendor overrides (`*.gschema.override`)
   - Anemone's dconf keyfiles (`/etc/dconf/db/local.d/`)
   - desktop files, search providers
     (`/usr/share/gnome-shell/search-providers/`)
   - installed Shell extensions (`/usr/share/gnome-shell/extensions/`)
   - the installed package list.
3. `apt-cache search` / `apt-cache show` on this host is allowed, to see
   which `gnome-shell-extension-*` packages Debian 13 offers.

The effective value of a setting is: schema default → vendor override →
Anemone keyfile. Report the effective value and where it comes from.

## What to inventory

**First view and movement**
- What the session shows after login: Overview or desktop. Is there a
  setting for this? If not, which Debian-packaged extensions address it?
- Hot corner, number of workspaces (dynamic or fixed), dash/favourites
  (`favorite-apps`), app grid.

**VAR (where do I find things)**
- Shell search: which search providers are installed, and the settings
  under `org.gnome.desktop.search-providers`.
- File indexing: is localsearch/tinysparql installed, which folders are
  indexed, and how Nautilus search is configured.

**NÄR (when do things happen)**
- Top bar clock settings, the calendar in the clock popup, and whether a
  calendar app or evolution-data-server is installed. Do notifications
  appear in the clock popup?

**VEM (which people belong to my work)**
- Is a contacts app installed? Does any installed app expose contacts to
  Shell search?

**VAD (what am I working on)**
- Recent files (`org.gnome.desktop.privacy`), standard folders, Nautilus.

**SNABBFÅNGST (capture something before I lose it)**
- Is there any installed app or Shell feature that could serve as a note
  or quick capture?

## Deliverable

`docs/design/desktop/01-2-gap-analysis.md`, written in **Swedish**. For
each area, a table with these columns:

| Behov | Vad GNOME erbjuder i dag | Källa (fil / nyckel / paket) | Förslag till klassning | Säkerhet |

- **Förslag till klassning:** one of BEHÅLL / KONFIGURERA / EXTENSION /
  EGEN KOMPONENT / AVSTÅ, with a short reason. These are proposals; Lars
  decides.
- **Säkerhet:** either "statiskt verifierad" (static fact from the files)
  or "kräver körande session" (runtime behaviour you couldn't verify).

End the document with a section **"Att verifiera i körande session"**: a
short checklist, at most 10 points, that Lars can work through by hand in
`anemone-test`.

## Acceptance criteria

- Every row cites a concrete source: file path, schema key or package.
- Static facts and runtime assumptions are clearly separated.
- The question of Overview at startup is explicitly answered: is there a
  key, and what are the alternatives?
- No proposal requires patching GNOME Shell. Anything that would is
  marked "arkitekturbeslut".
- Follow the decision order in CLAUDE.md for each need. Don't jump to
  EGEN KOMPONENT when an earlier step could work.

## Constraints

- Read-only. Don't change the chroot. No sudo, no build, no VM, no
  package installs.
- No dconf keyfiles, extensions or other implementation, even if the
  solution seems obvious. That is 01.3.
- The only commit is the analysis document.
