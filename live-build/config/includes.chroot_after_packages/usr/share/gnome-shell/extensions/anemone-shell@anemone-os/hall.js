// SPDX-License-Identifier: GPL-2.0-or-later
//
// anemone-shell: the hall (hallen), the always-visible band at the bottom
// of the primary monitor. Spike 01.4: the hall is born with one door, Sök.
// Spike 01.5: the second door, the bowl (skålen) for Aktiva resurser
// (bowl.js).
//
// Fixed addresses: nothing ever moves. The other doors are reserved but
// empty, so that every door already stands where it will stand when the
// rest arrive:
//
//   [Platser] [Sök] [Kontakt]  ...flexible space...  [Aktiva resurser] [Lyktan]
//
// The hall belongs to the working day: it fades out while the Overview
// (the back room) is showing, and back in when it hides. Its reserved space
// stays, so windows never jump.
//
// Public Shell API only (GNOME Shell 48): LayoutManager.addChrome(),
// primaryMonitor and 'monitors-changed'; Overview.focusSearch(), hide(),
// visible, 'showing', 'hiding' and 'hidden', and ANIMATION_TIME;
// Main.modalCount; CtrlAltTabManager.addGroup(); Shell.BlurEffect.
// The bowl lists its own API in bowl.js.
// Colours and sizes live in stylesheet.css.

import Clutter from 'gi://Clutter';
import Shell from 'gi://Shell';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as Overview from 'resource:///org/gnome/shell/ui/overview.js';

import {Bowl} from './bowl.js';

// Blur radius for the frosted glass. 12 is Shell.BlurEffect's MAX_RADIUS:
// the 48 px high hall is never downscaled, so a larger radius only costs
// more. Set to 0 to fall back to the translucent tint alone.
const BLUR_RADIUS = 12;

export class Hall {
    // iconsDir: the extension's icons/ folder (Gio.File), for the bowl.
    constructor(iconsDir) {
        this.actor = new St.BoxLayout({
            name: 'anemoneHall',
            style_class: 'anemone-hall',
            reactive: true,
        });

        // Frosted glass: blur what lies beneath the hall. The tint in
        // stylesheet.css is painted on top and alone carries the contrast.
        if (BLUR_RADIUS > 0) {
            this.actor.add_effect(new Shell.BlurEffect({
                mode: Shell.BlurMode.BACKGROUND,
                radius: BLUR_RADIUS,
                brightness: 1.0,
            }));
        }

        // Left group: Platser · Sök · Kontakt.
        const doors = new St.BoxLayout({style_class: 'anemone-hall-group'});
        doors.add_child(this._reservedSlot());
        const searchDoor = this._searchDoor();
        doors.add_child(searchDoor);
        doors.add_child(this._reservedSlot());
        this.actor.add_child(doors);

        // The flexible space between the groups.
        this.actor.add_child(new St.Widget({x_expand: true}));

        // Right group: Aktiva resurser (the bowl) · Lyktan, the lantern
        // outermost and still reserved.
        const resources = new St.BoxLayout({style_class: 'anemone-hall-group'});
        this._bowl = new Bowl(iconsDir);
        resources.add_child(this._bowl.actor);
        resources.add_child(this._reservedSlot());
        this.actor.add_child(resources);

        // Every door in the hall, for _fade().
        this._doors = [searchDoor, this._bowl.actor];

        // Chrome along the bottom edge: the strut keeps maximised windows
        // above the hall, and trackFullscreen hides it only for real
        // fullscreen (js/ui/layout.js, as Shell does for its top bar).
        Main.layoutManager.addChrome(this.actor, {
            affectsStruts: true,
            trackFullscreen: true,
        });

        // Keyboard access: Ctrl+Alt+Tab lists the hall (js/ui/panel.js does
        // the same for the top bar). Removed when the actor is destroyed.
        Main.ctrlAltTabManager.addGroup(this.actor, 'Hallen',
            'system-search-symbolic');

        // Stay on the primary monitor's bottom edge.
        Main.layoutManager.connectObject('monitors-changed',
            () => this._place(), this);
        this.actor.connect('notify::height', () => this._place());
        this._place();

        // Step aside for the Overview, in step with its own animation.
        // Lars's decision after the 01.4 session test: otherwise the dash
        // shows through the glass.
        Main.overview.connectObject(
            'showing', () => this._fade(false),
            'hiding', () => this._fade(true), this);
        if (Main.overview.visible)
            this._fade(false, 0);
    }

    destroy() {
        this._stopEscapeHome();
        Main.layoutManager.disconnectObject(this);
        Main.overview.disconnectObject(this);

        // The bowl first: it lets go of its windows, its list and its hover
        // text, which live outside the hall's actor tree.
        this._bowl.destroy();
        this._bowl = null;

        // Destroying the chrome actor untracks it and frees the strut.
        this.actor.destroy();
        this.actor = null;
    }

    _place() {
        const monitor = Main.layoutManager.primaryMonitor;
        if (!monitor || !this.actor)
            return;

        this.actor.set_width(monitor.width);
        this.actor.set_position(monitor.x,
            monitor.y + monitor.height - this.actor.height);
    }

    // Fade the hall in or out. Only its opacity changes: the strut and the
    // position stay. A faded hall takes no clicks or keyboard focus, so
    // no invisible door can be hit in the Overview (a door that is
    // switched off also closes what it has open, see bowl.js). The blur
    // fades with it (Shell.BlurEffect follows the actor's paint opacity).
    _fade(shown, duration = Overview.ANIMATION_TIME) {
        for (const door of this._doors) {
            door.reactive = shown;
            door.can_focus = shown;
        }
        this.actor.ease({
            opacity: shown ? 255 : 0,
            duration,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        });
    }

    // An empty, invisible slot that keeps the width of a door.
    _reservedSlot() {
        return new St.Widget({
            style_class: 'anemone-hall-door',
            opacity: 0,
        });
    }

    _searchDoor() {
        const label = new St.Label({
            text: 'Sök',
            y_align: Clutter.ActorAlign.CENTER,
        });

        const content = new St.BoxLayout({
            style_class: 'anemone-hall-door-content',
            x_align: Clutter.ActorAlign.CENTER,
        });
        content.add_child(new St.Icon({
            icon_name: 'system-search-symbolic',
            style_class: 'anemone-hall-door-icon',
        }));
        content.add_child(label);

        const door = new St.Button({
            style_class: 'anemone-hall-door',
            child: content,
            can_focus: true,
            accessible_name: 'Sök',
            label_actor: label,
        });

        // Click, Enter or Space: open GNOME's search, cursor in the field.
        // Deliberately temporary until Anemone has its own search room.
        door.connect('clicked', () => {
            Main.overview.focusSearch();
            this._startEscapeHome();
        });

        return door;
    }

    // Lars's decision: when search was opened from the door, one Esc goes
    // straight back to the desktop. In vanilla Shell the first Esc after
    // typing only clears the search (js/ui/searchController.js). The
    // capture phase sees Esc before the search controller does. Overview
    // opened any other way (Super, hot corner) is left untouched.
    _startEscapeHome() {
        // Never hold on to Esc outside the Overview (e.g. if it could not
        // open): the handler would otherwise swallow Esc in applications.
        if (this._escapeId || !Main.overview.visible)
            return;

        this._escapeId = global.stage.connect('captured-event::key',
            (_stage, event) => {
                if (!Main.overview.visible) {
                    this._stopEscapeHome();
                    return Clutter.EVENT_PROPAGATE;
                }

                if (event.type() !== Clutter.EventType.KEY_PRESS ||
                    event.get_key_symbol() !== Clutter.KEY_Escape ||
                    Main.modalCount > 1)
                    return Clutter.EVENT_PROPAGATE;

                Main.overview.hide();
                return Clutter.EVENT_STOP;
            });

        this._hiddenId = Main.overview.connect('hidden',
            () => this._stopEscapeHome());
    }

    _stopEscapeHome() {
        if (this._escapeId) {
            global.stage.disconnect(this._escapeId);
            this._escapeId = null;
        }
        if (this._hiddenId) {
            Main.overview.disconnect(this._hiddenId);
            this._hiddenId = null;
        }
    }
}
