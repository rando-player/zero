# zero 0.0

A tiny native Android app. Open it. See its logo: a white zero on black.

Android 8.0+ (API 26). Package: `app.zero.logo`. Version: `0.0` (code 1).

[Download zero 0.0](https://github.com/rando-player/zero/releases/tag/v0.0). See [build verification](VALIDATION.md).

Zero contains **no executable application code**. Android's own `android.app.Activity` displays a theme background assembled from vector XML resources. There is no JavaScript, WebView, Java/Kotlin code, native library, third-party runtime, advertising or analytics.

## Security and privacy

- No requested permissions, including Internet or storage.
- No app data collection, file access, accounts, input, links or background work.
- Backups, cleartext traffic and debugging explicitly disabled.
- One exported launcher activity, necessary for Android to open the app. It uses the framework Activity and contains no app logic to read incoming intents.
- No services, receivers, providers, dependencies or downloaded content.

This minimizes the app's attack surface. It is not a claim of perfect security: Zero still relies on Android, your device and trusted build/signing tools. Android may maintain its own system usage records. There is no sensitive application data to back up.

Manifest settings follow the [Android application reference](https://developer.android.com/guide/topics/manifest/application-element) and [explicit exported-component guidance](https://developer.android.com/privacy-and-security/risks/android-exported).

## Build

Install Node.js 18+, a JDK 17+ and official Android SDK Platform 35 / Build Tools 35.0.0. Set `ANDROID_HOME` and `JAVA_HOME` as needed. Windows defaults match the standard Android Studio installation; on other systems set both variables.

```sh
node build.cjs
```

Output: `dist/zero-0.0.apk` and `dist/SHA256SUMS.txt`. No npm install, Gradle, network access or dependency downloads are needed during the build.

The first build creates a unique signing key and random password in ignored `.private/`. Keep an encrypted backup outside this repository; updates require the same key. Never publish that directory. Local filesystem protection is your responsibility; the password beside the key is build convenience, not encrypted secret storage.

For a separately managed signing identity, set `ZERO_KEYSTORE`, `ZERO_KEY_PASSWORD` and optionally `ZERO_KEY_ALIAS` (default `zero`) before building. Passwords are passed to the signer through the environment, not command-line arguments. The generated APK is signed with APK Signature Schemes v2/v3 and is not debuggable.

## Install

Copy the APK to your Android device and open it, or use the official Android SDK:

```sh
adb install dist/zero-0.0.apk
adb shell am start -n app.zero.logo/android.app.Activity
```

Only the logo appears. Android's system navigation remains available. Uninstall using Android Settings like any other app.
