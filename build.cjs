'use strict';
// Build with only Node.js, a JDK and the official Android SDK. No npm packages.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const cp = require('node:child_process');
const crypto = require('node:crypto');
const root = __dirname;
const win = process.platform === 'win32';
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || path.join(os.homedir(), 'AppData/Local/Android/Sdk');
const jdk = process.env.JAVA_HOME || 'C:/Program Files/Android/Android Studio/jbr';
const bt = path.join(sdk, 'build-tools', '35.0.0');
const build = path.join(root, '.build');
const dist = path.join(root, 'dist');
const platform = path.join(sdk, 'platforms/android-35/android.jar');
const exe = name => name + (win ? '.exe' : '');
function run(command, args) {
  return cp.execFileSync(command, args, {cwd: root, stdio: 'pipe', windowsHide: true, encoding: 'utf8'});
}
function main() {
  fs.mkdirSync(build, {recursive: true});
  fs.mkdirSync(dist, {recursive: true});
  let key = process.env.ZERO_KEYSTORE;
  let alias = process.env.ZERO_KEY_ALIAS || 'zero';
  if (key && !process.env.ZERO_KEY_PASSWORD) throw Error('Set ZERO_KEY_PASSWORD for ZERO_KEYSTORE.');
  if (!key) {
    const privateDir = path.join(root, '.private');
    fs.mkdirSync(privateDir, {recursive: true, mode: 0o700});
    key = path.join(privateDir, 'zero.p12');
    const passwordFile = path.join(privateDir, 'password');
    if (!fs.existsSync(key)) {
      if (fs.existsSync(passwordFile)) throw Error('Signing key is missing. Restore it; do not replace the update identity.');
      fs.writeFileSync(passwordFile, crypto.randomBytes(32).toString('hex'), {mode: 0o600, flag: 'wx'});
      process.env.ZERO_KEY_PASSWORD = fs.readFileSync(passwordFile, 'utf8');
      run(path.join(jdk, 'bin', exe('keytool')), ['-genkeypair', '-keystore', key, '-storetype', 'PKCS12', '-storepass:env', 'ZERO_KEY_PASSWORD', '-alias', alias, '-keyalg', 'RSA', '-keysize', '3072', '-validity', '10000', '-dname', 'CN=Zero']);
    } else {
      process.env.ZERO_KEY_PASSWORD = fs.readFileSync(passwordFile, 'utf8');
    }
  }
  run(path.join(bt, exe('aapt2')), ['compile', '--dir', path.join(root, 'res'), '-o', path.join(build, 'res.zip')]);
  run(path.join(bt, exe('aapt2')), ['link', '--no-auto-version', '-o', path.join(build, 'unsigned.apk'), '--manifest', path.join(root, 'AndroidManifest.xml'), '-I', platform, path.join(build, 'res.zip')]);
  run(path.join(bt, exe('zipalign')), ['-f', '4', path.join(build, 'unsigned.apk'), path.join(build, 'aligned.apk')]);
  const apk = path.join(dist, 'zero-0.0.apk');
  const java = path.join(jdk, 'bin', exe('java'));
  const signer = path.join(bt, 'lib/apksigner.jar');
  run(java, ['-jar', signer, 'sign', '--ks', key, '--ks-key-alias', alias, '--ks-pass', 'env:ZERO_KEY_PASSWORD', '--v1-signing-enabled', 'false', '--v2-signing-enabled', 'true', '--v3-signing-enabled', 'true', '--v4-signing-enabled', 'false', '--out', apk, path.join(build, 'aligned.apk')]);
  console.log(run(java, ['-jar', signer, 'verify', '--verbose', '--print-certs', apk]));
  const hash = crypto.createHash('sha256').update(fs.readFileSync(apk)).digest('hex');
  fs.writeFileSync(path.join(dist, 'SHA256SUMS.txt'), hash + '  zero-0.0.apk\n');
  console.log(`${apk}\n${fs.statSync(apk).size} bytes\nSHA-256 ${hash}`);
}
try { main(); } catch (error) {
  console.error(error.stderr?.toString() || error.message);
  process.exitCode = 1;
}
