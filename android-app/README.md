# Band Chord for Android

This Android package opens the live Band Chord website in a Chrome Trusted Web Activity. It uses the same rooms and backend as the website, so Android and desktop users can join the same room.

## Build

The generated Android project is configured by `twa-manifest.json`. Build the release APK from this directory with the included Gradle wrapper:

```powershell
.\gradlew.bat assembleRelease
```

The unsigned APK is written to `app/build/outputs/apk/release/`. Sign it with the local `android-keystore.p12` before installing or distributing it. Keep that key safe: future APKs need the same key to update this installation. The keystore is intentionally excluded from Git.

The APK points to `https://band-chord.onrender.com/`. The website and its room backend need an internet connection. Chrome for Android is used for the web experience and MIDI access.
