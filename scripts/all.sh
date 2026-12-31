#!/bin/bash
# Builds the game and every installer into release/. Platforms build side by side; logs in build/log-*.txt
cd "$(dirname "$0")"; L=../build; mkdir -p $L; (cd ../game && node build.mjs) || exit 1
declare -A P; go() { local n=$1; shift; "$@" > $L/log-$n.txt 2>&1 & P[$n]=$!; }
go web ./web.sh; go android ./android.sh; go harmony ./harmony.sh; go ios ./ios.sh; go desktop bash -c 'set -e; node desktop.mjs; ./mac.sh & m=$!; ./windows.sh; wait $m'
bad=0; for n in "${!P[@]}"; do if wait ${P[$n]}; then echo "ok $n"; else echo "FAILED $n"; tail -15 $L/log-$n.txt; bad=1; fi; done; [ $bad = 0 ] || exit 1
cd ../release; sha256sum Scorchline-* > SHA256SUMS.txt; ls -la
