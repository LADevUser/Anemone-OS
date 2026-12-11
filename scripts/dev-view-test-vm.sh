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
# Before the tunnel opens, a preflight checks that Veriton can be reached
# over SSH and that SPICE is listening there (i.e. anemone-test runs).
# The script then waits up to SSH_TIMEOUT seconds for the local end of the
# tunnel to answer. Each failure stops with an explanation and a next step;
# see docs/operations/dev-loop.md.
#
# ANEMONE_VERITON_SSH is required (kept out of the repo); ports and the SSH
# timeout are optional. The route through the Tailscale channel can take
# well over 10 s, hence the generous default:
#   ANEMONE_VERITON_SSH=user@host \
#   ANEMONE_SPICE_PORT=5900 \
#   ANEMONE_SSH_TIMEOUT=30 \
#   ./scripts/dev-view-test-vm.sh

VERITON_SSH="${ANEMONE_VERITON_SSH:?Set ANEMONE_VERITON_SSH=user@host for the Veriton KVM host}"
REMOTE_SPICE_PORT="${ANEMONE_SPICE_PORT:-5900}"

# Use a different local port so that a local SPICE/QEMU instance on the
# workstation is unlikely to collide with the tunnel.
LOCAL_SPICE_PORT="${ANEMONE_LOCAL_SPICE_PORT:-15900}"

# Seconds to wait for SSH to connect (every preflight ssh call) and for the
# tunnel to come up.
SSH_TIMEOUT="${ANEMONE_SSH_TIMEOUT:-30}"

VIEWER_APP="org.virt_manager.virt-viewer"

for port in "$REMOTE_SPICE_PORT" "$LOCAL_SPICE_PORT"; do
    case "$port" in
        '' | *[!0-9]*)
            echo "ERROR: Port '$port' is not a number."
            echo "Check ANEMONE_SPICE_PORT and ANEMONE_LOCAL_SPICE_PORT."
            exit 1
            ;;
    esac
done

case "$SSH_TIMEOUT" in
    '' | *[!0-9]* | 0)
        echo "ERROR: ANEMONE_SSH_TIMEOUT '$SSH_TIMEOUT' is not a positive number of seconds."
        exit 1
        ;;
esac

SSH_PREFLIGHT_OPTS=(-o "ConnectTimeout=${SSH_TIMEOUT}" -o BatchMode=yes)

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
echo "SSH timeout: $SSH_TIMEOUT s"
echo

# --- Preflight ---------------------------------------------------------------

# 1. Can Veriton be reached? BatchMode: fail instead of prompting.
# ssh's stderr is captured so that a refused key login can be told apart
# from a host that cannot be reached at all.
echo "Checking that Veriton can be reached (up to $SSH_TIMEOUT s)..."

if ! SSH_ERROR="$(ssh "${SSH_PREFLIGHT_OPTS[@]}" "$VERITON_SSH" true 2>&1 >/dev/null)"; then
    if [ -n "$SSH_ERROR" ]; then
        echo "$SSH_ERROR"
    fi

    if [[ "$SSH_ERROR" == *"Permission denied"* ]]; then
        echo
        echo "ERROR: Veriton was reached, but key login was refused."
        echo "Set up key authentication for this user (see docs/operations/dev-loop.md), or load your key with ssh-add."
        exit 1
    fi

    echo
    echo "ERROR: Cannot reach Veriton via '$VERITON_SSH'."
    echo "Is Tailscale up / are you on the right network?"
    echo "(This check never asks for a password: if your SSH key has a"
    echo "passphrase, load it into ssh-agent first.)"
    echo
    echo "Next step: open the Tailscale channel to Veriton, then run this"
    echo "script again."
    exit 1
fi

# 2. Is SPICE listening on Veriton?
echo "Checking that anemone-test is running (SPICE on port $REMOTE_SPICE_PORT)..."

# The port is expanded locally on purpose; it was validated as a number above.
# shellcheck disable=SC2029
if ! SPICE_LISTENERS="$(ssh "${SSH_PREFLIGHT_OPTS[@]}" \
    "$VERITON_SSH" "ss -Hltn 'sport = :${REMOTE_SPICE_PORT}'")"; then
    echo
    echo "ERROR: Could not check for SPICE on Veriton ('ss' failed there)."
    exit 1
fi

if [ -z "$SPICE_LISTENERS" ]; then
    echo
    echo "ERROR: anemone-test does not seem to be running (no SPICE on port $REMOTE_SPICE_PORT)."
    echo
    echo "Next step: start it on Veriton with dev-start-test-vm.sh."
    echo "If the VM runs on another port, check 'sudo virsh domdisplay anemone-test'"
    echo "on Veriton and set ANEMONE_SPICE_PORT to that port."
    exit 1
fi

# --- Tunnel and viewer -------------------------------------------------------

echo "Opening SSH tunnel..."

# ExitOnForwardFailure: if the local port is already taken, ssh exits
# instead of running without a tunnel.
ssh \
    -N \
    -o ExitOnForwardFailure=yes \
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

# 3. Wait until the local end of the tunnel answers. /dev/tcp is a bash
# feature, so this works the same on Debian, Bazzite and FreeBSD.
echo "Waiting for the tunnel (up to $SSH_TIMEOUT s)..."

TUNNEL_UP=0

for ((i = 0; i < SSH_TIMEOUT; i++)); do
    if ! kill -0 "$TUNNEL_PID" 2>/dev/null; then
        echo
        echo "ERROR: SSH tunnel terminated unexpectedly."
        echo "Likely causes: local port $LOCAL_SPICE_PORT is already in use"
        echo "(set ANEMONE_LOCAL_SPICE_PORT to another port), or the SSH"
        echo "connection was refused."
        exit 1
    fi

    if (exec 3<>"/dev/tcp/127.0.0.1/${LOCAL_SPICE_PORT}") 2>/dev/null; then
        TUNNEL_UP=1
        break
    fi

    sleep 1
done

if [ "$TUNNEL_UP" -ne 1 ]; then
    echo
    echo "ERROR: The tunnel did not come up within $SSH_TIMEOUT s."
    echo "Likely causes: the connection to Veriton is slow or was interrupted,"
    echo "or anemone-test stopped after the check above."
    echo
    echo "Next step: check the Tailscale channel and that anemone-test is"
    echo "running, then run this script again."
    exit 1
fi

echo "Opening Remote Viewer..."

"${VIEWER_CMD[@]}" \
    "spice://127.0.0.1:${LOCAL_SPICE_PORT}"

echo
echo "Viewer closed."
