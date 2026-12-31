"""stubs.py outdir: empty text-based stubs (.tbd) for the system libraries. Symbols are bound by flat lookup (-undefined dynamic_lookup),
so nothing here has to guess which framework a class lives in."""
import os, sys
for path, install in [('usr/lib/libSystem', '/usr/lib/libSystem.B.dylib'), ('usr/lib/libobjc', '/usr/lib/libobjc.A.dylib')] + [(f'System/Library/Frameworks/{n}.framework/{n}',) * 1 + (f'/System/Library/Frameworks/{n}.framework/{n}',) for n in ['CoreFoundation', 'Foundation', 'CFNetwork', 'UIKit', 'WebKit', 'AVFoundation']]:
    f = os.path.join(sys.argv[1], path + '.tbd'); os.makedirs(os.path.dirname(f), exist_ok=True)
    open(f, 'w').write(f"--- !tapi-tbd\ntbd-version: 4\ntargets: [ arm64-ios ]\ninstall-name: '{install}'\n...\n")
