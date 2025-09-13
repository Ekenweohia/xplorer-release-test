#!/usr/bin/env bash
set -euo pipefail
IFS=$'\n\t'

# scripts/linux-kiosk.sh

log() {
  echo "[linux-kiosk] $*"
}

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 /path/to/SparkXplorer.AppImage"
  exit 1
fi

APPIMAGE="$1"
DEST="/opt/SparkXplorer"
BINNAME="SparkXplorer"
DESKTOP_FILE="/usr/share/applications/sparkxplorer.desktop"
ICON_PATH="/opt/SparkXplorer/resources/app/icon.png"  # Update to your actual icon

log "Installing AppImage to $DEST/$BINNAME"
install -d "$DEST"
install -m 0755 "$APPIMAGE" "$DEST/$BINNAME"

log "Writing desktop entry to $DESKTOP_FILE"
cat > "$DESKTOP_FILE" <<EOF
[Desktop Entry]
Name=SparkXplorer
Comment=Kid‑friendly locked‑down browser
Exec=$DEST/$BINNAME
Icon=$ICON_PATH
Terminal=false
Type=Application
Categories=Utility;Education;
EOF

log "Updating desktop database"
if command -v update-desktop-database &>/dev/null; then
  update-desktop-database /usr/share/applications
else
  log "update-desktop-database not found; skipping"
fi

log "Blocking global shortcuts for kiosk session"
/usr/bin/xmodmap -e "keycode 64 = NoSymbol"   # Alt_L
/usr/bin/xmodmap -e "keycode 108 = NoSymbol"  # Alt_R
/usr/bin/xmodmap -e "keycode 23 = NoSymbol"   # Tab (blocks Alt+Tab)
/usr/bin/xmodmap -e "keycode 133 = NoSymbol"  # Super_L (Win)
/usr/bin/xmodmap -e "keycode 134 = NoSymbol"  # Super_R

log "linux-kiosk.sh completed successfully"
