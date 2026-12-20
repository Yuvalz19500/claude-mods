---
name: "capture-checklist"
description: "Use when a ticket's checklist is due (implement-ticket step 5) or the user asks for a recorded demo of a change: Claude runs every checklist item in the app itself, records a video or screenshots of it, watches the logs for errors, and publishes a checklist page the user reviews from any device, phone included."
---

# Capture checklist

A checklist the user reviews by watching, not by running the app. For each item Claude drives the app, records it, collects every error seen while it ran, and puts the clip or screenshots on the item's card. The user approves or writes what to change, from a phone or a computer. Each change is fixed and re-recorded, and the card shows the new capture beside the old one.

Beside this file: `record.mjs` (the Playwright recorder), `page/index.html` (the checklist page).

## 1. Sort the items

Start from the ticket's checks: what the user must see working and looking right. Everything Claude can check without a person (tests, builds, scripts) is still run and kept off the page, as before. Sort each remaining item by how it is shown:

- **Video** for anything that moves or responds: a flow, an animation, a transition, input, data arriving. One item, one clip, 5 to 40 seconds.
- **Screenshots** for how a static screen looks: layout, both themes, window or phone sizes, empty and error states. A set of PNGs per item.
- **Run it yourself** only where no capture can show it: the feel or speed on the user's own hardware, sound, a real device, an OS or check on a machine the cloud lacks (Windows- or macOS-only behaviour, the system tray, installers, signing). These keep the old short numbered steps on their card. The user has said such items can stay manual.

## 2. Record, by kind of app

| App | How it is driven and recorded | Where |
| --- | --- | --- |
| Web app | `record.mjs`, `app.kind: "web"`: Playwright video, any viewport, `colorScheme` light or dark | Cloud container |
| Mobile web, responsive screens | `record.mjs` with `device` (a Playwright device name such as `"iPhone 15"`, `"Pixel 7"`) on the app or one shot | Cloud container |
| React Native / Expo / Flutter with a web target | `record.mjs` against the web build for flows and logic; mark native-only looks as manual or record them as below | Cloud container |
| Native Android | Remote Control on the user's PC with an emulator running: `adb shell screenrecord --time-limit 60 /sdcard/<id>.mp4`, `adb exec-out screencap -p > <id>.png`, errors from `adb logcat -d *:E`; drive with `adb shell input tap/text/keyevent` or the project's Detox/Maestro flows | User's PC (the cloud has no KVM, so no emulator) |
| Native iOS | Only on a Mac: `xcrun simctl io booted recordVideo <id>.mp4`, `xcrun simctl io booted screenshot <id>.png`. Without a Mac, manual | User's Mac |
| Electron desktop | `record.mjs`, `app.kind: "electron"` (`args`, `cwd`, optional `executablePath`): Playwright records the app's first window | Cloud container |
| Other desktop apps that build on Linux (Tauri, Qt, Flutter desktop, a Linux game build) | `Xvfb :99 -screen 0 1280x720x24 &`, start the app with `DISPLAY=:99`, record with `ffmpeg -f x11grab -video_size 1280x720 -framerate 30 -i :99 -t 30 <id>.mp4`, drive with the app's own test hooks or `xdotool` (install it if missing), screenshots with `ffmpeg -f x11grab -i :99 -frames:v 1 <id>.png`; collect the app's stdout/stderr and log file | Cloud container |
| Windows-only desktop | Manual by default. When the user asks, Remote Control on their PC: `ffmpeg -f gdigrab -framerate 30 -i title="<window title>" -t 30 <id>.mp4` | User's PC |

Every capture ends as MP4 (H.264, at most 1280 wide, CRF 28, `+faststart`, no audio) or PNG. Keep each file under 30 MiB: the checklist page's files cap at 32 MiB. Split a long flow into two items rather than lower the quality.

### The shot file (`record.mjs`)

Write one `capture/shots.json` per ticket in the scratch folder (never committed), start the ticket's build, then run `node <this folder>/record.mjs capture/shots.json` (add shot ids after it to record only those). It needs Playwright from the project or the machine and ffmpeg on the PATH.

```json
{
  "app": { "kind": "web", "url": "http://localhost:5173", "viewport": { "width": 1280, "height": 720 }, "colorScheme": "light" },
  "out": "media",
  "stepDelay": 500,
  "shots": [
    { "id": "01-create-project", "title": "Creating a project", "steps": [
      { "goto": "/projects", "label": "Open Projects" },
      { "click": "role=button[name='New project']", "label": "Press New project" },
      { "type": ["#name", "Garden plan"], "label": "Name it" },
      { "press": "Enter" },
      { "expectText": "Garden plan", "label": "It shows in the list" },
      { "screenshot": "end" }
    ]},
    { "id": "02-empty-state-dark", "title": "Empty state, dark", "video": false, "colorScheme": "dark", "device": "Pixel 7", "steps": [
      { "goto": "/projects?empty=1" }, { "screenshot": "phone-dark" }
    ]}
  ]
}
```

- Steps: `goto`, `click`, `fill` and `type` (`[selector, text]`; `type` shows the keystrokes), `press`, `hover`, `scroll` (pixels), `waitFor`, `expectText`, `pause` (ms), `eval`, `screenshot` (a name; `fullPage: true` for the whole page). Selectors are Playwright locators.
- `label` on a step becomes that moment's caption in the video (a WebVTT file the page shows as subtitles). Use the card's own step words.
- Shot ids are letters, digits and `-` only, numbered in checklist order; the page uses them as database keys.
- Sign-in: save a Playwright `storageState` once and pass it as `app.storageState`. Use test accounts and test data only.
- Each shot opens a fresh browser (or relaunches the Electron app), so a shot never depends on another. Set up its start state in its own steps or through the app's test API.

`record.mjs` writes `<id>.mp4`, `<id>-<name>.png`, `<id>.vtt` and `manifest.json` (per shot: errors, warnings, failed requests, step timings, duration, `ok`). It exits non-zero when a shot had a failed step or an error.

## 3. Watch the logs, check the clips

- Every console error, uncaught exception, failed request (and 4xx/5xx response) during a shot is in `manifest.json`. Treat each like a failing test: fix it at its cause, then re-record the shot. Don't send the user a capture whose log shows an error the ticket caused; one that comes from outside the ticket gets one line on the card saying so.
- For other recorders, collect the same thing: `adb logcat -d *:E`, the desktop app's stderr and log file.
- Note timings that bear on performance on the card: page load, the slowest step, frame drops the app's own tools report. The cloud has no GPU, so say so where smoothness matters, and keep a "Run it yourself" item for real performance on the user's machine.
- Look at every capture before it goes out: view the PNGs, and pull frames from each video (`ffmpeg -i <id>.mp4 -vf fps=1 frames/<id>-%02d.png`) and view them. Check the end state is the one the card's Expect line names, nothing is cut off, no secret or personal data shows. Re-shoot a capture that shows the wrong thing; never send it with a note.

## 4. Publish the checklist page

1. Copy `page/index.html` into a fresh folder, put the captures under `media/`, and write `checklist.json` beside it:
   ```json
   { "title": "Wave 3 · 012 checklist", "ticket": "012: Create projects", "build": "npm run dev", "recordedAt": "<ISO time>",
     "items": [ { "id": "01-create-project", "title": "Creating a project", "steps": ["Open Projects", "Press New project", "Name it and press Enter"],
       "expect": "The project shows at the top of the list.", "versions": [ { "label": "v1", "video": "01-create-project.mp4", "captions": "01-create-project.vtt",
       "screenshots": ["01-create-project-end.png"], "errors": [], "warnings": [], "failedRequests": [] } ] },
       { "id": "05-tray-menu", "title": "Tray menu on Windows", "manual": "Needs Windows: the cloud can't show the system tray.", "steps": ["…"], "expect": "…", "versions": [] } ] }
   ```
   `errors`, `warnings` and `failedRequests` come from `manifest.json` (shorten URLs to their path). The title follows `wayfinder-wave-runner` **Manual-test checklist**.
2. Create the page with the Artifact server's publish-from-files tool (every file, `index.html` first), then declare the `db` capability on it (`{ "db": {} }`). The page saves each card's verdict and comment to the `reviews` collection, one document per item id.
3. Reply in the thread with the link and stop. The user reviews when they like, on any device.

## 5. Read the reviews, fix, re-capture

- When the user says they're done (or asks you to look), read `reviews` with the Artifact server's `db_list` (slug, collection `reviews`). Each document: `verdict` (`approved`, `change` or empty), `comment`, `at`. A comment without a verdict is still a note to act on.
- Each `change` or comment goes to a fixer as `implement-ticket` step 5 says (parallel, one per finding or per group sharing a cause). Every verdict or comment on how a screen looks is also added to the project's taste log (`design-pass` step 5), approvals included, and a design note goes to the design agent rather than a generic fixer.
- When a fix lands, re-record only the items it touched (`record.mjs capture/shots.json <id> …`). Keep the old files: rename the earlier `media/<id>.mp4` to `<id>-v1.mp4` (and its PNGs and VTT the same way) before recording, and append a new entry to that item's `versions`, labelled `v2, after fix`, with a one-line `fixed` saying what changed. The card shows the newest capture and puts the earlier ones under "Before".
- Republish only the changed files (publish-from-files, patch mode: `checklist.json` and the new media). Clear the fixed items' review (`db_write` the document with an empty verdict, keeping the comment) so the card reads "Re-captured" until the user looks again. Tell the user in one line which cards have new captures.
- When every card is approved, the ticket's pre-merge pass starts (`implement-ticket` step 6). The page is a ticket artifact: it stays until the wave merge thread deletes it (`wayfinder-wave-runner` **The wave's artifacts**).

## Outside a wave

The same steps work for any change the user wants to see: a single PR, a bug fix, a design pass. Title the page after the change, and skip the wave rules.
