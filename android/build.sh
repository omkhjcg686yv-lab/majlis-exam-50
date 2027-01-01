#!/bin/bash
set -e
cd /workspace/build/android
SDK=$HOME/sdk; BT=$SDK/build-tools/34.0.0; PLAT=$SDK/platforms/android-34/android.jar; JDK=$HOME/jdk17
export JAVA_HOME=$JDK; export PATH=$JDK/bin:$PATH
rm -rf build/gen build/classes build/dex build/base.apk build/aligned.apk build/unsigned.apk
mkdir -p build/gen build/classes build/dex
$BT/aapt2 compile --dir res -o build/res.zip
$BT/aapt2 link -o build/base.apk -I $PLAT --manifest AndroidManifest.xml -R build/res.zip \
  --java build/gen --min-sdk-version 21 --target-sdk-version 34 --auto-add-overlay
javac -encoding UTF-8 -source 8 -target 8 -nowarn -bootclasspath $PLAT -cp $PLAT -d build/classes \
  $(find src build/gen -name "*.java") 2>&1 | grep -v "^Note:" || true
$BT/d8 --min-api 21 --lib $PLAT --output build/dex $(find build/classes -name "*.class")
cd build/dex && cp ../base.apk ../unsigned.apk && zip -q -u ../unsigned.apk classes.dex
cd /workspace/build/android
$BT/zipalign -f 4 build/unsigned.apk build/aligned.apk
cp build/aligned.apk majlis-al-qurra.apk
# كلمة السر مش مكتوبة هنا: بتتقرا من متغير البيئة MAJLIS_KS_PASS (أو من ملف .kspass المحلي)
if [ -z "$MAJLIS_KS_PASS" ] && [ -f .kspass ]; then MAJLIS_KS_PASS=$(cat .kspass); fi
$BT/apksigner sign --ks keystore.jks --ks-pass env:MAJLIS_KS_PASS --key-pass env:MAJLIS_KS_PASS \
  --ks-key-alias majlis --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --min-sdk-version 21 majlis-al-qurra.apk
$BT/apksigner verify --print-certs majlis-al-qurra.apk | head -4
ls -l majlis-al-qurra.apk
