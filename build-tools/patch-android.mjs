// Applies RAKTIVA settings to the freshly generated android/ project.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const APP_ID = 'com.yumnela.raktiva';
const versionCode = Number(process.env.VERSION_CODE || 1);
const versionName = process.env.VERSION_NAME || '1.0.0';
if (!Number.isInteger(versionCode) || versionCode < 1) throw new Error('VERSION_CODE must be a positive integer');
if (!/^[0-9A-Za-z._-]+$/.test(versionName)) throw new Error('VERSION_NAME has invalid characters');

const MAIN = 'android/app/src/main';

function edit(file, changes) {
  let text = readFileSync(file, 'utf8');
  for (const [pattern, replacement] of changes) {
    if (!pattern.test(text)) throw new Error(`Patch failed: ${pattern} not found in ${file}`);
    text = text.replace(pattern, replacement);
  }
  writeFileSync(file, text);
}

edit('android/app/build.gradle', [
  [/applicationId\s+"[^"]+"/, `applicationId "${APP_ID}"`],
  [/versionCode\s+\d+/, `versionCode ${versionCode}`],
  [/versionName\s+"[^"]+"/, `versionName "${versionName}"`]
]);

// INTERNET is the only permission needed. The photo picker needs no storage permission,
// and opening the phone's camera app needs no CAMERA permission.
edit(`${MAIN}/AndroidManifest.xml`, [
  [/android:allowBackup="true"/, 'android:allowBackup="false"'],
  [/android:name="\.MainActivity"/,
    'android:name=".MainActivity"\n            android:screenOrientation="portrait"\n            android:windowSoftInputMode="adjustResize"']
]);
const manifest = readFileSync(`${MAIN}/AndroidManifest.xml`, 'utf8');
if (!manifest.includes('android.permission.INTERNET')) throw new Error('INTERNET permission is missing');

edit(`${MAIN}/res/values/strings.xml`, [
  [/(<string name="app_name">)[^<]*(<\/string>)/, '$1RAKTIVA$2'],
  [/(<string name="title_activity_main">)[^<]*(<\/string>)/, '$1RAKTIVA$2']
]);

writeFileSync(`${MAIN}/res/values/styles.xml`, `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="raktiva_navy">#0b1b3a</color>

    <style name="AppTheme" parent="Theme.AppCompat.Light.DarkActionBar">
        <item name="colorPrimary">@color/raktiva_navy</item>
        <item name="colorPrimaryDark">@color/raktiva_navy</item>
        <item name="colorAccent">#d91025</item>
    </style>

    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="colorPrimary">@color/raktiva_navy</item>
        <item name="colorPrimaryDark">@color/raktiva_navy</item>
        <item name="colorAccent">#d91025</item>
        <item name="android:windowBackground">@color/raktiva_navy</item>
        <item name="android:statusBarColor">@color/raktiva_navy</item>
        <item name="android:navigationBarColor">@color/raktiva_navy</item>
    </style>

    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="windowSplashScreenBackground">#f7f5ef</item>
        <item name="windowSplashScreenAnimatedIcon">@android:color/transparent</item>
        <item name="android:windowLightStatusBar">true</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
    </style>
</resources>
`);

mkdirSync(`${MAIN}/res/drawable-nodpi`, { recursive: true });
copyFileSync('build-tools/splash_full.jpg', `${MAIN}/res/drawable-nodpi/splash_full.jpg`);
copyFileSync('build-tools/MainActivity.java', `${MAIN}/java/com/yumnela/raktiva/MainActivity.java`);
console.log(`Android project patched. versionName=${versionName} versionCode=${versionCode}`);
