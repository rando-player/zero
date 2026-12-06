# Zero 0.0 performance baseline

Measured December 6, 2026, 12:12-12:15 PM Pacific Standard Time (20:12-20:15 UTC). **This is one emulator run, not a physical-phone result or evidence of a performance improvement.** No optimization was applied.

The measured package is the original [v0.0](https://github.com/rando-player/zero/tree/v0.0), commit `6065395e97cb0309f5b679329fda48736bbaac2b`. All nine files in that tag remain unchanged. The local and installed APKs have the original published SHA-256. The release APK and tag were not replaced.

## Launch timing

Five warm-up attempts preceded each group and are excluded from the following statistics. All 60 measured operations returned `Status: ok`.

| Measurement | Samples | Median | 95th percentile | Minimum | Maximum |
|---|---:|---:|---:|---:|---:|
| Cold launch: Android `TotalTime` | 30 | **186.5 ms** | **206 ms** | 174 ms | 214 ms |
| Cold launch: Android `WaitTime` | 30 | 190 ms | 209 ms | 178 ms | 215 ms |
| Return from Home: Android `WaitTime` | 30 | **12.5 ms** | **14 ms** | 8 ms | 15 ms |

Cold `TotalTime` mean: 188.20 ms; population standard deviation: 9.38 ms. Median means the middle result, averaging the middle two for 30 samples. The 95th percentile uses nearest rank: the 29th result after sorting 30 values.

For each cold launch the runner force-stopped Zero, verified that no Zero process remained, waited one second, and launched its MAIN/LAUNCHER activity with `NEW_TASK | RESET_TASK_IF_NEEDED`. Android reported `COLD` for every measured launch. Another one-second settle followed each launch. Filesystem caches were not cleared, so this means a cold **process**, not a cold disk or newly booted phone.

For each return test the runner pressed Home, waited 700 ms, launched the same launcher intent, and allowed another 700 ms to settle. The process ID stayed the same in every measured return. Android reported `UNKNOWN (0)` and omitted `TotalTime` when bringing the existing task forward. **Missing values are saved as null/blank, never as zero.** The 12.5 ms result is the activity manager's task-return wait, not a directly measured visual resume time.

Cold `TotalTime` is Android's launch/first-draw reporting. It is not camera-measured time from a human tap until the logo is visible. Screenshots check appearance separately; they do not measure visual latency. `host_command_elapsed_ms` includes host/ADB overhead and is retained only as diagnostic data. The [Android startup guide](https://developer.android.com/topic/performance/issues/launch-time) explains startup states and first-display metrics.

The earlier single 459 ms launch was a functional launch check under different conditions. Comparing it with this warmed-environment median would not demonstrate an improvement to unchanged software.

## Idle CPU and memory

A fresh process was launched after the timing tests and settled for five seconds. The logo remained in the foreground for the following observation. Android reported the device awake before and after the test; its configured screen-off timeout was unchanged.

| Observation | Result |
|---|---:|
| Actual CPU observation interval, device uptime | 60.29 seconds |
| Process CPU used | **0.04 seconds**, or 4 clock ticks |
| Average process CPU, as a percentage of one virtual CPU | **0.0663%** |
| Frames recorded before / after the idle interval | **1 / 1** |

CPU is the difference in `/proc/<pid>/stat` user + system ticks, divided by `CLK_TCK` (100 ticks/second). The PID and process-start tick were checked to rule out a process replacement. The percentage is `0.04 / 60.29 * 100`; it is not the percentage of all emulator or host cores. Memory and graphics probes can cause work and affect these observations. This is not a battery-energy measurement.

| Approximate elapsed idle time | Total PSS | Total RSS | Swap PSS | Activities / views |
|---|---:|---:|---:|---:|
| 0 seconds | 13,677 KiB (13.36 MiB) | 124,148 KiB | 134 KiB | 1 / 4 |
| 10 seconds | 16,036 KiB (15.66 MiB) | 127,968 KiB | 60 KiB | 1 / 4 |
| 30 seconds | 16,016 KiB (15.64 MiB) | 127,948 KiB | 60 KiB | 1 / 4 |
| 60 seconds | 16,012 KiB (15.64 MiB) | 127,944 KiB | 60 KiB | 1 / 4 |

PSS divides shared memory among processes; RSS includes resident shared pages in full. Both include Android framework/runtime costs, so a tiny APK does not imply equally tiny RAM use. PSS rose by 2,335 KiB from the first to last sample, then varied by only 24 KiB across the 10-, 30-, and 60-second samples. This short observation does not establish or rule out a memory leak. Raw `dumpsys meminfo` files preserve the detail. See [Android dumpsys documentation](https://developer.android.com/tools/dumpsys).

Graphics counters did not increase during idle. The tiny frame sample cannot support a meaningful FPS, jank-percentile or GPU-performance claim. The raw graphics reports are retained for context.

## Correctness and package checks

- Logo visible and centered on black in portrait, after the 60-second idle interval, in landscape, and after restoring portrait. The idle and restored portrait PNGs are byte-identical. Evidence: [portrait](portrait.png), [after idle](portrait-after-idle.png), [landscape](landscape.png), [restored](portrait-restored.png).
- Back returned to the launcher; reopening resumed Zero. See [navigation-check.txt](navigation-check.txt).
- APK remains **8,542 bytes**, with exactly five archive entries: the binary manifest, three drawable resources, and `resources.arsc`. No DEX, native libraries or assets were added. Compiled style settings are in the resource table.
- The compiled manifest requests **no permissions**. APK Signature Schemes v2 and v3 verify, with the original certificate. See [permissions.txt](permissions.txt), [badging.txt](badging.txt), and [signature.txt](signature.txt).
- Rotation settings were changed only after the performance observations and restored in a `finally` block. App data was not cleared. No code, instrumentation, analytics or profiler was added to the APK.

APK SHA-256: `f4499443c37ca896931cdeb6ecaa9e4d99057c28d2d96d638a2bad0afd76e5e5`.

Signing certificate SHA-256: `5e4fc85989374cacc0f1de230befe2430c9338f49fbe86bd54467c703d01f723`.

## Environment and limits

- Emulator: `sdk_gphone64_x86_64`, x86_64, API 37, reported Android release 17; 1080 x 2400 at 420 dpi. Build fingerprint and exact configuration are in [metadata.json](metadata.json).
- Host: Windows x64, Intel Core i9-14900KF, 32 logical CPUs. Measurements depend on the emulator, host load, caches, Android image and renderer. The host was not an isolated laboratory machine.
- Window and transition animation scales were 1.0. Animator duration scale was unset (`null`). These were recorded, not changed.
- Emulator battery reports 100% and external power. Thermal reports are saved, but simulated sensors cannot establish physical-phone temperature, throttling or energy use.
- No physical phone, API 26 runtime, long-duration memory soak or camera-based startup measurement was tested. One run does not establish run-to-run variance or an automatic regression threshold.

## Data and reproduction

- [results.json](results.json): summary statistics, idle samples and correctness results.
- [launches.csv](launches.csv) / [launches.json](launches.json): all 70 attempts, including 10 explicitly labeled warm-ups. `launches.partial.json` is the retained incremental checkpoint, with the same complete set at the end of this successful run.
- [memory.csv](memory.csv), `memory-*.txt`, `graphics-*.txt`: memory/graphics observations.
- [verification.json](verification.json): independently recomputed statistics, source/package checks and image hashes. [Verification script](../../tools/verify-baseline.py) checks this archived run using Python and Pillow; the visual-inspection flags record the separate visual review, not automated recognition of the logo.
- `battery-*.txt`, `thermal-*.txt`, `power-*.txt`: environment context. `cold-displayed-log.txt` contains retained package-filtered first-draw logs, potentially including earlier launch checks; it is supporting context and is not used to calculate the statistics.

Install the exact release APK on a test device and set `ANDROID_HOME` (or `ZERO_BENCH_ADB`). Use Node.js 18+ and an output directory that does not exist. From the repository root, for example in PowerShell:

```powershell
$env:ZERO_BENCH_SERIAL = 'emulator-5554'
$env:ZERO_BENCH_OUT = 'baselines/my-new-run'
node tools/benchmark.cjs
```

The [runner](../../tools/benchmark.cjs) needs the original APK at `dist/zero-0.0.apk` and refuses a different local or installed digest, changed original app/build files, or an existing output directory. It needs no npm packages. It uses a test device whose display is already awake and temporarily changes rotation after the timing tests. Inspect the new screenshots and package identity before accepting a new run; the runner deliberately leaves visual review marked pending.

The archived verification script is specific to this run and expects the recorded original APK, Python/Pillow, and the post-run SDK inspection text files. Its statistics are recalculated independently of the Node runner. To reproduce those inspections, use official Build Tools 35.0.0: `aapt2 dump permissions`, `aapt2 dump badging`, and `apksigner verify --verbose --print-certs` against the exact APK.

Future comparisons should use the same device/image, animation settings, launch method and APK signing setup, with multiple independent runs. Keep the original `v0.0` tag and release untouched, and compare changes in a separate version.
