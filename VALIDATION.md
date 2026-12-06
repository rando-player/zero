# Zero 0.0 verification

Verified 2026-12-06 using Android SDK Build Tools 35.0.0.

- Signed APK: 8,542 bytes.
- APK SHA-256: `f4499443c37ca896931cdeb6ecaa9e4d99057c28d2d96d638a2bad0afd76e5e5`.
- Signing certificate SHA-256: `5e4fc85989374cacc0f1de230befe2430c9338f49fbe86bd54467c703d01f723`.
- `apksigner verify --verbose --print-certs`: passed, v2 and v3 signatures.
- `aapt2 dump permissions`: no requested permissions.
- APK archive contains only the manifest, three drawable XML resources and resources.arsc; no DEX, native libraries or assets.
- Installed successfully in the local API 37 Android emulator.
- Cold launch through `am start -W`: status OK; framework Activity displayed the white zero on black. Screenshot visually inspected.
- Installed package inspection confirms version 0.0, target 35, no debuggable or backup flags, and no runtime permissions.

Android 8.0 is the declared minimum, but this build has not been run on API 26 or a physical phone. This is targeted build and runtime verification, not an independent security audit. APK hashes vary with signing identities or build-tool changes.
