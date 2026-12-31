#!/bin/bash
# Web release: one HTML file with everything inside (code, art, sound, voices). Double-click to play, no network needed.
set -e; R="$(cd "$(dirname "$0")/.." && pwd)"; V=1.0.0; O=$R/release/Scorchline-$V-Web.html; mkdir -p $R/release
if [ -e "$O" ]; then T=$R/_废弃/web-$(date +%s); mkdir -p $T; mv "$O" $T/; fi
python3 - $R/game/dist/index.html $R/platforms/icons/icon-192.png "$O" <<'P'
import sys, base64
s = open(sys.argv[1], encoding='utf8').read(); assert s.count('<!--PWA-->') == 1
i = base64.b64encode(open(sys.argv[2], 'rb').read()).decode()
open(sys.argv[3], 'w', encoding='utf8').write(s.replace('<!--PWA-->', f'<link rel="icon" href="data:image/png;base64,{i}">'))
P
ls -la "$O"
