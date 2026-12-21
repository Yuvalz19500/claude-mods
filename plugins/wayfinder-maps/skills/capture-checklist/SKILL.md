---
name: "capture-checklist"
description: "Use when a ticket's checklist is due (implement-ticket step 5) or the user asks for a recorded demo of a change: Claude runs every checklist item in the app itself, records a video or screenshots of it, watches the logs for errors, publishes a checklist page that plays on any device, phone included, and walks the user through it in the chat one item per message, each with its video or screenshots, waiting for their verdict before the next."
---

# Capture checklist

A checklist the user reviews by watching, not by running the app. For each item Claude drives the app, records it, collects every error seen while it ran, and puts the clip or screenshots on the item's card. The user approves or writes what to change, from a phone or a computer. Each change is fixed and re-recorded, and the card shows the new capture beside the old one.

Beside this file: `record.mjs` (the Playwright recorder for web and Electron apps), `mobile-doctor.mjs` (whether a repo is a native mobile app and what this machine can run it on), `page/index.html` (the checklist page).

## 1. Sort the items

Start from the ticket's checks: what the user must see working and looking right. Everything Claude can check without a person (tests, builds, scripts) is still run and kept off the page, as before. Sort each remaining item by how it is shown:

- **Video** for anything that moves or responds: a flow, an animation, a transition, input, data arriving. One item, one clip, 5 to 40 seconds.
- **Screenshots** for how a static screen looks: layout, both themes, window or phone sizes, empty and error states. A set of PNGs per item.
- **Native mobile app?** Then every item is captured on an emulator or simulator from the real build (**Native mobile apps** below), whatever its kind.
- **Run it yourself** only where no capture can show it: the feel or speed on the user's own hardware, sound, a real device, an OS or check on a machine the cloud lacks (Windows- or macOS-only behaviour, the system tray, installers, signing). These keep the old short numbered steps on their card. The user has said such items can stay manual.

## 2. Record, by kind of app

| App | How it is driven and recorded | Where |
| --- | --- | --- |
| Web app | `record.mjs`, `app.kind: "web"`: Playwright video, any viewport, `colorScheme` light or dark | Cloud container |
| Mobile web (a site or web app people open in a phone browser) | `record.mjs` with `device` (a Playwright device name such as `"iPhone 15"`, `"Pixel 7"`) on the app or one shot | Cloud container |
| Native mobile app: React Native, Expo, Flutter, Capacitor, NativeScript, Swift or Kotlin | The real app build on an Android emulator or iOS simulator, driven and recorded by Maestro: **Native mobile apps** below. Never its web build, never `record.mjs` | User's PC or Mac, then a cloud device, then the user's phone |
| Electron desktop | `record.mjs`, `app.kind: "electron"` (`args`, `cwd`, optional `executablePath`): Playwright records the app's first window | Cloud container |
| Other desktop apps that build on Linux (Tauri, Qt, Flutter desktop, a Linux game build) | `Xvfb :99 -screen 0 1280x720x24 &`, start the app with `DISPLAY=:99`, record with `ffmpeg -f x11grab -video_size 1280x720 -framerate 30 -i :99 -t 30 <id>.mp4`, drive with the app's own test hooks or `xdotool` (install it if missing), screenshots with `ffmpeg -f x11grab -i :99 -frames:v 1 <id>.png`; collect the app's stdout/stderr and log file | Cloud container |
| Windows-only desktop | Manual by default. When the user asks, Remote Control on their PC: `ffmpeg -f gdigrab -framerate 30 -i title="<window title>" -t 30 <id>.mp4` | User's PC |

Every capture ends as MP4 or PNG, and every MP4 must play on an iPhone: `-c:v libx264 -profile:v high -pix_fmt yuv420p -movflags +faststart -an`, at most 1280 wide, CRF 28. Recorders that don't go through `record.mjs` (ffmpeg `x11grab` and `gdigrab` default to 4:4:4, `adb screenrecord`, `simctl`) are re-encoded with exactly those flags before they go anywhere; check with `ffprobe -v error -show_entries stream=codec_name,profile,pix_fmt <id>.mp4` (expect `h264`, `High` or `Main`, `yuv420p`). Give each video a poster, its last frame as `<id>-poster.jpg` (`record.mjs` writes it; otherwise `ffmpeg -sseof -0.5 -i <id>.mp4 -frames:v 1 -q:v 4 <id>-poster.jpg`). Keep each file under 30 MiB: the checklist page's files cap at 32 MiB, and the chat walk sends the same files. Split a long flow into two items rather than lower the quality.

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

`record.mjs` writes `<id>.mp4`, `<id>-poster.jpg`, `<id>-<name>.png`, `<id>.vtt` and `manifest.json` (per shot: errors, warnings, failed requests, step timings, duration, `ok`). It exits non-zero when a shot had a failed step or an error.

## Native mobile apps

A native app is recorded only from its real build, on an Android emulator or iOS simulator. Its web build (Expo web, react-native-web, Flutter web) and a browser's phone emulation lay out text, fonts, safe areas and right-to-left languages differently from the app: a checklist recorded from them once passed every item while the TestFlight build had every screen out of place and Hebrew running left to right. So `record.mjs` never records a native app, not even "for the flows", and no card of a native app shows a browser capture.

### 1. Find out what the machine can run

Run `node <this folder>/mobile-doctor.mjs <repo>` first. It says whether the repo is a native app (`app.native`, its framework, platforms and app ids) and, per platform, what this machine has: Android SDK, emulator acceleration, AVDs, running devices, Xcode simulators, Java, Maestro. The cloud container has no `/dev/kvm`, so it never runs an emulator: start a Remote Control session on the user's machine in the repo folder (`wayfinder-wave-runner` **Builds for an OS only one of the user's machines has**) and do everything below there. Android runs on Windows, macOS and Linux; the iOS simulator only on a Mac. When the user has a Mac and a PC, record iOS on the Mac and Android on either.

### 2. Install what is missing

The user asked for the tools to be installed where they can be, so install them yourself; say in one line what you installed. Stop and ask only for a step that needs them (an admin prompt, a reboot, a sign-in).
- **Java 17+** (Maestro and the Android tools need it): Windows `winget install --id Microsoft.OpenJDK.17 -e`, macOS `brew install openjdk@17`, Linux the distro's `openjdk-17-jdk`.
- **Maestro**: macOS and Linux `curl -fsSL "https://get.maestro.mobile.dev" | bash`; Windows: download `https://github.com/mobile-dev-inc/maestro/releases/latest/download/maestro.zip`, extract it to `%LOCALAPPDATA%\maestro` and add its `bin` to the user's PATH. Check with `maestro --version`.
- **Android SDK** (when `mobile-doctor` finds no `sdkmanager`): download the current "command line tools only" zip for the OS from developer.android.com/studio, extract it so `cmdline-tools/latest/bin` sits under the SDK folder `mobile-doctor` printed (`%LOCALAPPDATA%\Android\Sdk` on Windows, `~/Library/Android/sdk` on macOS, `~/Android/Sdk` on Linux), and set `ANDROID_HOME` to it. Then `sdkmanager --licenses` (tell the user in one line that this accepts the Android SDK licence) and `sdkmanager "platform-tools" "emulator" "system-images;android-35;google_apis;<abi>"`, `<abi>` = `x86_64`, or `arm64-v8a` on Apple Silicon and ARM Windows. Use a `google_apis` image, not `google_apis_playstore`: only it allows `adb root`, which setting the language needs.
- **Acceleration**: when `mobile-doctor` reports `acceleration: missing`, the emulator would crawl. On Windows it needs the "Windows Hypervisor Platform" feature, which takes an admin prompt and a reboot: ask the user once. Until then, use the next route.
- **An AVD**: `avdmanager create avd -n capture-pixel -k "system-images;android-35;google_apis;<abi>" -d pixel_8`.
- **iOS** (Mac only): Xcode from the App Store and a simulator runtime (Xcode > Settings > Components) need the user; ask once. With Xcode in place, `xcrun simctl list devices available` names the simulators.

### 3. Build the app the way it ships, in its language

- Build a **release** build, the closest to what TestFlight and the Play Store get: Expo `npx expo run:android --variant release` / `npx expo run:ios --configuration Release`; React Native `cd android && ./gradlew assembleRelease` / `npx react-native run-ios --mode Release`; Flutter `flutter build apk --release` / `flutter build ios --simulator` (Flutter builds only debug for the simulator). Where a release build for the simulator fails, `--profile` or a debug build with the JS bundled (no Metro, no dev menu) is next best; say on the card which it was.
- **Language and direction.** Record in the language the user's own users see. Find the app's default and supported languages (its i18n setup, `supportsRTL`/`forceRTL`, `I18nManager`, `CFBundleLocalizations`, `<locale-config>`). A right-to-left app (Hebrew, Arabic) is recorded with the device in that language, and an app with both directions gets each screen-looks item once per direction.
  - Android: boot, then `adb root`, `adb shell "setprop persist.sys.locale he-IL; stop; start"`, wait for `adb shell getprop sys.boot_completed` to read `1` again, and check `adb shell getprop persist.sys.locale`. On Android 13+, `adb shell cmd locale set-app-locales <app id> --locales he-IL` sets only the app.
  - iOS: `maestro start-device --platform ios --device-locale he_IL` creates and boots a simulator in that language, or on an existing one `xcrun simctl spawn booted defaults write -g AppleLanguages -array he` and `... AppleLocale -string he_IL`, then shut it down and boot it again.
- Boot Android with `emulator -avd capture-pixel -no-snapshot-save -no-boot-anim` in the background (a detached process the session watches), `adb wait-for-device`, then wait for `sys.boot_completed`. Install with `adb install -r <apk>` or `xcrun simctl install booted <App.app>`.

### 4. Drive and record with Maestro

One flow per item in `capture/flows/<id>.yaml`, the steps from the card, each step's words in its `label`:
```yaml
appId: com.example.app
---
- launchApp: { clearState: true }
- startRecording: <id>
- tapOn: { text: "פרויקט חדש", label: "Press New project" }
- inputText: "Garden plan"
- assertVisible: "Garden plan"
- takeScreenshot: <id>-end
- stopRecording
```
Run `maestro test --test-output-dir capture/maestro capture/flows/<id>.yaml` (add `--device <serial or udid>` when several are running). Take the MP4 and PNGs from the output folder, re-encode each MP4 with the flags under step 2, write its poster, and build the `.vtt` from the labels' times in its `commands.json`. Maestro selects by visible text and accessibility ids, which work on every framework. Where a flow can't be made to work, `adb shell screenrecord --time-limit 60 /sdcard/<id>.mp4` with `adb shell input tap/text/keyevent`, or `xcrun simctl io booted recordVideo <id>.mp4`, record the same thing.

Collect the app's errors for each item like `manifest.json` does for the web: `adb logcat -c` before, then `adb logcat -d --pid=$(adb shell pidof -s <app id>) *:E` and the `ReactNativeJS` tag after; on iOS `xcrun simctl spawn booted log show --last 3m --style compact --predicate 'process == "<App>"' --level error`. A crash or red-box is a failing item.

### 5. When the machine can't run it

Go down this list, and tell the user in one line which route each platform took and why:
1. **The user's machine** (the steps above). Default for Android everywhere and for iOS on a Mac.
2. **A cloud device**, when their machine can't (no acceleration and no OK yet to turn it on, or iOS with no Mac), only after the user says yes once and gives the account: they own its cost and data. Maestro Cloud runs the same flows on Android emulators and iOS simulators (`maestro cloud --api-key <key> --project-id <id> --app-file <apk or simulator .app> --device-locale he_IL capture/flows`) and keeps a video of each flow; an iOS simulator `.app` without a Mac comes from EAS Build for Expo apps (`"ios": { "simulator": true }` in a build profile). Firebase Test Lab (`gcloud firebase test android run`, video per run, a small free daily quota) runs Android only and shuts down on 30 Sep 2027. Never a paid CI runner (`wayfinder-wave-runner` rule). Keys stay out of the repo and the page.
3. **The user's phone.** The items become "Run it yourself" on a real phone: the card names the build to install (the TestFlight or internal-testing build, or the APK attached), the language to set, and the steps. In the chat walk the user can reply with a screen recording, which goes on the card as that item's capture, or just OK.

### 6. Say where it ran

Every capture of a native app sets `capturedOn` on its version in `checklist.json`, e.g. `"Android emulator · Pixel 8 · Android 15 · he-IL · release build"` or `"iPhone 16 simulator · iOS 18.2 · he · Release"`, and the card shows it above the clip. A "Run it yourself" item says which device to use. Before publishing, check that no native item's capture came from a browser.

## 3. Watch the logs, check the clips

- Every console error, uncaught exception, failed request (and 4xx/5xx response) during a shot is in `manifest.json`. Treat each like a failing test: fix it at its cause, then re-record the shot. Don't send the user a capture whose log shows an error the ticket caused; one that comes from outside the ticket gets one line on the card saying so.
- For other recorders, collect the same thing: the app's `adb logcat` or simulator log (**Native mobile apps**, step 4), the desktop app's stderr and log file.
- Note timings that bear on performance on the card: page load, the slowest step, frame drops the app's own tools report. The cloud has no GPU, so say so where smoothness matters, and keep a "Run it yourself" item for real performance on the user's machine.
- Look at every capture before it goes out: view the PNGs, and pull frames from each video (`ffmpeg -i <id>.mp4 -vf fps=1 frames/<id>-%02d.png`) and view them. Check the end state is the one the card's Expect line names, nothing is cut off, no secret or personal data shows. Re-shoot a capture that shows the wrong thing; never send it with a note.

## 4. Publish the checklist page

1. Copy `page/index.html` into a fresh folder, put the captures under `media/`, and write `checklist.json` beside it:
   ```json
   { "title": "Wave 3 · 012 checklist", "ticket": "012: Create projects", "build": "npm run dev", "recordedAt": "<ISO time>",
     "items": [ { "id": "01-create-project", "title": "Creating a project", "steps": ["Open Projects", "Press New project", "Name it and press Enter"],
       "expect": "The project shows at the top of the list.", "versions": [ { "label": "v1", "video": "01-create-project.mp4", "captions": "01-create-project.vtt", "poster": "01-create-project-poster.jpg",
       "screenshots": ["01-create-project-end.png"], "errors": [], "warnings": [], "failedRequests": [] } ] },
       { "id": "05-tray-menu", "title": "Tray menu on Windows", "manual": "Needs Windows: the cloud can't show the system tray.", "steps": ["…"], "expect": "…", "versions": [] } ] }
   ```
   A native app's versions also carry `capturedOn` (**Native mobile apps**, step 6). `errors`, `warnings` and `failedRequests` come from `manifest.json` (shorten URLs to their path). The title follows `wayfinder-wave-runner` **Manual-test checklist**.
2. Create the page with the Artifact server's publish-from-files tool (every file, `index.html` first), then declare the `db` capability on it (`{ "db": {} }`). The page saves each card's verdict and comment to the `reviews` collection, one document per item id. Always start from this skill's current `page/index.html`, never a copy from an earlier ticket: it plays each video from a `blob:` URL it fetches (falling back to the file itself), the way that played on an iPhone in the Claude app; pages from 0.20 and earlier showed a crossed-out play button there.
3. Open the page once on a phone viewport (the browser pane's mobile preset, or Playwright with `devices['iPhone 15']`): every video's `src` is a `blob:` URL, its `readyState` reaches 4, and nothing is wider than the screen. Then post the link and start the walk (step 5) in the same turn.

## 5. Walk it in the chat, one item at a time

The user reviews in the thread, from their phone, without opening anything: Claude sends the checklist one item per message, in checklist order, and waits for their verdict before the next. The page stays the record and the place to review on a computer.

- **One message per item**, with the item's files attached (`post_message` `attached_outputs`, kind `file`: the MP4 for a video item, every PNG for a screenshot item; place each file in the project's shared folder first, `/mnt/project-files/...` in a cloud thread, `SendUserFile` on a device). The message is:
  ```
  **3 of 14: Snapping on and off**
  Recorded on: <its capturedOn, for a native app>.
  In the clip: <what the capture shows, from the item's steps, in one or two sentences>.
  **Check:** <the item's Expect line: exactly what they should see>.
  ```
  The first message says once, above item 1, that they can reply OK or say what to change, and that the page has the same items. A "Run it yourself" item sends its numbered steps in place of a clip, and is sent only when the user says they're at their computer (keep it for the end otherwise).
- **Wait for their reply.** OK, pass, a thumbs up or similar is `approved`; anything else is a change, in their words. Save it to the page too (`db_write` to `reviews/<id>`: `verdict`, `comment`, `at`), so the page and the chat agree. Then send the next item. A change starts its fixer at once, in parallel (step 6); the walk goes on meanwhile.
- **Re-captures join the walk.** When a fix lands and its item is re-recorded, send that item again as its own message (`**3 of 14, after fix: <title>**`, a one-line Fixed, the new file), after the item in progress.
- **Last comes the merge question.** When every item is approved, the card saying every fix they asked for is in (with the OK to merge, `implement-ticket` step 6) is the final message, after the last item and its last re-capture.
- If the user reviewed on the page first, read `reviews` (step 6) and walk only the items with no verdict and the ones with a change since fixed.

## 6. Read the reviews, fix, re-capture

- Verdicts arrive in the chat (step 5). When the user says they reviewed on the page (or asks you to look), read `reviews` with the Artifact server's `db_list` (slug, collection `reviews`). Each document: `verdict` (`approved`, `change` or empty), `comment`, `at`. A comment without a verdict is still a note to act on.
- Each `change` or comment goes to a fixer as `implement-ticket` step 5 says (parallel, one per finding or per group sharing a cause). Every verdict or comment on how a screen looks is also added to the project's taste log (`design-pass` step 5), approvals included, and a design note goes to the design agent rather than a generic fixer.
- When a fix lands, re-record only the items it touched (`record.mjs capture/shots.json <id> …`). Keep the old files: rename the earlier `media/<id>.mp4` to `<id>-v1.mp4` (and its PNGs and VTT the same way) before recording, and append a new entry to that item's `versions`, labelled `v2, after fix`, with a one-line `fixed` saying what changed. The card shows the newest capture and puts the earlier ones under "Before".
- Republish only the changed files (publish-from-files, patch mode: `checklist.json` and the new media). Clear the fixed items' review (`db_write` the document with an empty verdict, keeping the comment) so the card reads "Re-captured" until the user looks again, and send the item again in the chat walk (step 5).
- When every card is approved, the ticket's pre-merge pass starts (`implement-ticket` step 6). The page is a ticket artifact: it stays until the wave merge thread deletes it (`wayfinder-wave-runner` **The wave's artifacts**).

## Outside a wave

The same steps work for any change the user wants to see: a single PR, a bug fix, a design pass. Title the page after the change, and skip the wave rules.
