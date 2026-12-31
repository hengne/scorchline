#!/bin/bash
# HAP for HarmonyOS / OpenHarmony (API 12). Signed with the public OpenHarmony certificate; retail HarmonyOS NEXT phones need the user's own Huawei certificate.
set -e; R="$(cd "$(dirname "$0")/.." && pwd)"; V=1.0.0; T=${DEVTOOLS:-$HOME/devtools}; H=$R/platforms/harmony; export JAVA_HOME=$T/jdk-17 PATH=$T/jdk-17/bin:$PATH; P=$R/build/harmony; TS=$(date +%s)
if [ -e $P ]; then mkdir -p $R/_废弃/harmony-$TS; mv $P $R/_废弃/harmony-$TS/; fi
mkdir -p $R/build $R/release; cp -r $H/project $P; cp $R/game/dist/index.html $P/entry/src/main/resources/rawfile/; echo "sdk.dir=$T/ohos-sdk-root" > $P/local.properties; ln -s $T/hvigor-5/node_modules $P/node_modules
(cd $P && OHOS_BASE_SDK_HOME=$T/ohos-sdk-root node node_modules/@ohos/hvigor/bin/hvigor.js --mode module -p product=default -p buildMode=release assembleHap --no-daemon --no-parallel --no-incremental)
O=$R/release/Scorchline-$V-HarmonyOS; python3 $H/devices.py "$(find $P/entry/build -name '*unsigned.hap' | head -1)" $O-unsigned.hap
L=$T/ohos-sdk-5.0.0/toolchains/lib; K=$H/keystore; J="java -jar $L/hap-sign-tool.jar"; P12=$L/OpenHarmony.p12; PW=123456 # public test password shipped with the SDK
if [ ! -f $K/app.p12 ]; then mkdir -p $K; cd $K
  for a in "root:openharmony application root ca" "sub:openharmony application ca"; do keytool -exportcert -rfc -keystore $P12 -storepass $PW -alias "${a#*:}" -file ${a%%:*}.cer 2>/dev/null; done
  $J generate-keypair -keyAlias scorchline -keyPwd $PW -keyAlg ECC -keySize NIST-P-256 -keystoreFile app.p12 -keystorePwd $PW
  $J generate-app-cert -keyAlias scorchline -keyPwd $PW -issuer "C=CN,O=OpenHarmony,OU=OpenHarmony Team,CN=OpenHarmony Application CA" -issuerKeyAlias "openharmony application ca" -issuerKeyPwd $PW -subject "C=CN,O=scorchline,OU=scorchline,CN=scorchline" -validity 3650 -signAlg SHA256withECDSA -rootCaCertFile root.cer -subCaCertFile sub.cer -keystoreFile app.p12 -keystorePwd $PW -issuerKeystoreFile $P12 -issuerKeystorePwd $PW -outForm certChain -outFile app.cer
  python3 - $L <<'Y'
import json, sys, time
t = json.load(open(sys.argv[1] + '/UnsgnedReleasedProfileTemplate.json')); c = open('app.cer').read(); e = '-----END CERTIFICATE-----\n'
b = t['bundle-info']; b.update({'bundle-name': 'com.scorchline.game', 'distribution-certificate': c[:c.index(e)] + e, 'app-feature': 'hos_normal_app', 'apl': 'normal'}); b.pop('development-certificate', None)
t['validity'] = {'not-before': int(time.time()) - 86400, 'not-after': int(time.time()) + 86400 * 3650}; json.dump(t, open('profile.json', 'w'), indent=1)
Y
  $J sign-profile -mode localSign -keyAlias "openharmony application profile release" -keyPwd $PW -profileCertFile $L/OpenHarmonyProfileRelease.pem -inFile profile.json -signAlg SHA256withECDSA -keystoreFile $P12 -keystorePwd $PW -outFile profile.p7b
fi
cd $K; $J sign-app -mode localSign -keyAlias scorchline -keyPwd $PW -appCertFile app.cer -profileFile profile.p7b -inFile $O-unsigned.hap -signAlg SHA256withECDSA -keystoreFile app.p12 -keystorePwd $PW -outFile $O.hap -compatibleVersion 12 -signCode 1 | tail -1
$J verify-app -inFile $O.hap -outCertChain chk.cer -outProfile chk.p7b | tail -1; ls -la $O*.hap
