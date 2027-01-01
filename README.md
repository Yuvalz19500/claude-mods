# claude-mods

Mods for [Claude Code](https://claude.com/claude-code), built on the function-hooks plugin API: live panes, bands and hooks that run inside the terminal and the desktop Code tab.

This repo is a plugin marketplace. Add it once, then install any mod from it:

```bash
claude plugin marketplace add Yuvalz19500/claude-mods
claude plugin install wayfinder-maps@claude-mods
```

To update to the latest release:

```bash
claude plugin marketplace update claude-mods
claude plugin update wayfinder-maps@claude-mods
```

What changed in each version is on the [Releases](https://github.com/Yuvalz19500/claude-mods/releases) page.

## Mods

### wayfinder-maps

A side drawer for projects planned with the [`/wayfinder`](https://github.com/mattpocock/skills) skill. Run `/wayfinder-maps` to open it. It works in the desktop Code tab and in the terminal.

The Work buttons run Matt Pocock's skills, so install his `mattpocock-skills` plugin alongside it; the drawer itself reads your maps without it. This marketplace lists it too, so one marketplace gives you both (and both reach your claude.ai account and cloud sessions):

```bash
claude plugin install mattpocock-skills@claude-mods
```

`mattpocock-skills` comes straight from [mattpocock/skills](https://github.com/mattpocock/skills), always its latest version; it is not maintained here.

**The drawer**

- **Shows up when you need it.** In a project with wayfinder maps, a slim band above the prompt sums up what is ready to take and what is waiting on you, with an **Open map drawer** button. It stays out of the way everywhere else.
- **Every map in the project.** Each map shows its status (open, in progress, done, graduated to a spec), how many tickets are done, and how many are frontier, claimed, waiting on you or blocked.
- **Maps and specs.** Wayfinder maps hold decision tickets. Graduated specs (a `spec.md` beside numbered implementation tickets, or a `docs/specs/<effort>.md` with tickets in `<effort>/implementation/`) appear in their own section and are drawn the same way.
- **Tickets in steps.** Click a map to see its tickets as cards, set out in steps from top to bottom: each ticket sits one step below the last ticket it waits on. A card's edge takes its status's color, and an `after 17 ✓ 16 ◐` line names what it waits on; a long list is cut to one line ending `… +12`, and the ticket itself lists them all. Every card on a map is the same size. Cards fill the drawer's width and stack when it is narrow; a click anywhere on a card opens its ticket. **Tree** shows the same tickets as an indented list instead.
- **Status chips.** `All`, `To do`, `⚑ Frontier`, `◐ Claimed`, `◷ Waiting on you`, `◌ Blocked`, `✓ Done`: each counts its tickets and, clicked, shows only them.
- **A page per ticket.** Click a ticket to open it on its own page: its status, what it waits on and what it unblocks (each one click away), its question and answer (or the issue and its comments), **Open file** or **Open issue**, and **Work this ticket**. **← Back to map** returns to the map at that ticket.
- **Follows your theme.** Everything is drawn with the app's own elements, light or dark; the only color it adds is each status's.

**Working the tickets**

Every Work button works in a **new chat with no context**, so free tickets can be worked in parallel. In the desktop app it copies the command, says so in a toast, and opens the app's new-session page: with the project's folder selected under the prompt (the toast names it), paste (Ctrl+V, ⌘V on a Mac) and press Enter. The page keeps the folder you last chose there rather than being pointed at one, because a link that names a folder makes the app ask "Trust this workspace?", and trusting the folder already selected breaks that page's folder and branch. The app won't let anything run a command in a new chat for you, so the paste is yours. In the terminal, a terminal window of its own runs the command at once. `↗` on a button means it opens a new chat; set `workIn` to `here` to work in the current chat instead (the buttons then show `→`).

| Where | Button | What it does |
| --- | --- | --- |
| Map | **Work next: 07 ↗** | A new chat on the next ticket ready to take (`/wayfinder <map> <ticket>`). The card then reads `new chat ↗` and the button moves on to the next free ticket, so you fan out one click at a time. With nothing free it becomes **Work the map**. |
| Spec | **Implement frontier · 5 ↗** | A new chat on this plugin's `/wayfinder-maps:implement-frontier`: one wave of the spec, the tickets ready now, then it stops. |
| Spec | **Implement spec ↗** | A new chat on Matt Pocock's `/implement-spec`: wave after wave until the whole spec is done. |
| Ticket page | **Work this ticket ↗** | A new chat on that one ticket (`/wayfinder` on a map ticket, `/implement` on a spec ticket). |

**The `implement-frontier` skill**

Shipped with this plugin, for implementing a spec one wave at a time, so you can check each ticket and answer what waits on you before the next wave. Run it from the drawer or as `/wayfinder-maps:implement-frontier <spec>`, in a Claude project or a regular Claude Code session (such as the desktop app's Code tab). It:

1. Fixes the wave: the frontier tickets as they stand when it starts. Tickets that unblock during the wave wait for the next one.
2. Claims them and lands what every ticket needs first in `main`, in one small setup PR (the claim, an affected-tests command if the repo lacks one, and the repo's `CLAUDE.md` brought in line with the wave flow). There is no wave branch: every ticket gets its own branch cut from `main`, with its PR straight into `main`. A wave of only one ticket skips the setup PR and puts those commits on its ticket branch.
3. Starts one thread per ticket, each in its own cloud container (or on your own machine for a ticket that needs it), running the `implement-ticket` skill.
4. Reports the wave and stops. Each ticket thread then builds its ticket test-first, runs its own tests (its own end-to-end specs included) in its own container, polishes its screens in a design pass (an Opus design agent working from your project's own guidelines and the screens you already approved, then a fresh-eyes critic), verifies them, publishes its own capture checklist (videos and screenshots of every item, recorded by Claude, reviewed from any device), fixes your notes in quick iterations and re-records each fixed item, and after your OK runs its own pre-merge pass: the full suite in its own cloud container, side by side with code review, verify and the test audit, every failure fixed and covered by one small closing run. It then deletes its checklist and screenshot artifact pages (you confirm each delete; any it can't delete are listed for you), merges its PR straight into `main` and resolves, without waiting for the rest of the wave. Each time a ticket lands, the tickets still open pull `main` into their branches (cheap checks only), so they build and test against what has already landed. Once the last ticket is in, the coordinator cleans up the wave. What each ticket builds is usable by other work as soon as it lands; the map's one branch `map/<map>` holds all of its planning and merges into `main` (docs only) before the first wave.

It checks which tools the session has before it starts anything. In a Claude project (the project tools `start_thread_session`, `start_rc_session` or `get_channel_session_id` are there) it works as above. In a regular Claude Code session it runs the same wave with one local session per ticket instead of a thread, each in its own worktree cut from `main`, and the session you ran it in acts as coordinator: it claims the tickets, starts the sessions, reruns the checks and a secret scan in each ticket's worktree when its report arrives, shows you that ticket's checklist, and after your OK runs that ticket's full run in its worktree, commits it, merges it into `main` and tells the open ticket sessions to pull `main` in, then archives that session and removes its worktree and branch. Tests run on your machine, in each worktree, one ticket's full run at a time. Where neither kind of session can be started (e.g. a terminal session without the session tools), it runs the flow in one session with a subagent per ticket.

**More skills**

Seven more skills ship with the plugin. Claude loads each one on its own when the situation fits; you can also ask for one by name.

| Skill | When it applies | What it does |
| --- | --- | --- |
| `lean-tests` | Choosing which tests to run while implementing, merging or fixing, in any kind of project, and any repo with no affected-only test command yet. | Runs only the tests a change affects and the full suite once per pre-merge pass, on one machine (the fastest, never split) with stages in parallel and the runners' own worker settings, detached and watched, failures streamed as they happen, tests pinned to a fixed date, every failure fixed and proven on the machine that failed, later fixes covered by one small closing run of the failed tests and the specs the fixes edited. In a repo without it, sets it up itself: finds the project's own test tools (any stack, games included), uses their change-aware or hash-caching options (Bazel, Gradle, Turborepo/Nx, Playwright `--only-changed`, Vitest `--changed`, pytest-testmon and the like), wires them into one affected-tests command, proves it, and records it and the latest-versions rule in `CLAUDE.md`. Until then it falls back to the full suite. |
| `test-audit` | Writing, changing or reviewing tests in any repo, and the audit before a ticket or feature merges. | Gates every new test (what it protects, the bug that fails it, the cheapest layer that catches it, extend rather than copy, never depend on today's date or time) and, in an audit, deletes, merges or repairs tests that prove nothing new, with a report of what still proves each deleted one. `implement-frontier` holds every test to its gate. |
| `capture-checklist` | A ticket's checklist is due, or you ask to see a change working. | Runs every checklist item in the app itself and records it: Playwright video and screenshots for web, mobile-web and Electron apps in the cloud, a virtual display and ffmpeg for other Linux desktop apps, and ffmpeg on your own machine through Remote Control for Windows-only apps. A native mobile app (React Native, Expo, Flutter, Capacitor, Swift, Kotlin) is never recorded from its web build: its real release build runs on an Android emulator or iOS simulator on your machine, driven and recorded by Maestro (screens of an app with both right-to-left and left-to-right languages are captured in each direction), with the Android SDK, Java and Maestro installed for you where they're missing. When your machine can't run one, it asks you to check on your phone. Every card says what it was recorded on. Every console error, crash and failed request seen while an item runs is fixed before you see it. The checklist page shows each item's video (with its steps as captions) or screenshots, its log, Approve and Needs change buttons and a comment box, and its videos play on an iPhone too. Then Claude walks you through it in the chat, one item per message with its video or screenshots attached, the item's name and what to check, and waits for your OK or your notes before sending the next; your verdicts are saved to the page as well, and the merge question comes last. After a fix, that item is re-recorded and its card shows the new capture with the earlier one under Before. Items no capture can show (an OS the cloud lacks, feel on your hardware, a real device) stay as steps for you to run. |
| `design-pass` | A ticket's screens work and its checklist is next (`implement-ticket` step 4), or you ask to polish a screen. | Gets designs past "works" to polished, by taste rather than rules: it adds no design rules of its own, and your project's guidelines win. An Opus design agent gets your project's design guidelines, two to four screens you already approved as the bar, your past verdicts and each screen's intent, then screenshots its own work at your sizes and themes and keeps improving it until satisfied. A second Opus agent that never saw the code looks only at the screenshots and ranks the three things that still feel basic; the design agent fixes those once. Every approval, rejection or comment you give on a design is saved to a taste log (the project's memory, or `docs/design-taste.md` in the repo) with your reason, and the next pass starts from it. |
| `implement-ticket` | A wave's ticket thread, or its ticket session outside a Claude project (where it commits nothing, reviews before the checklist, and the parent session merges). | Builds one ticket test-first (Matt Pocock's `implement` with `tdd`), runs its own tests in the thread's own container, runs the design pass and verifies its screens, publishes its capture checklist, fixes your notes, and after your OK runs its own pre-merge pass and full run, merges straight into `main`, cleans up and resolves. Pulls `main` in whenever another ticket lands. |
| `wayfinder-map-threads` | Running `/wayfinder` on a map that already exists, in a Claude project or a regular session. | Claims every unblocked ticket and starts one thread per ticket (a cloud thread, or a Remote Control thread on your PC when the ticket needs it), instead of working a ticket in the current chat. The whole map is planned on one branch, `map/<map>`: every thread of every wave commits its answer straight onto it, with no branch or PR per ticket, and its one draft PR merges into `main` only once planning is done and `to-spec` and `to-tickets` have run on it. In a regular session, one local session per ticket in its own worktree, whose answer the session you started it from commits onto `map/<map>` after your OK. |
| `wayfinder-wave-runner` | Building a spec wave by wave with `implement-frontier`, in a Claude project or a regular session. | Holds `regular-sessions.md`, the one place that says how a skill tells a Claude project from a regular session and what changes in the latter. The wave's shape: one thread per ticket, each in its own container, each merging straight into `main` after its own pre-merge pass, the open tickets pulling `main` in as each one lands; no wave branch and no wave merge thread. Branch names, all starting with the map's name (`map/<map>`, the one branch for all of the map's planning, the spec and its tickets, merged into `main` before the first wave, `<map>/wave-N-setup` for the wave's setup PR, `<map>/wave-N--NNN-<short-name>` per ticket, cut from and merged into `main`, PRs titled `<map> wave N setup` and `<map> wave N · NNN: <title>`), and never a generated name such as `claude/project-thread-...`, even where the harness assigned one; models and effort, latest versions with no deprecated APIs, each ticket's own tests once in its own container, the design pass and verify before each ticket's checklist and code review in its pre-merge pass, checklist notes and review fixes as parallel quick fixers, one full run per ticket in its pre-merge pass in its own cloud container, so no test needs your machine (never split, detached and watched, failures streamed mid-run, every fix reproduced and run 3 times there, races fixed by cause once, then one small closing run instead of a second full run; tests for an OS the cloud lacks wait for the pre-release pass), capture checklists you review on any device (only items no capture can show are walked item by item), each ticket deleting its own checklist and screenshot artifacts before it merges (links of any left listed for you), and the cleanup after every merge. |

**Where it looks**

| Tracker | What it reads |
| --- | --- |
| Local markdown | Any folder (up to 4 levels deep) holding `map.md` or `spec.md` beside an `issues/` or `tickets/` folder of `NN-slug.md` files: `.scratch/<effort>/`, `.wayfinder/<effort>/`, `docs/wayfinder/<effort>/` and the like. A map's spec may also live in `docs/specs/<effort>.md` (named after the effort's folder), with its implementation tickets in `<effort>/implementation/NN-slug.md`, kept apart from the map's `issues/`; the spec shows in its own section with its tickets' progress (done when its `Status:` line says so), and its map reads graduated. Each ticket's `Type:`, `Status:`, `Assignee:` and `Blocked by:` lines (plain or `**bold**`, inline or as a list). |
| GitHub | Maps: issues labelled `wayfinder:map` in the session's repo. Specs: issues titled `Spec: …` or labelled `wayfinder:spec`; a spec's `Parent map: #n` line marks that map graduated. Their sub-issues are the tickets; a sub-issue that has sub-issues of its own (a big spec grouped by build step) is opened up into its tickets. GitHub's native blocked-by dependencies count, falling back to a task list in the map body and `Blocked by: #n` lines or a `## Blocked by` list of `- #n` items. Needs the `gh` CLI, signed in. |

Status words are folded into five states. `resolved`, `done` and closed issues are done. `claimed`, or any assignee on an open ticket, is claimed. `awaiting-design` and `ready-for-human` are waiting on you. An open ticket with an unfinished blocker is blocked. Everything else open (`open`, `ready-for-agent`) is frontier.

The drawer refreshes after every turn and every 30 seconds while it's open. GitHub is fetched at most once a minute; press **Refresh** to fetch now.

**Settings**

Where the Work buttons work, and the prompts they send, can be changed under `/config` (or `pluginConfigs` in settings):

| Option | Default |
| --- | --- |
| `workIn` | `new-chat`: a new chat with no context (on the desktop, the command copied and the app's new-session page opened; in the terminal, a window of its own). `here`: this chat. |
| `mapPrompt` | `/mattpocock-skills:wayfinder {map}` |
| `mapTicketPrompt` | `/mattpocock-skills:wayfinder {map} {ticket}` |
| `specTicketPrompt` | `/mattpocock-skills:implement {ticket}` |
| `specPrompt` | `/mattpocock-skills:implement-spec {map}` |
| `frontierPrompt` | `/wayfinder-maps:implement-frontier {map}` |

`{map}` is the map's (or spec's) path or issue URL, `{ticket}` the ticket's path or issue URL, `{title}` its title. A prompt starting with `/` runs as that slash command; anything else is sent as a message.

## Developing a mod

Each mod is a folder under `plugins/` with `.claude-plugin/plugin.json`, `hooks/hooks.json` and a hooks module. Check one with:

```bash
claude plugin validate plugins/<mod>
```

Run its tests with `claude plugin test plugins/<mod>`. Load a working copy into a session with `claude --plugin-dir plugins/<mod>`; it hot-reloads on save. Add the mod to `.claude-plugin/marketplace.json` to publish it. [`CLAUDE.md`](CLAUDE.md) has the full build-and-release checklist and the engine's gotchas.
