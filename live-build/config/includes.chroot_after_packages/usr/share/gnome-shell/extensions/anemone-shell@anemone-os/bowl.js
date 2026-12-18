// SPDX-License-Identifier: GPL-2.0-or-later
//
// anemone-shell: the bowl (skålen), the hall's door for Aktiva resurser.
// Spike 01.5.
//
// The fruit bowl by the front door. Two states, never more:
//   - nothing is open      -> an empty bowl
//   - something is open    -> the same bowl with one apple in it
// Always one apple, whether one window or twenty is open: no numbers, no
// badges, no animation that calls for attention.
//
// A click on the bowl with an apple opens a list that rises out of the
// hall: one row per window, the document's name first, in the order the
// windows were opened. The only thing the list does is take you there.
// A click on the empty bowl does nothing; the empty bowl is the answer.
//
// What counts as open: normal application windows, minimised ones too, on
// every workspace. Dialogs and other windows that belong to a parent, and
// skip-taskbar windows, do not count. Browsers are binders: one window is
// one row, whatever its tabs.
//
// Public Shell API only (GNOME Shell 48 / mutter 48):
//   Meta.Display list_all_windows() and 'window-created'; Meta.Window
//   get_window_type(), skip_taskbar, is_attached_dialog(),
//   get_transient_for(), get_stable_sequence(), title, 'unmanaging';
//   Meta.Laters; Shell.WindowTracker; Main.activateWindow();
//   PopupMenu.PopupMenu, PopupMenuManager, PopupMenuSection and
//   PopupBaseMenuItem; AnimationUtils.ensureActorVisibleInScrollView();
//   LayoutManager.addChrome() and getWorkAreaForMonitor().

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import St from 'gi://St';

import * as AnimationUtils from 'resource:///org/gnome/shell/misc/animationUtils.js';
import * as BoxPointer from 'resource:///org/gnome/shell/ui/boxpointer.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

// Canonical text (Lars): the hover text, the list's heading and the
// door's accessible name. Copy character for character.
const BOWL_TEXT = 'Det du har framme';

// Canonical text (Lars): the bowl door's word, shown next to the icon as
// Sök shows its own. Copy character for character.
const BOWL_WORD = 'Framme';

// The hover text behaves like the dash's labels (js/ui/dash.js).
const HOVER_TIMEOUT = 300;
const HOVER_SHOW_TIME = 150;
const HOVER_HIDE_TIME = 100;

const ROW_ICON_SIZE = 24;
// The program's name is quieter than the document's: smaller, and at
// 88 % opacity. Against Shell 48's dark popup menu (white text) that is
// 9.73:1 on a row at rest (#36363a), 6.35:1 hovered or focused, and
// 4.64:1 at worst while a row is pressed: at least 4.5:1 in every state.
// 70 % fell to 3.60:1 there.
const APP_NAME_OPACITY = 224;

// Placeholder drawings, replaced by the real ones with *Hallens glans*.
// An SVG must start with <svg: St loads a Gio.FileIcon as a stream
// without its file name (st-icon-theme.c), so gdk-pixbuf only has the
// first bytes to tell it is an SVG. An XML declaration and a long comment
// first pushed <svg past the 256 bytes the MIME sniffing looks at, and
// the apple never loaded (spike 01.5, first session test).
const ICON_EMPTY = 'placeholder-skalen-tom.svg';
const ICON_APPLE = 'placeholder-skalen-applet.svg';

// Does this window count as something the user has out on her desk?
// NORMAL leaves out dialogs, menus, docks and the desktop; attached
// dialogs are always MODAL_DIALOG, the check is only a guard. A window
// with a parent (on Wayland, a non-modal dialog stays NORMAL) belongs to
// its parent's row.
function isCounted(window) {
    return window.get_window_type() === Meta.WindowType.NORMAL &&
        !window.skip_taskbar &&
        !window.is_attached_dialog() &&
        !window.get_transient_for();
}

// The document's name from a window title: cut at the last " — ", " – "
// or " - " if what follows names the program (shares a word with the
// app's name, e.g. "Mozilla Firefox" and "Firefox ESR"). Anything else is
// shown as it is: a longer title is never wrong.
const SEPARATORS = [' — ', ' – ', ' - '];

function words(text) {
    return text.toLowerCase().split(/[^\p{L}\p{N}]+/u)
        .filter(w => w.length >= 3);
}

function documentName(title, appName) {
    if (!title)
        return appName;

    let cut = -1, sepLength = 0;
    for (const sep of SEPARATORS) {
        const i = title.lastIndexOf(sep);
        if (i > cut) {
            cut = i;
            sepLength = sep.length;
        }
    }
    if (cut <= 0)
        return title;

    const appWords = new Set(words(appName));
    const tail = title.slice(cut + sepLength);
    if (!words(tail).some(w => appWords.has(w)))
        return title;

    return title.slice(0, cut).trim() || title;
}

// One row in the list: the program's icon, the document's name, and the
// program's name smaller and quieter below it.
const WindowRow = GObject.registerClass(
class WindowRow extends PopupMenu.PopupBaseMenuItem {
    _init(window) {
        super._init({style_class: 'anemone-bowl-row'});
        this.window = window;

        const app = Shell.WindowTracker.get_default().get_window_app(window);
        this._appName = app?.get_name() ?? '';

        this.add_child(app
            ? app.create_icon_texture(ROW_ICON_SIZE)
            : new St.Icon({
                icon_name: 'application-x-executable',
                icon_size: ROW_ICON_SIZE,
            }));

        const text = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._title = new St.Label({style_class: 'anemone-bowl-row-title'});
        text.add_child(this._title);
        // Quieter than the document's name. St has no CSS opacity.
        this._app = new St.Label({
            style_class: 'anemone-bowl-row-app',
            text: this._appName,
            opacity: APP_NAME_OPACITY,
        });
        text.add_child(this._app);
        this.add_child(text);

        // Titles change (a new tab in front, a document saved under a new
        // name). Disconnected automatically when the row is destroyed.
        window.connectObject('notify::title', () => this._syncTitle(), this);
        this._syncTitle();
    }

    _syncTitle() {
        const title = this.window.title ?? '';
        const name = documentName(title, this._appName);
        this._title.text = name;
        this.accessible_name = title || this._appName;

        // A program without a document (Kalkylator, Kalender) is named
        // once, not twice (Lars, after the first session test).
        this._app.visible =
            name.trim().toLowerCase() !== this._appName.trim().toLowerCase();
    }
});

export class Bowl {
    constructor(iconsDir) {
        // Two icons, one shown at a time: each keeps its own texture, and
        // the state only switches which one is visible. Swapping one
        // icon's gicon showed the old texture until the new one loaded,
        // and nothing at all once the load had failed.
        this._emptyIcon = new St.Icon({
            style_class: 'anemone-bowl-icon',
            gicon: new Gio.FileIcon({file: iconsDir.get_child(ICON_EMPTY)}),
        });
        this._appleIcon = new St.Icon({
            style_class: 'anemone-bowl-icon',
            gicon: new Gio.FileIcon({file: iconsDir.get_child(ICON_APPLE)}),
            visible: false,
        });

        const content = new St.BoxLayout({
            style_class: 'anemone-hall-door-content',
            x_align: Clutter.ActorAlign.CENTER,
        });
        content.add_child(this._emptyIcon);
        content.add_child(this._appleIcon);
        content.add_child(new St.Label({
            text: BOWL_WORD,
            y_align: Clutter.ActorAlign.CENTER,
        }));

        // The common door: same width, hover and focus look as Sök.
        this.actor = new St.Button({
            style_class: 'anemone-hall-door',
            child: content,
            can_focus: true,
            track_hover: true,
            accessible_name: BOWL_TEXT,
        });

        // Keyboard: Enter, Space or Up opens the list with the top row
        // focused. Connected BEFORE the PopupMenu is created, so this
        // handler runs first and stops the event: PopupMenu's own source
        // handler would toggle the list without asking, also on the empty
        // bowl.
        this.actor.connect('key-press-event', (_actor, event) => {
            const state = event.get_state() & Clutter.ModifierType.MODIFIER_MASK &
                ~Clutter.ModifierType.LOCK_MASK & ~Clutter.ModifierType.MOD2_MASK;
            const symbol = event.get_key_symbol();
            if (state || ![Clutter.KEY_Return, Clutter.KEY_KP_Enter,
                Clutter.KEY_ISO_Enter, Clutter.KEY_space,
                Clutter.KEY_Up].includes(symbol))
                return Clutter.EVENT_PROPAGATE;

            this._open(true);
            return Clutter.EVENT_STOP;
        });
        this.actor.connect('clicked', () => this._open(false));

        // A door that is switched off (the hall fading for the Overview)
        // closes its list and its hover text.
        this.actor.connect('notify::reactive', () => {
            if (!this.actor.reactive)
                this._menu.close(BoxPointer.PopupAnimation.NONE);
            this._syncHoverText();
        });

        this._buildList();
        this._buildHoverText();

        // Follow the windows: every window is watched until it goes, the
        // state is computed from those that count.
        this._windows = new Set();
        this._shownWindows = [];
        global.display.connectObject('window-created',
            (_display, window) => this._watch(window), this);
        global.display.list_all_windows().forEach(w => this._watch(w));
        this._sync();
    }

    destroy() {
        if (this._laterId) {
            global.compositor.get_laters().remove(this._laterId);
            this._laterId = 0;
        }
        if (this._hoverTimeoutId) {
            GLib.source_remove(this._hoverTimeoutId);
            this._hoverTimeoutId = 0;
        }

        global.display.disconnectObject(this);
        this._windows.forEach(w => w.disconnectObject(this));
        this._windows.clear();

        // Destroying the menu also removes it from its manager (and ends
        // the modal grab if it is open).
        this._menu.destroy();
        this._hoverText.destroy();
        this.actor.destroy();
        this.actor = null;
    }

    _watch(window) {
        if (this._windows.has(window))
            return;

        this._windows.add(window);
        window.connectObject(
            'unmanaging', () => {
                window.disconnectObject(this);
                this._windows.delete(window);
                this._queueSync();
            },
            'notify::window-type', () => this._queueSync(),
            'notify::skip-taskbar', () => this._queueSync(), this);
        this._queueSync();
    }

    // Re-evaluate once, before the next frame: a Wayland window can get
    // its parent just after it is created, and transient-for has no
    // notify signal.
    _queueSync() {
        if (this._laterId)
            return;

        this._laterId = global.compositor.get_laters().add(
            Meta.LaterType.BEFORE_REDRAW, () => {
                this._laterId = 0;
                this._sync();
                return GLib.SOURCE_REMOVE;
            });
    }

    // The windows that count, in the order they were opened. The stable
    // sequence is assigned once, at creation, and only ever increases.
    _countedWindows() {
        return [...this._windows].filter(isCounted)
            .sort((a, b) => a.get_stable_sequence() - b.get_stable_sequence());
    }

    _sync() {
        const windows = this._countedWindows();
        this._appleIcon.visible = windows.length > 0;
        this._emptyIcon.visible = !this._appleIcon.visible;

        // The open list never shows a dead row: the row goes, the list
        // stays, so that the user is not thrown out of what she is
        // reading. Only when the last window has gone does it close.
        if (!this._menu.isOpen)
            return;
        if (windows.length === 0)
            this._menu.close(BoxPointer.PopupAnimation.FULL);
        else
            this._fillList(windows);
    }

    _buildList() {
        // The arrow on the bottom side: the list opens above the door and
        // rises out of the hall.
        this._menu = new PopupMenu.PopupMenu(this.actor, 0.5, St.Side.BOTTOM);
        this._menu.box.add_style_class_name('anemone-bowl-list');
        this._menu.box.add_child(new St.Label({
            style_class: 'anemone-bowl-heading',
            text: BOWL_TEXT,
        }));

        // The rows scroll once the list reaches its max height (set on
        // open). Overlay scrollbars take no width when there is no need.
        this._section = new PopupMenu.PopupMenuSection();
        this._scrollView = new St.ScrollView({
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC,
            overlay_scrollbars: true,
            child: this._section.actor,
        });
        this._menu.box.add_child(this._scrollView);
        this._rows = [];

        Main.uiGroup.add_child(this._menu.actor);
        this._menu.actor.hide();

        // The manager holds the modal grab while the list is open and
        // closes it on Esc and on a click outside.
        this._menuManager = new PopupMenu.PopupMenuManager(this.actor);
        this._menuManager.addMenu(this._menu);

        this._menu.connect('open-state-changed', (_menu, open) => {
            if (open)
                this.actor.add_style_pseudo_class('active');
            else
                this.actor.remove_style_pseudo_class('active');
            this._syncHoverText();
        });
    }

    _open(byKeyboard) {
        if (this._menu.isOpen || !this.actor.reactive)
            return;

        // The empty bowl is already the answer.
        const windows = this._countedWindows();
        if (windows.length === 0)
            return;

        // Fresh rows on every open: no hover state left from last time.
        this._shownWindows = [];
        this._fillList(windows);

        // About half the work area, as panel menus compute their height
        // (js/ui/panelMenu.js): work area in physical, CSS in logical px.
        const workArea = Main.layoutManager.getWorkAreaForMonitor(
            Main.layoutManager.primaryIndex);
        const scale = St.ThemeContext.get_for_stage(global.stage).scale_factor;
        this._scrollView.style =
            `max-height: ${Math.round(workArea.height / 2 / scale)}px;`;

        this._menu.open(BoxPointer.PopupAnimation.FULL);
        if (byKeyboard)
            this._rows[0]?.grab_key_focus();
    }

    // (Re)build the rows. Skipped when the windows are the same, so the
    // scroll position and focus stay. Keeps focus on the same window.
    _fillList(windows) {
        if (windows.length === this._shownWindows.length &&
            windows.every((w, i) => w === this._shownWindows[i]))
            return;

        const focus = global.stage.get_key_focus();
        const focusedRow = this._rows.find(r => r === focus);

        this._section.removeAll();
        this._shownWindows = windows;
        this._rows = windows.map(window => {
            const row = new WindowRow(window);
            row.connect('activate', (_row, event) => {
                Main.activateWindow(window, event?.get_time());
                this._menu.close(BoxPointer.PopupAnimation.FULL);
            });
            row.connect('key-focus-in', () =>
                AnimationUtils.ensureActorVisibleInScrollView(this._scrollView, row));
            this._section.addMenuItem(row);
            return row;
        });

        if (focusedRow) {
            const row = this._rows.find(r => r.window === focusedRow.window) ??
                this._rows[0];
            row?.grab_key_focus();
        }
    }

    // The hover text, as the dash shows its labels: the theme's own
    // dash-label, above the door, after a short delay.
    _buildHoverText() {
        this._hoverText = new St.Label({
            style_class: 'dash-label',
            text: BOWL_TEXT,
        });
        this._hoverText.hide();
        Main.layoutManager.addChrome(this._hoverText);

        this.actor.connect('notify::hover', () => this._syncHoverText());
    }

    _syncHoverText() {
        const wanted = this.actor?.hover && this.actor.reactive &&
            !this._menu?.isOpen;

        if (wanted) {
            if (this._hoverTimeoutId || this._hoverText.visible)
                return;
            this._hoverTimeoutId = GLib.timeout_add(GLib.PRIORITY_DEFAULT,
                HOVER_TIMEOUT, () => {
                    this._hoverTimeoutId = 0;
                    this._showHoverText();
                    return GLib.SOURCE_REMOVE;
                });
            return;
        }

        if (this._hoverTimeoutId) {
            GLib.source_remove(this._hoverTimeoutId);
            this._hoverTimeoutId = 0;
        }
        if (this._hoverText?.visible) {
            this._hoverText.ease({
                opacity: 0,
                duration: HOVER_HIDE_TIME,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                onComplete: () => this._hoverText.hide(),
            });
        }
    }

    _showHoverText() {
        const label = this._hoverText;
        label.opacity = 0;
        label.show();

        // Centred above the door, kept on the stage.
        const [stageX, stageY] = this.actor.get_transformed_position();
        const doorWidth = this.actor.allocation.get_width();
        const x = Math.clamp(stageX + Math.floor((doorWidth - label.width) / 2),
            0, global.stage.width - label.width);
        const yOffset = label.get_theme_node().get_length('-y-offset');
        label.set_position(x, stageY - label.height - yOffset);

        label.ease({
            opacity: 255,
            duration: HOVER_SHOW_TIME,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        });
    }
}
