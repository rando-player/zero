# Zero performance baselines

These measurements are external to the app. The APK, application resources, manifest and original build script remain unchanged from [v0.0](https://github.com/rando-player/zero/tree/v0.0).

- [December 6, 2026: API 37 emulator](2026-12-06-api37-emulator/README.md): launch timing, idle CPU, memory, package inspection and visual checks. This is an emulator baseline, not a physical-phone performance claim.
- [Measurement runner](../tools/benchmark.cjs): plain Node.js and official ADB, with no npm dependencies. Read the run instructions and limits in the report before using it.

Keep each run in a new directory, record the APK digest and device configuration, and compare matching environments. Do not overwrite a prior run or change the `v0.0` tag when adding results. No performance target is claimed from a single run.
