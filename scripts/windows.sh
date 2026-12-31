#!/bin/bash
# NSIS installer + portable zip for Windows x64
set -e; R="$(cd "$(dirname "$0")/.." && pwd)"; V=1.0.0; SRC=$R/build/desktop/Scorchline-win32-x64; T=${DEVTOOLS:-$HOME/devtools}
python3 - "$SRC" "$R/build/unlist.nsh" <<'P'
import os,sys
src,out=sys.argv[1:]; f=[];d=[]
for r,ds,fs in os.walk(src):
    rel=os.path.relpath(r,src).replace('/','\\'); rel='' if rel=='.' else '\\'+rel
    f+=[f'  Delete "$INSTDIR{rel}\\{x}"' for x in fs]
    if rel: d.append(f'  RMDir "$INSTDIR{rel}"')
open(out,'w',encoding='utf-8-sig').write('\n'.join(f+sorted(d,key=len,reverse=True))+'\n')
P
"$T/nsis-3.13/nsis-bundle/makensis" -V2 -INPUTCHARSET UTF8 -DVERSION=$V -DSRC="$SRC" -DICON="$R/platforms/icons/icon.ico" -DUNLIST="$R/build/unlist.nsh" -DOUT="$R/release/Scorchline-$V-Windows-x64-Setup.exe" "$R/platforms/electron/installer.nsi"
ls -la "$R/release"
