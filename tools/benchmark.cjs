'use strict';
// External measurement only. Never built into Zero's APK; no npm dependencies.
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const crypto = require('node:crypto');
const os = require('node:os');
const root = path.resolve(__dirname, '..');
const serial = process.env.ZERO_BENCH_SERIAL || 'emulator-5554';
const sdk = process.env.ANDROID_HOME || path.join(os.homedir(), 'AppData/Local/Android/Sdk');
const adb = process.env.ZERO_BENCH_ADB || path.join(sdk, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb');
const out = path.resolve(root, process.env.ZERO_BENCH_OUT || 'baselines/2026-12-06-api37-emulator');
const pkg = 'app.zero.logo';
const component = pkg + '/android.app.Activity';
const files = ['AndroidManifest.xml', 'build.cjs', '.gitignore', 'res/drawable/icon.xml', 'res/drawable/logo.xml', 'res/drawable/screen.xml', 'res/values/styles.xml'];
const expected = 'f4499443c37ca896931cdeb6ecaa9e4d99057c28d2d96d638a2bad0afd76e5e5';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
function run(exe, args, binary = false) {
  return cp.execFileSync(exe, args, {cwd: root, encoding: binary ? undefined : 'utf8', windowsHide: true, timeout: 30000, maxBuffer: 8 * 1024 * 1024});
}
const device = (...args) => run(adb, ['-s', serial, ...args]);
const shell = (...args) => device('shell', ...args).trim();
function save(name, value) { fs.writeFileSync(path.join(out, name), value); }
function json(name, value) { save(name, JSON.stringify(value, null, 2) + '\n'); }
function metrics(text) {
  const number = key => { const m = text.match(new RegExp('^' + key + ': (\\d+)$', 'm')); return m ? Number(m[1]) : null; };
  return {status: text.match(/^Status: (.+)$/m)?.[1] || null, state: text.match(/^LaunchState: (.+)$/m)?.[1] || null, total_time_ms: number('TotalTime'), wait_time_ms: number('WaitTime')};
}
function launch() {
  const begin = performance.now();
  const raw = shell('am', 'start', '-W', '-a', 'android.intent.action.MAIN', '-c', 'android.intent.category.LAUNCHER', '-f', '0x10200000', '-n', component);
  const result = {...metrics(raw), host_command_elapsed_ms: Math.round((performance.now() - begin) * 100) / 100, raw};
  if (result.status !== 'ok') throw Error('Launch failed: ' + raw);
  return result;
}
function stats(values) {
  const sorted = values.filter(v => v !== null).sort((a,b) => a-b);
  if (!sorted.length) return null;
  const n = sorted.length;
  const mean = sorted.reduce((a,b) => a+b, 0) / n;
  return {n, min: sorted[0], median: n % 2 ? sorted[(n-1)/2] : (sorted[n/2-1] + sorted[n/2])/2, p95_nearest_rank: sorted[Math.ceil(.95*n)-1], max: sorted[n-1], mean: Number(mean.toFixed(2)), standard_deviation_population: Number(Math.sqrt(sorted.reduce((a,b) => a+(b-mean)**2, 0)/n).toFixed(2))};
}
function cpuSnapshot() {
  const pid = shell('pidof', pkg);
  if (!/^\d+$/.test(pid)) throw Error('Expected exactly one Zero process, got ' + pid);
  const raw = shell('cat', '/proc/' + pid + '/stat');
  const rest = raw.slice(raw.lastIndexOf(')')+2).split(/\s+/);
  // rest[0] is Linux field 3; utime/stime/starttime are fields 14/15/22.
  return {pid: Number(pid), uptime_seconds: Number(shell('cat', '/proc/uptime').split(' ')[0]), user_ticks: Number(rest[11]), system_ticks: Number(rest[12]), process_start_ticks: Number(rest[19]), raw};
}
function memorySnapshot(label) {
  const raw = shell('dumpsys', 'meminfo', pkg);
  save('memory-' + label + '.txt', raw + '\n');
  return {label, device_uptime_seconds: Number(shell('cat', '/proc/uptime').split(' ')[0]), total_pss_kb: Number(raw.match(/TOTAL PSS:\s+(\d+)/)?.[1]), total_rss_kb: Number(raw.match(/TOTAL RSS:\s+(\d+)/)?.[1]), total_swap_pss_kb: Number(raw.match(/TOTAL SWAP PSS:\s+(\d+)/)?.[1]), activities: Number(raw.match(/Activities:\s+(\d+)/)?.[1]), views: Number(raw.match(/Views:\s+(\d+)/)?.[1])};
}
function screenshot(name) { save(name, run(adb, ['-s', serial, 'exec-out', 'screencap', '-p'], true)); }
async function main() {
  if (fs.existsSync(out)) throw Error('Output directory already exists. Set ZERO_BENCH_OUT to a fresh directory; previous results are never overwritten.');
  const apk = fs.readFileSync(path.join(root, 'dist/zero-0.0.apk'));
  if (hash(apk) !== expected) throw Error('Local APK does not match published 0.0.');
  run('git', ['diff', '--exit-code', 'v0.0', '--', ...files]);
  fs.mkdirSync(out, {recursive: true});
  const installed = shell('pm', 'path', pkg).replace(/^package:/, '');
  const installedHash = shell('sha256sum', installed).split(/\s+/)[0];
  if (installedHash !== expected) throw Error('Installed APK does not match published 0.0.');
  const metadata = {
    started_at_utc: new Date().toISOString(), source_commit: run('git',['rev-parse','v0.0^{commit}']).trim(), version: '0.0', package: pkg,
    apk_bytes: apk.length, apk_sha256: expected, installed_apk_sha256: installedHash,
    source_files_sha256: Object.fromEntries(files.map(f => [f, hash(fs.readFileSync(path.join(root, f)))])),
    device: {serial, emulator: shell('getprop','ro.kernel.qemu'), model: shell('getprop','ro.product.model'), abi: shell('getprop','ro.product.cpu.abi'), api: shell('getprop','ro.build.version.sdk'), android_release: shell('getprop','ro.build.version.release'), fingerprint: shell('getprop','ro.build.fingerprint'), resolution: shell('wm','size'), density: shell('wm','density'), uptime_at_start: shell('cat','/proc/uptime')},
    host: {os: os.type(), release: os.release(), architecture: os.arch(), logical_cpus: os.cpus().length, cpu_model: os.cpus()[0].model, total_memory_bytes: os.totalmem(), node: process.version},
    animation_scales: Object.fromEntries(['window_animation_scale','transition_animation_scale','animator_duration_scale'].map(k => [k,shell('settings','get','global',k)])),
    method: {cold_warmups: 5, cold_measured: 30, hot_warmups: 5, hot_measured: 30, cold_settle_ms: 1000, home_settle_ms: 700, return_settle_ms: 700, idle_seconds: 60, cold_definition: 'am force-stop; assert no process; launch MAIN/LAUNCHER NEW_TASK|RESET_TASK_IF_NEEDED; filesystem caches not cleared', hot_definition: 'Home; MAIN/LAUNCHER with same flags; require same process; Android may report UNKNOWN and omit TotalTime', percentile: 'nearest-rank ceil(0.95*N); median averages the middle two for even N', visual_timing_limit: 'am TotalTime / Displayed is Android first-draw reporting, not camera-measured time to logo; screenshots verify appearance separately'},
    environment_changes: 'Animation scales, cache contents, app data, display brightness and power settings not changed. Rotation is changed only after timing and idle tests and restored in finally.'
  };
  json('metadata.json', metadata);
  save('battery-before.txt', shell('dumpsys','battery')+'\n');
  save('thermal-before.txt', shell('dumpsys','thermalservice')+'\n');
  save('package.txt', shell('dumpsys','package',pkg)+'\n');
  save('power-before.txt', shell('dumpsys','power').split('\n').filter(l => /mWakefulness=|mIsPowered=|mScreenOffTimeoutSetting=/.test(l)).join('\n')+'\n');
  if (shell('dumpsys','power').includes('mWakefulness=Asleep')) throw Error('Emulator screen is asleep; wake it before running.');
  const cold = [], hot = [], warmups = [];
  console.log('Cold startup: 5 warmups + 30 measured launches.');
  for (let i=-5; i<30; i++) {
    shell('am','force-stop',pkg);
    let stopped = '';
    try { stopped = shell('pidof',pkg); } catch(e) { /* pidof exit 1 means no process */ }
    if (stopped) throw Error('Cold-start process was not stopped.');
    await sleep(1000);
    const row = {kind: 'cold', iteration: i<0 ? i+6 : i+1, warmup: i<0, measured_at_utc: new Date().toISOString(), ...launch()};
    row.pid = shell('pidof',pkg);
    if (row.state !== 'COLD' || row.total_time_ms === null) throw Error('Invalid cold-start state: ' + row.raw);
    (i<0 ? warmups : cold).push(row);
    json('launches.partial.json',{warmups,cold,hot});
    await sleep(1000);
    if (i>=0 && (i+1)%10===0) console.log('Cold measured '+(i+1)+'/30.');
  }
  // Preserve only this package's displayed timings, avoiding unrelated log messages.
  save('cold-displayed-log.txt', shell('logcat','-d','-s','ActivityTaskManager:I').split('\n').filter(l => l.includes('Displayed '+component+' ')).join('\n')+'\n');
  screenshot('portrait.png');
  console.log('Return from Home: 5 warmups + 30 measured returns.');
  for (let i=-5; i<30; i++) {
    const pid = shell('pidof',pkg);
    shell('input','keyevent','KEYCODE_HOME');
    await sleep(700);
    const row = {kind: 'return_from_home', iteration: i<0 ? i+6 : i+1, warmup: i<0, measured_at_utc: new Date().toISOString(), ...launch()};
    row.pid = shell('pidof',pkg); row.same_process = row.pid === pid;
    if (!row.same_process || row.state === 'COLD') throw Error('Return test unexpectedly restarted the process.');
    (i<0 ? warmups : hot).push(row);
    json('launches.partial.json',{warmups,cold,hot});
    await sleep(700);
    if(i>=0 && (i+1)%10===0) console.log('Home returns measured '+(i+1)+'/30.');
  }
  console.log('Idle observation: fresh process; 5-second settle, then 60 seconds.');
  shell('am','force-stop',pkg); launch(); await sleep(5000);
  const cpu0 = cpuSnapshot(), t0 = performance.now();
  const clk = Number(shell('getconf','CLK_TCK'));
  const memories = [memorySnapshot('0s')];
  const gfx0 = shell('dumpsys','gfxinfo',pkg); save('graphics-before.txt',gfx0+'\n');
  for (const target of [10,30,60]) {
    await sleep(Math.max(0,target*1000-(performance.now()-t0)));
    memories.push(memorySnapshot(target+'s'));
    console.log('Idle '+target+'/60 seconds sampled.');
  }
  const cpu1 = cpuSnapshot();
  const gfx1 = shell('dumpsys','gfxinfo',pkg); save('graphics-after.txt',gfx1+'\n');
  if(cpu0.pid!==cpu1.pid || cpu0.process_start_ticks!==cpu1.process_start_ticks) throw Error('Process changed during idle observation.');
  const elapsed = cpu1.uptime_seconds-cpu0.uptime_seconds;
  const ticks = cpu1.user_ticks+cpu1.system_ticks-cpu0.user_ticks-cpu0.system_ticks;
  const idle = {memory: memories, cpu_before: cpu0, cpu_after: cpu1, clock_ticks_per_second: clk, elapsed_device_seconds: elapsed, cpu_ticks_delta: ticks, cpu_seconds: ticks/clk, average_cpu_percent_of_one_vcpu: Number((ticks/clk/elapsed*100).toFixed(4)), rendered_frames_before: Number(gfx0.match(/Total frames rendered: (\d+)/)?.[1]), rendered_frames_after: Number(gfx1.match(/Total frames rendered: (\d+)/)?.[1]), note: 'Memory/graphics probes add measurement overhead. This is process CPU on an emulator, not battery energy. Zero ticks means below the tick resolution, not proof of no work.'};
  screenshot('portrait-after-idle.png');
  const oldAuto = shell('settings','get','system','accelerometer_rotation');
  const oldRotation = shell('settings','get','system','user_rotation');
  const restore = (key,value) => value==='null' ? shell('settings','delete','system',key) : shell('settings','put','system',key,value);
  try {
    shell('settings','put','system','accelerometer_rotation','0');
    shell('settings','put','system','user_rotation','1'); await sleep(2000); screenshot('landscape.png');
  } finally { restore('user_rotation',oldRotation); restore('accelerometer_rotation',oldAuto); }
  await sleep(2000); screenshot('portrait-restored.png');
  shell('input','keyevent','KEYCODE_BACK'); await sleep(700);
  const afterBack = shell('dumpsys','activity','activities').split('\n').filter(l=>/topResumedActivity|mResumedActivity/.test(l));
  launch(); await sleep(700);
  const afterReopen = shell('dumpsys','activity','activities').split('\n').filter(l=>/topResumedActivity|mResumedActivity/.test(l));
  save('navigation-check.txt','After Back:\n'+afterBack.join('\n')+'\nAfter reopen:\n'+afterReopen.join('\n')+'\n');
  save('battery-after.txt',shell('dumpsys','battery')+'\n');
  save('thermal-after.txt',shell('dumpsys','thermalservice')+'\n');
  save('power-after.txt',shell('dumpsys','power').split('\n').filter(l=>/mWakefulness=|mIsPowered=|mScreenOffTimeoutSetting=/.test(l)).join('\n')+'\n');
  const finalHash = shell('sha256sum',installed).split(/\s+/)[0];
  run('git',['diff','--exit-code','v0.0','--',...files]);
  if(finalHash!==expected || hash(fs.readFileSync(path.join(root,'dist/zero-0.0.apk')))!==expected) throw Error('APK identity changed.');
  const result = {completed_at_utc:new Date().toISOString(),cold_launch_total_time_ms:stats(cold.map(r=>r.total_time_ms)),cold_launch_wait_time_ms:stats(cold.map(r=>r.wait_time_ms)),return_from_home_wait_time_ms:stats(hot.map(r=>r.wait_time_ms)),return_from_home_total_time_ms:stats(hot.map(r=>r.total_time_ms)),cold_launch_states:[...new Set(cold.map(r=>r.state))],return_launch_states:[...new Set(hot.map(r=>r.state))],all_return_processes_preserved:hot.every(r=>r.same_process),idle,apk_unchanged:true,source_unchanged:true,navigation:{back_left_zero:afterBack.length>0&&!afterBack.some(l=>l.includes(pkg)),reopen_resumed_zero:afterReopen.some(l=>l.includes(pkg))},visual_check:'Pending human/assistant inspection of screenshots'};
  json('results.json',result); json('launches.json',{warmups,cold,hot});
  const rows=[...warmups,...cold,...hot];
  save('launches.csv','kind,iteration,warmup,state,total_time_ms,wait_time_ms,host_command_elapsed_ms,pid\n'+rows.map(r=>[r.kind,r.iteration,r.warmup,r.state,r.total_time_ms??'',r.wait_time_ms??'',r.host_command_elapsed_ms,r.pid].join(',')).join('\n')+'\n');
  // The partial log is retained deliberately; it lets readers inspect incremental capture.
  console.log(JSON.stringify(result,null,2));
}
main().catch(error=>{console.error(error.stderr?.toString()||error.message);process.exitCode=1;});
