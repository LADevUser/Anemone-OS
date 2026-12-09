#!/usr/bin/env bash
set -euo pipefail

# Anemone development helper
#
# RUN ON: dev-builder
#
# Publishes the most recently built Anemone ISO to the Veriton KVM host.
#
# The builder cannot write directly to /var/lib/libvirt/images on the host,
# so files are first copied to /tmp and then installed using sudo on Veriton.
#
# Required: the Veriton SSH target (kept out of the repo):
#   ANEMONE_VERITON_SSH=user@host ./scripts/dev-publish-latest-iso.sh

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ARTIFACTS_DIR="$PROJECT_ROOT/artifacts"

VERITON_SSH="${ANEMONE_VERITON_SSH:?Set ANEMONE_VERITON_SSH=user@host for the Veriton KVM host}"
REMOTE_DIR="/var/lib/libvirt/images/anemone/iso"

LATEST_LINK="$ARTIFACTS_DIR/anemone-os-latest.iso"

if [ ! -L "$LATEST_LINK" ] && [ ! -f "$LATEST_LINK" ]; then
    echo "ERROR: No latest ISO found:"
    echo "  $LATEST_LINK"
    echo
    echo "Build Anemone first with:"
    echo "  ./scripts/build-anemone.sh"
    exit 1
fi

ISO_PATH="$(readlink -f "$LATEST_LINK")"
ISO_NAME="$(basename "$ISO_PATH")"
BUILD_INFO="${ISO_PATH%.iso}.build-info.txt"
BUILD_INFO_NAME="$(basename "$BUILD_INFO")"

echo "== Publish Anemone ISO =="
echo "Builder ISO: $ISO_PATH"
echo "Veriton:     $VERITON_SSH"
echo "Target:      $REMOTE_DIR/$ISO_NAME"
echo

LOCAL_SHA="$(sha256sum "$ISO_PATH" | awk '{print $1}')"

echo "Local SHA256:"
echo "  $LOCAL_SHA"
echo

echo "Copying ISO to Veriton staging area..."
scp "$ISO_PATH" "$VERITON_SSH:/tmp/$ISO_NAME"

if [ -f "$BUILD_INFO" ]; then
    echo "Copying build information..."
    scp "$BUILD_INFO" "$VERITON_SSH:/tmp/$BUILD_INFO_NAME"
fi

echo
echo "Installing artifact on Veriton..."
ssh -t "$VERITON_SSH" "
    set -e

    sudo mkdir -p '$REMOTE_DIR'

    sudo install \
        -o libvirt-qemu \
        -g libvirt-qemu \
        -m 0644 \
        '/tmp/$ISO_NAME' \
        '$REMOTE_DIR/$ISO_NAME'

    if [ -f '/tmp/$BUILD_INFO_NAME' ]; then
        sudo install \
            -o libvirt-qemu \
            -g libvirt-qemu \
            -m 0644 \
            '/tmp/$BUILD_INFO_NAME' \
            '$REMOTE_DIR/$BUILD_INFO_NAME'
    fi

    cd '$REMOTE_DIR'

    sudo ln -sfn \
        '$ISO_NAME' \
        anemone-os-latest.iso

    rm -f \
        '/tmp/$ISO_NAME' \
        '/tmp/$BUILD_INFO_NAME'
"

echo
echo "Verifying remote SHA256..."

REMOTE_SHA="$(
    # Client-side expansion of REMOTE_DIR/ISO_NAME is intentional.
    # shellcheck disable=SC2029
    ssh "$VERITON_SSH" \
        "sha256sum '$REMOTE_DIR/$ISO_NAME' | awk '{print \$1}'"
)"

echo "Local:  $LOCAL_SHA"
echo "Remote: $REMOTE_SHA"

if [ "$LOCAL_SHA" != "$REMOTE_SHA" ]; then
    echo "ERROR: SHA256 mismatch."
    exit 1
fi

echo
echo "Publish complete."
echo "Latest ISO on Veriton:"
echo "  $REMOTE_DIR/anemone-os-latest.iso"
