#!/usr/bin/env node
// Says whether a project is a native mobile app, and what this machine can
// run it on: an Android emulator, an iOS simulator, or neither yet.
// Usage: node mobile-doctor.mjs [project dir]   (prints JSON, exits 0)
// Runs on Windows, macOS and Linux with Node alone.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const read = p => { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } };
const exists = p => { try { fs.accessSync(p); return true; } catch { return false; } };

// What kind of app the project is. A native app is never captured from a web
// build or a browser's phone emulation: those lay out text and RTL differently.
export function detectApp(dir) {
  const pkg = (() => { try { return JSON.parse(read(path.join(dir, 'package.json'))); } catch { return {}; } })();
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const pubspec = read(path.join(dir, 'pubspec.yaml'));
  const appJson = (() => { try { return JSON.parse(read(path.join(dir, 'app.json'))); } catch { return {}; } })();
  const files = (() => { try { return fs.readdirSync(dir); } catch { return []; } })();
  const iosDir = exists(path.join(dir, 'ios')) || files.some(f => f.endsWith('.xcodeproj') || f.endsWith('.xcworkspace'));
  const androidDir = exists(path.join(dir, 'android')) || /com\.android\.application/.test(read(path.join(dir, 'app', 'build.gradle')) + read(path.join(dir, 'app', 'build.gradle.kts')));
  let framework = null;
  if (deps.expo) framework = 'expo';
  else if (deps['react-native']) framework = 'react-native';
  else if (/^\s*flutter\s*:/m.test(pubspec) || /sdk:\s*flutter/.test(pubspec)) framework = 'flutter';
  else if (deps['@capacitor/core'] || files.some(f => /^capacitor\.config\./.test(f))) framework = 'capacitor';
  else if (deps['@nativescript/core']) framework = 'nativescript';
  else if (iosDir || androidDir) framework = 'native';
  const expo = appJson.expo || {};
  const platforms = framework === 'expo'
    ? (expo.platforms || ['ios', 'android']).filter(p => p !== 'web')
    : [...(androidDir || framework && framework !== 'native' ? ['android'] : []), ...(iosDir || framework && framework !== 'native' ? ['ios'] : [])];
  const ids = {
    android: expo.android?.package || (read(path.join(dir, 'android', 'app', 'build.gradle')) + read(path.join(dir, 'android', 'app', 'build.gradle.kts'))).match(/applicationId\s*=?\s*["']([\w.]+)["']/)?.[1] || null,
    ios: expo.ios?.bundleIdentifier || null,
  };
  return { native: !!framework, framework, platforms: [...new Set(platforms)], appIds: ids };
}

function which(cmd) {
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.split(/\r?\n/)[0].trim() : null;
}
function run(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 20000, shell: process.platform === 'win32' });
  return r.status === 0 ? (r.stdout || '') + (r.stderr || '') : null;
}

export function sdkRoot(env = process.env, platform = process.platform, home = os.homedir()) {
  if (env.ANDROID_HOME) return env.ANDROID_HOME;
  if (env.ANDROID_SDK_ROOT) return env.ANDROID_SDK_ROOT;
  const guess = platform === 'win32' ? path.join(env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), 'Android', 'Sdk')
    : platform === 'darwin' ? path.join(home, 'Library', 'Android', 'sdk')
    : path.join(home, 'Android', 'Sdk');
  return guess;
}

function androidTools() {
  const root = sdkRoot();
  const exe = process.platform === 'win32' ? '.exe' : '';
  const bat = process.platform === 'win32' ? '.bat' : '';
  const pick = (...c) => c.find(exists) || null;
  const t = {
    sdk: exists(root) ? root : null,
    adb: which('adb') || pick(path.join(root, 'platform-tools', 'adb' + exe)),
    emulator: pick(path.join(root, 'emulator', 'emulator' + exe)) || which('emulator'),
    sdkmanager: pick(path.join(root, 'cmdline-tools', 'latest', 'bin', 'sdkmanager' + bat)) || which('sdkmanager'),
    avdmanager: pick(path.join(root, 'cmdline-tools', 'latest', 'bin', 'avdmanager' + bat)) || which('avdmanager'),
  };
  t.avds = t.emulator ? (run(t.emulator, ['-list-avds']) || '').split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('INFO')) : [];
  t.devices = t.adb ? (run(t.adb, ['devices']) || '').split(/\r?\n/).slice(1).filter(l => /\tdevice$/.test(l)).map(l => l.split('\t')[0]) : [];
  // Can this machine run an x86_64 emulator at speed? (emulator -accel-check)
  const accel = t.emulator ? run(t.emulator, ['-accel-check']) : null;
  t.acceleration = accel == null ? 'unknown' : /is installed and usable|accel:\s*0/i.test(accel) ? 'ok' : 'missing';
  return t;
}

function iosTools() {
  if (process.platform !== 'darwin') return { available: false, why: 'The iOS simulator runs only on a Mac.' };
  const xcrun = which('xcrun');
  const sims = xcrun ? run('xcrun', ['simctl', 'list', 'devices', 'available', '-j']) : null;
  let booted = [], count = 0;
  try { const j = JSON.parse(sims); for (const list of Object.values(j.devices)) for (const d of list) { count++; if (d.state === 'Booted') booted.push(d.name); } } catch {}
  return { available: !!xcrun && count > 0, xcrun: !!xcrun, simulators: count, booted, why: xcrun ? (count ? null : 'Xcode has no simulator runtimes: install one in Xcode > Settings > Components.') : 'Xcode is not installed.' };
}

export function plan(app, host) {
  if (!app.native) return { route: 'web', note: 'Not a native app: record.mjs (browser) is the right recorder.' };
  const out = [];
  for (const p of app.platforms) {
    if (p === 'android') {
      const a = host.android;
      if (a.devices.length) out.push({ platform: p, route: 'emulator', ready: true, note: `Device ${a.devices[0]} is running.` });
      else if (a.acceleration === 'missing') out.push({ platform: p, route: 'cloud-or-phone', ready: false, note: 'No hardware acceleration for the emulator: turn on virtualization (Windows: Windows Hypervisor Platform), or use a cloud device or the phone.' });
      else if (a.emulator && a.avds.length) out.push({ platform: p, route: 'emulator', ready: true, note: `Boot AVD ${a.avds[0]}.` });
      else out.push({ platform: p, route: 'emulator', ready: false, note: a.sdkmanager ? 'Install a system image and create an AVD (SKILL.md, Android setup).' : 'Install the Android command-line tools first (SKILL.md, Android setup).' });
    }
    if (p === 'ios') {
      const i = host.ios;
      out.push(i.available ? { platform: p, route: 'simulator', ready: true, note: i.booted[0] ? `Simulator ${i.booted[0]} is booted.` : 'Boot a simulator.' }
        : { platform: p, route: 'cloud-or-phone', ready: false, note: i.why });
    }
  }
  return { route: 'native', platforms: out };
}

function main() {
  const dir = path.resolve(process.argv[2] || '.');
  const app = detectApp(dir);
  const host = { os: process.platform, arch: process.arch, java: !!which('java'), maestro: !!which('maestro'), ffmpeg: !!which('ffmpeg') };
  if (app.native) { host.android = androidTools(); host.ios = iosTools(); }
  console.log(JSON.stringify({ app, host, plan: plan(app, host) }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
