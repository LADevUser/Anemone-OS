#!/usr/bin/env bash
set -euo pipefail

# Anemone development helper
#
# RUN ON: Veriton KVM host
#
# Starts anemone-test using the currently published
# /var/lib/libvirt/images/anemone/iso/anemone-os-latest.iso.
#
# If the VM is already running it is shut down first. A full stop/start is
# intentional: QEMU must reopen the CD-ROM image to pick up a newly published
# target behind the anemone-os-latest.iso symlink.

VM_NAME="anemone-test"
ISO_LINK="/var/lib/libvirt/images/anemone/iso/anemone-os-latest.iso"

if [ ! -e "$ISO_LINK" ]; then
    echo "ERROR: Missing Anemone ISO:"
    echo "  $ISO_LINK"
    exit 1
fi

echo "== Start Anemone test VM =="
echo "VM:  $VM_NAME"
echo "ISO: $(readlink -f "$ISO_LINK")"
echo

STATE="$(sudo virsh domstate "$VM_NAME" 2>/dev/null || true)"

if [ "$STATE" = "running" ] || [ "$STATE" = "kör" ]; then
    echo "Test VM is running."
    echo "Requesting clean shutdown..."

    sudo virsh shutdown "$VM_NAME"

    for _ in {1..30}; do
        STATE="$(sudo virsh domstate "$VM_NAME" 2>/dev/null || true)"

        if [ "$STATE" = "shut off" ] || [ "$STATE" = "avstängd" ]; then
            break
        fi

        sleep 1
    done

    STATE="$(sudo virsh domstate "$VM_NAME" 2>/dev/null || true)"

    if [ "$STATE" != "shut off" ] && [ "$STATE" != "avstängd" ]; then
        echo "ERROR: VM did not shut down within 30 seconds."
        echo "No forced destroy was performed."
        exit 1
    fi
fi

echo "Starting $VM_NAME..."
sudo virsh start "$VM_NAME"

echo
echo "Block devices:"
sudo virsh domblklist "$VM_NAME"

echo
echo "Display:"
sudo virsh domdisplay "$VM_NAME"

echo
echo "Test VM started."
