#!/usr/bin/env node
// Records checklist shots of a web or Electron app with Playwright.
// Usage: node record.mjs <shots.json>
// Writes, per shot, <out>/<id>.mp4 (when video), <id>-<name>.png screenshots,
// <id>.vtt captions, and one <out>/manifest.json with every shot's errors and timings.
// Shot file format: see "Shot file" in SKILL.md beside this script.

import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const MAX_BYTES = 30 * 1024 * 1024; // artifact files cap at 32 MiB

function loadPlaywright() {
  const tries = [path.join(process.cwd(), 'noop.js'), import.meta.url];
  for (const from of tries) {
    const req = createRequire(from);
    for (const name of ['playwright', '@playwright/test']) {
      try { return req(name); } catch {}
    }
  }
  throw new Error('Playwright not found: install it in the project (npm i -D playwright) or globally.');
}

function vttTime(ms) {
  const t = Math.max(0, Math.round(ms));
  const h = String(Math.floor(t / 3600000)).padStart(2, '0');
  const m = String(Math.floor(t / 60000) % 60).padStart(2, '0');
  const s = String(Math.floor(t / 1000) % 60).padStart(2, '0');
  return `${h}:${m}:${s}.${String(t % 1000).padStart(3, '0')}`;
}

export function buildVtt(cues, endMs) {
  const lines = ['WEBVTT', ''];
  cues.forEach((c, i) => {
    const end = i + 1 < cues.length ? cues[i + 1].at : endMs;
    if (end <= c.at) return;
    lines.push(`${vttTime(c.at)} --> ${vttTime(end)}`, c.text, '');
  });
  return lines.join('\n');
}

function toMp4(src, dest) {
  const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', src,
    '-vf', "scale='min(1280,iw)':-2", '-c:v', 'libx264', '-crf', '28', '-preset', 'veryfast',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', dest], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr || r.error}`);
}

// The clip's last frame as a JPEG, the video's poster on the page until it plays.
function poster(mp4, dest) {
  const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-sseof', '-0.5', '-i', mp4,
    '-frames:v', '1', '-q:v', '4', dest], { encoding: 'utf8' });
  return r.status === 0 && fs.existsSync(dest);
}

async function runStep(page, step, base) {
  const [verb] = Object.keys(step).filter(k => k !== 'label');
  const arg = step[verb];
  switch (verb) {
    case 'goto': return page.goto(new URL(arg, base || undefined).toString());
    case 'click': return page.locator(arg).first().click();
    case 'fill': return page.locator(arg[0]).first().fill(arg[1]);
    case 'type': return page.locator(arg[0]).first().pressSequentially(arg[1], { delay: 60 });
    case 'press': return page.keyboard.press(arg);
    case 'hover': return page.locator(arg).first().hover();
    case 'scroll': return page.mouse.wheel(0, arg);
    case 'waitFor': return page.locator(arg).first().waitFor({ timeout: 15000 });
    case 'expectText': return page.getByText(arg).first().waitFor({ timeout: 15000 });
    case 'pause': return page.waitForTimeout(arg);
    case 'eval': return page.evaluate(arg);
    case 'screenshot': return null; // handled by the caller
    case undefined: return null; // a label-only step
    default: throw new Error(`unknown step "${verb}"`);
  }
}

async function openTarget(pw, app, shot, videoDir) {
  const video = shot.video !== false;
  const size = app.viewport || { width: 1280, height: 720 };
  if (app.kind === 'electron') {
    const eapp = await pw._electron.launch({
      args: app.args || ['.'], cwd: app.cwd, executablePath: app.executablePath, env: { ...process.env, ...app.env },
      ...(video ? { recordVideo: { dir: videoDir, size } } : {}),
    });
    const page = await eapp.firstWindow();
    return { page, close: () => eapp.close() };
  }
  const browser = await pw.chromium.launch();
  const name = shot.device ?? app.device;
  const device = name ? pw.devices[name] : null;
  if (name && !device) throw new Error(`unknown device "${name}"`);
  const vp = device ? device.viewport : (shot.viewport || size);
  const ctx = await browser.newContext({
    ...(device || { viewport: vp }),
    colorScheme: shot.colorScheme || app.colorScheme || 'light',
    ...(app.storageState ? { storageState: app.storageState } : {}),
    ...(video ? { recordVideo: { dir: videoDir, size: vp } } : {}),
  });
  const page = await ctx.newPage();
  return { page, close: async () => { await ctx.close(); await browser.close(); } };
}

async function recordShot(pw, cfg, shot) {
  const out = cfg.out;
  const tmp = fs.mkdtempSync(path.join(out, '.rec-'));
  const result = { id: shot.id, title: shot.title, video: null, captions: null, screenshots: [], errors: [], warnings: [], failedRequests: [], steps: [], ok: true };
  const { page, close } = await openTarget(pw, cfg.app, shot, tmp);
  const video = shot.video !== false;
  page.setDefaultTimeout(cfg.timeout ?? 10000);
  const t0 = Date.now();
  page.on('console', m => {
    if (m.type() === 'error') result.errors.push(`console: ${m.text()}`);
    else if (m.type() === 'warning') result.warnings.push(`console: ${m.text()}`);
  });
  page.on('pageerror', e => result.errors.push(`uncaught: ${e.message}`));
  page.on('requestfailed', r => result.failedRequests.push(`${r.method()} ${r.url()} ${r.failure()?.errorText || ''}`.trim()));
  page.on('response', r => { if (r.status() >= 400) result.failedRequests.push(`${r.status()} ${r.request().method()} ${r.url()}`); });
  const cues = [];
  try {
    for (const step of shot.steps || []) {
      const at = Date.now() - t0;
      if (step.label) cues.push({ at, text: step.label });
      if (step.screenshot) {
        const file = `${shot.id}-${step.screenshot}.png`;
        await page.screenshot({ path: path.join(out, file), fullPage: !!step.fullPage });
        result.screenshots.push(file);
        continue;
      }
      await runStep(page, step, cfg.app.url);
      result.steps.push({ step, ms: Date.now() - t0 - at });
      if (!('pause' in step) && video) await page.waitForTimeout(cfg.stepDelay ?? 500); // so a viewer can follow
    }
    await page.waitForTimeout(shot.tail ?? 800); // let the end state show
  } catch (e) {
    result.ok = false;
    result.errors.push(`step failed: ${e.message.split('\n')[0]}`);
    try {
      const file = `${shot.id}-failure.png`;
      await page.screenshot({ path: path.join(out, file) });
      result.screenshots.push(file);
    } catch {}
  }
  const endMs = Date.now() - t0;
  result.durationMs = endMs;
  const vid = page.video();
  await close();
  if (vid) {
    const webm = await vid.path();
    const mp4 = `${shot.id}.mp4`;
    toMp4(webm, path.join(out, mp4));
    result.video = mp4;
    if (poster(path.join(out, mp4), path.join(out, `${shot.id}-poster.jpg`))) result.poster = `${shot.id}-poster.jpg`;
    const bytes = fs.statSync(path.join(out, mp4)).size;
    result.videoBytes = bytes;
    if (bytes > MAX_BYTES) result.warnings.push(`video is ${(bytes / 1048576).toFixed(1)} MiB, over the 30 MiB budget: split the shot`);
  }
  if (cues.length) {
    const vtt = `${shot.id}.vtt`;
    fs.writeFileSync(path.join(out, vtt), buildVtt(cues, endMs));
    result.captions = vtt;
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  return result;
}

async function main() {
  const file = process.argv[2];
  if (!file) { console.error('usage: node record.mjs <shots.json>'); process.exit(2); }
  const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
  cfg.out = path.resolve(path.dirname(file), cfg.out || 'capture');
  fs.mkdirSync(cfg.out, { recursive: true });
  const only = process.argv.slice(3);
  const pw = loadPlaywright();
  const manifestPath = path.join(cfg.out, 'manifest.json');
  const prior = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { shots: [] };
  const shots = cfg.shots.filter(s => !only.length || only.includes(s.id));
  const done = [];
  for (const shot of shots) {
    const r = await recordShot(pw, cfg, shot);
    done.push(r);
    console.log(`${r.ok && !r.errors.length ? 'ok  ' : 'FAIL'} ${r.id}  ${r.video || ''} ${r.screenshots.join(' ')}  errors:${r.errors.length} failedRequests:${r.failedRequests.length}`);
  }
  // Re-running some shots keeps the others' entries.
  const merged = prior.shots.filter(s => !done.some(d => d.id === s.id)).concat(done);
  const order = cfg.shots.map(s => s.id);
  merged.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  fs.writeFileSync(manifestPath, JSON.stringify({ recordedAt: new Date().toISOString(), shots: merged }, null, 2));
  if (done.some(r => !r.ok || r.errors.length)) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(e => { console.error(e); process.exit(1); });
