#!/bin/bash
# Ad-hoc signs the arm64 app and packs it into a compressed DMG, all on Linux.
set -e; R="$(cd "$(dirname "$0")/.." && pwd)"; V=1.0.0; T=${DEVTOOLS:-$HOME/devtools}; B=$T/libdmg-build-g90; TS=$(date +%s)
APP=$R/build/desktop/Scorchline-darwin-arm64/Scorchline.app; W=$R/build/mac; trash() { [ -e "$1" ] && mkdir -p "$R/_废弃/mac-$TS" && mv "$1" "$R/_废弃/mac-$TS/" || true; }
trash "$W"; mkdir -p "$W/stage" "$R/release"; cat > "$W/ent.plist" <<'P'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>com.apple.security.cs.allow-jit</key><true/><key>com.apple.security.cs.allow-unsigned-executable-memory</key><true/><key>com.apple.security.cs.disable-library-validation</key><true/></dict></plist>
P
cp -a "$APP" "$W/stage/"; "$T"/rcodesign-0.29.0/rcodesign sign --entitlements-xml-path "$W/ent.plist" "$W/stage/Scorchline.app" > "$W/sign.log" 2>&1 || { tail -5 "$W/sign.log"; exit 1; }
ln -s /Applications "$W/stage/Applications"
MB=$(( $(du -sm "$W/stage" | cut -f1) * 11 / 10 + 40 )); truncate -s ${MB}M "$W/a.hfs"; cd "$W"
"$T/bin/toolbox" mkfs.hfsplus -v Scorchline a.hfs > mkfs.log; "$B/hfs/hfsplus" a.hfs --symlinks=clone_link addall stage > add.log 2>&1 || "$B/hfs/hfsplus" --symlinks=clone_link a.hfs addall stage > add.log 2>&1
"$T/bin/toolbox" fsck.hfsplus -fn a.hfs | tail -2
O="$R/release/Scorchline-$V-macOS-AppleSilicon.dmg"; trash "$O"; "$T/bin/toolbox" -v "$B" -v "$R/release" "$B/dmg/dmg" build a.hfs "$O" > dmg.log 2>&1 || { tail -5 dmg.log; exit 1; }; ls -la "$O"
