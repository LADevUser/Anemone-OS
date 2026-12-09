#!/usr/bin/env bash
set -euo pipefail

# Anemone development helper
#
# RUN ON: any workstation with SSH access to Veriton
#
# Creates a temporary SSH tunnel to the Veriton host and opens the
# anemone-test SPICE display in Remote Viewer: a native `remote-viewer`
# from PATH if available, otherwise the Flatpak app.
#
# The SPICE server remains bound only to localhost on Veriton.
# Nothing is exposed directly on the LAN.
#
# ANEMONE_VERITON_SSH is required (kept out of the repo); ports are optional:
#   ANEMONE_VERITON_SSH=user@host \
#   ANEMONE_SPICE_PORT=5900 \
#   ./scripts/dev-view-test-vm.sh

VERITON_SSH="${ANEMONE_VERITON_SSH:?Set ANEMONE_VERITON_SSH=user@host for the Veriton KVM host}"
REMOTE_SPICE_PORT="${ANEMONE_SPICE_PORT:-5900}"

# Use a different local port so that a local SPICE/QEMU instance on the
# workstation is unlikely to collide with the tunnel.
LOCAL_SPICE_PORT="${ANEMONE_LOCAL_SPICE_PORT:-15900}"

VIEWER_APP="org.virt_manager.virt-viewer"

command -v ssh >/dev/null 2>&1 || {
    echo "ERROR: ssh is not installed."
    exit 1
}

if command -v remote-viewer >/dev/null 2>&1; then
    VIEWER_CMD=(remote-viewer)
    VIEWER_DESC="remote-viewer (native)"
elif command -v flatpak >/dev/null 2>&1 \
    && flatpak info "$VIEWER_APP" >/dev/null 2>&1; then
    VIEWER_CMD=(flatpak run "$VIEWER_APP")
    VIEWER_DESC="$VIEWER_APP (Flatpak)"
else
    echo "ERROR: No Remote Viewer found."
    echo
    echo "Install one of:"
    echo "  - remote-viewer from your distribution (e.g. apt install virt-viewer)"
    echo "  - the Flatpak: flatpak install flathub $VIEWER_APP"
    exit 1
fi

echo "== Anemone graphical test session =="
echo "Veriton:     $VERITON_SSH"
echo "Remote port: $REMOTE_SPICE_PORT"
echo "Local port:  $LOCAL_SPICE_PORT"
echo "Viewer:      $VIEWER_DESC"
echo

echo "Opening SSH tunnel..."

ssh \
    -N \
    -L "${LOCAL_SPICE_PORT}:127.0.0.1:${REMOTE_SPICE_PORT}" \
    "$VERITON_SSH" &

TUNNEL_PID=$!

cleanup() {
    if kill -0 "$TUNNEL_PID" 2>/dev/null; then
        kill "$TUNNEL_PID" 2>/dev/null || true
        wait "$TUNNEL_PID" 2>/dev/null || true
    fi
}

trap cleanup EXIT INT TERM

sleep 1

if ! kill -0 "$TUNNEL_PID" 2>/dev/null; then
    echo "ERROR: SSH tunnel terminated unexpectedly."
    exit 1
fi

echo "Opening Remote Viewer..."

"${VIEWER_CMD[@]}" \
    "spice://127.0.0.1:${LOCAL_SPICE_PORT}"

echo
echo "Viewer closed."
