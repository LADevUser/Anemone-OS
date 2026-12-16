// SPDX-License-Identifier: GPL-2.0-or-later
//
// anemone-shell: Anemone's behaviour in GNOME Shell.
// Spike 01.3b: the session starts on the desktop instead of the Overview.
// Spike 01.4: the hall, the always-visible band at the bottom (hall.js).
// Spike 01.5: the hall's second door, the bowl (bowl.js).

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {Hall} from './hall.js';

export default class AnemoneShellExtension extends Extension {
    enable() {
        // Start on the desktop, but only while GNOME Shell is starting up.
        // When enabled later (after unlock, or by hand) that part does
        // nothing.
        // Private API: LayoutManager._startingUp (js/ui/layout.js, 48.x).
        if (Main.layoutManager._startingUp)
            this._startOnDesktop();

        // The hall is there whenever the extension is enabled. Shell turns
        // the extension off on the lock screen, so the hall is not shown
        // there.
        this._hall = new Hall(this.dir.get_child('icons'));
    }

    disable() {
        // Removes the hall completely and frees its reserved space.
        this._hall?.destroy();
        this._hall = null;

        this._restore();
    }

    _startOnDesktop() {
        // LayoutManager._startupAnimationSession() opens the Overview only
        // if sessionMode.hasOverview is true. Hide it for the startup
        // animation and give it back as soon as startup is complete.
        this._savedHasOverview = Main.sessionMode.hasOverview;
        this._savedMode = Main.sessionMode.currentMode;
        Main.sessionMode.hasOverview = false;

        this._startupCompleteId = Main.layoutManager.connect(
            'startup-complete', () => this._restore());
    }

    _restore() {
        if (this._startupCompleteId) {
            Main.layoutManager.disconnect(this._startupCompleteId);
            this._startupCompleteId = null;
        }

        if (this._savedHasOverview === undefined)
            return;

        // A session mode change during startup re-applies the mode's own
        // value; only put ours back if the mode is still the same.
        if (Main.sessionMode.currentMode === this._savedMode)
            Main.sessionMode.hasOverview = this._savedHasOverview;

        this._savedHasOverview = undefined;
        this._savedMode = undefined;
    }
}
