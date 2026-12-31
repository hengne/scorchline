#!/bin/bash
# Cross-compiles the iOS shell on Linux, ad-hoc signs it, writes the IPA and a zipped Xcode project. An iPhone only installs it after re-signing with an Apple ID.
set -e; R="$(cd "$(dirname "$0")/.." && pwd)"; V=1.0.0; T=${DEVTOOLS:-$HOME/devtools}; I=$R/platforms/ios; B=$R/build/ios; TS=$(date +%s); L=$T/llvm-23.1.8/bin
trash() { if [ -e "$1" ]; then mkdir -p $R/_废弃/ios-$TS; mv "$1" $R/_废弃/ios-$TS/; fi; }; trash $B; mkdir -p $B/Payload/Scorchline.app $R/release; A=$B/Payload/Scorchline.app; cd $R
python3 $I/linux/stubs.py $B/sdk; X="$T/bin/toolbox -v $T/llvm-23.1.8"
$X $L/clang -target arm64-apple-ios15.0 -isysroot $B/sdk -I$I/linux -fobjc-arc -fno-objc-constant-literals -fno-stack-protector -Os -Wall -Werror -c $I/Scorchline/main.m -o $B/main.o
$X $L/ld64.lld -arch arm64 -platform_version ios 15.0 18.0 -syslibroot $B/sdk -no_fixup_chains -undefined dynamic_lookup -lSystem -lobjc $(for f in CoreFoundation Foundation CFNetwork UIKit WebKit AVFoundation; do echo -framework $f; done) -dead_strip -headerpad 0x4000 -o $A/Scorchline $B/main.o
$X $L/llvm-nm -u $A/Scorchline > $B/undefined.txt; $X $L/llvm-otool -L $A/Scorchline > $B/libs.txt; chmod 755 $A/Scorchline
cp $I/linux/Info.plist $A/; printf 'APPL????' > $A/PkgInfo; cp -r $I/Scorchline/*.lproj $A/; cp $R/game/dist/index.html $A/; C=$R/platforms/icons; cp $C/icon-120.png $A/AppIcon60x60@2x.png; cp $C/icon-180.png $A/AppIcon60x60@3x.png; cp $C/icon-152.png "$A/AppIcon76x76@2x~ipad.png"; cp $C/icon-167.png "$A/AppIcon83.5x83.5@2x~ipad.png"
$T/rcodesign-0.29.0/rcodesign sign $A > $B/sign.log 2>&1 || { tail $B/sign.log; exit 1; }
O=$R/release/Scorchline-$V-iOS.ipa; trash $O; (cd $B; zip -qry $O Payload); cp $R/game/dist/index.html $I/Scorchline/index.html
Z=$R/release/Scorchline-$V-iOS-Xcode.zip; trash $Z; (cd $I; mkdir -p $B/Scorchline-iOS; cp -r Scorchline Scorchline.xcodeproj $B/Scorchline-iOS/; cd $B; zip -qr $Z Scorchline-iOS); ls -la $O $Z
