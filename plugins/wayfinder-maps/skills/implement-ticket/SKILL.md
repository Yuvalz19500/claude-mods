---
name: "implement-ticket"
description: "Use in a wave's ticket thread or ticket session: build one spec ticket test-first on a branch cut from main, test it in this thread's own container (or this session's worktree), publish its checklist, then after the user's OK run its own pre-merge pass and full run and merge it straight into main (or hand it to the parent session to merge), pulling main in whenever another ticket lands."
---

# Implement one wave ticket

A wave gives every frontier ticket its own thread, with its own cloud container (see `wayfinder-wave-runner`). This skill is what one of those threads does, from the first commit to the merge into `main`. The thread owns exactly one ticket and never works another. The ticket is a piece of work that stands on its own: it runs its own pre-merge pass and its own full run, and merges into `main` as soon as they are green, without waiting for the rest of the wave.

The brief that started the thread names the spec, the ticket, the wave number `N` and the ticket branch `<map>/wave-N--NNN-<short-name>`, where `<map>` is the map's name (`wayfinder-wave-runner` **Branches and PRs**). There is no wave branch: the ticket branch is cut from `main` and its PR goes into `main`. Never push under a generated branch name such as `claude/project-thread-...`, even if the harness assigned one: rename the branch to the one below before the first push (`wayfinder-wave-runner` **Never a generated branch name**).

**Regular-session mode.** When the brief says so, this is a nested session in its own worktree, started by a parent session outside a Claude project. Follow the steps below with the overrides under **In a ticket session** in `regular-sessions.md` beside the `wayfinder-wave-runner` skill (`find ~/.claude/plugins -path '*wayfinder-maps*/skills/wayfinder-wave-runner/regular-sessions.md'`). In short: step 1 cuts no branch and opens no PR; nothing is committed or pushed; tests run in this worktree; code review and the test audit run before the checklist; the report goes back to the parent, which verifies, runs the full run, commits and merges into `main` (steps 6 and 7 are the parent's).

**Whenever `main` moves.** When the coordinator says another ticket has landed, pull `main` into this ticket branch as `wayfinder-wave-runner` **Pulling main** says (merge it in, resolve, cheap checks, push; no end-to-end), at any step, once the run in progress has finished.

## 1. Set up

- Read the spec, the ticket, and every research note or decision the ticket points to. State the ticket's number and title in the thread.
- If the brief says the branch is already pushed (a wave of one ticket), `git fetch origin <ticket branch>` and check it out. Otherwise `git fetch origin main` and cut the ticket branch from it: `<map>/wave-N--NNN-<short-name>` (the ticket number and two or three words of its title). Push it and open a draft PR from it into `main`, titled `<map> wave N · NNN: <title>`, closing only this ticket.
- Post a progress checklist with the steps below.

## 2. Implement, test-first

Follow mattpocock-skills' `implement` for this ticket, calling `tdd` at the seams the ticket or spec agrees on. If the Skill tool refuses either one (they are slash commands), read its `SKILL.md` from the installed plugin and follow it. Two of its steps change here: the full test suite is not run at the end (step 3 runs the ticket's own tests instead; the full run is in step 6), and `code-review` waits for the pre-merge pass (step 6).

Rules for the implementation, and for every subagent the thread starts (briefs must say them):
- **Latest versions, no deprecated APIs.** Code against the versions the repo's lockfiles or manifests pin, read the current docs for those versions before using an API, never use anything they mark deprecated, and move code you touch off it.
- **Tests pass the `test-audit` gate.** Each test names the behavior it protects and the bug that would fail it, sits at the cheapest layer that catches that bug, and extends an existing test or kit instead of copying one.
- Follow the repo's `CLAUDE.md` (or `AGENTS.md`) for its own conventions (shared components, file-size limits, scratch folders). Where it describes a wave branch or the old one-thread-per-wave flow, this skill wins.
- Typecheck and run single test files as you go. Commit and push after every meaningful step, so the work survives a lost container.

## 3. Test the ticket, here

This is the ticket's one end-to-end run before its full run, so the build the user checks is sound. Right after implementing, run in this thread's own container the cheap layers the ticket affects (type checks, lint, unit and backend tests) and the ticket's own end-to-end specs: the ones it added or edited and the ones that drive the screens it changed. Take them from the repo's affected-tests command with `origin/main` as its base (the `lean-tests` skill sets one up if the repo lacks it), but when a change to a shared kit, fixture or config widens its pick to a large share of the suite, run only the ticket's own specs: the ticket's full run covers the rest.
- Long runs go detached with a watcher and check-ins (see `wayfinder-wave-runner`, **Long runs**), with failures streamed to a file as they happen.
- Fix every failure, pre-existing and flaky ones included, at its cause; never skip, quarantine or rerun until green. Then rerun only the failed tests until they pass. When several failures share one cause (the pointer, focus, an animation, timing under load), fix it once where all tests get it (the shared kit or fixture), not test by test.
- Tests that only run on an OS the cloud doesn't have are listed in the ticket PR for the repo's pre-release pass; no test here needs a machine of the user's.

## 4. Design pass, then verify, before the checklist

First the **design pass** (the `design-pass` skill beside this one; read its `SKILL.md` if the Skill tool refuses it) over every screen, dialog, form or card the ticket adds or visibly changes: an Opus design agent polishes them against the project's own guidelines and the screens the user already approved, iterating on its own screenshots, then a fresh-eyes critic that never saw the code ranks the three things that still feel basic and the design agent fixes them once. It adds no design rules of its own; the project's guidelines win. A ticket with no user-facing screen skips it.

Then run the repo's verify over every screen the ticket touched (its own verify skill when it has one, with the checks it lists and the rules the user stated). Run it yourself, in the thread, never in a subagent. Fix what it finds (in parallel when there are several findings, see step 6) with the cheap checks only, adding or extending the end-to-end specs that would catch each finding, and verify again only the screens the fixes touched. The ticket's full run runs those specs.

## 5. The ticket's checklist

- Publish a **capture checklist** for this ticket only, with the `capture-checklist` skill (read its `SKILL.md` beside this one if the Skill tool refuses it), following `wayfinder-wave-runner`'s **Manual-test checklist**: Claude runs every item in the app itself, records a video or screenshots of it, fixes every error its logs show, and puts the captures on the item's card with Approve, Needs change and a comment box. Only what no capture can show (an OS or check the cloud lacks, feel on the user's hardware, a real device) stays as numbered steps for the user to run. Everything Claude can check without a person is run and kept off the page.
- Mark the PR ready for review, post the checklist link, and walk the user through the checklist in the thread right away (`capture-checklist` step 5): one message per item with its video or screenshots attached, its name and what to check, waiting for their verdict before the next. The page holds the same items for review on a computer.
- If they review on the page instead, read their verdicts and comments from it when they say they're done (`capture-checklist` step 6). Walk the "Run it yourself" items one at a time as `wayfinder-wave-runner` describes, only when they say they're at their computer. The merge question comes last, after every item is approved.
- **Checklist fixes are quick iterations.** Fix what they find right away, one fixer subagent per finding (or per small group sharing a cause or the same files), in parallel, each on its own `<map>/wave-N--NNN-<short-name>--<fix>` branch in its own worktree. Fixers write the fix and the specs that would catch it, run only the cheap checks (type checks, lint and quick stages, the unit or backend tests of what they changed) and merge into the ticket branch. No end-to-end run for them: the ticket's full run covers them. Each fix is re-captured on its own card, beside the earlier capture, and sent again in the chat walk, for the user to approve again (`capture-checklist` steps 5 and 6). Rules the user states while testing are saved as conventions and added to the repo's verify checks. Every verdict or comment on a design is added to the project's taste log (`design-pass` step 5), and design notes go to a design agent (`design-pass`, end of step 5).

## 6. Pre-merge pass and full run, after the user's OK

When every item passes and the user OKs the merge, this thread takes the ticket all the way into `main`:
1. Merge the latest `main` into the ticket branch, so the pass tests the ticket as it will land beside the tickets already merged.
2. Start the ticket's **full run** in this container, on the ticket branch as it now stands (`wayfinder-wave-runner` **The full run**): detached and watched, failures streamed mid-run, every fix of its failures reproduced and run 3 times here.
3. While it runs, side by side: `code-review` over the ticket's diff against `origin/main` (the ticket's only review), verify of the screens changed since step 4 (checklist and review fixes), and the `test-audit` skill's audit of the tests the ticket added or changed. Each phase's fixes go to parallel fixer subagents as in step 5, never one agent for the whole list. The fixers write the fix and the specs that would catch it and run only the cheap checks; then the whole ticket branch passes the cheap checks once. When the full run is done, one small closing run covers everything that landed after it started: its failed tests plus the specs every fix added or edited. Never a second full run. Verify the screens the full run's fixes touched.
4. If `main` moved since step 1, merge it in again, resolve the conflicts, run the cheap checks and the end-to-end specs of the files where conflicts were resolved.
5. Delete this ticket's checklist and screenshot artifacts (`wayfinder-wave-runner` **The ticket's artifacts**); a refused or unconfirmed delete doesn't hold the merge.
6. Mark the ticket done in the tracker on the ticket branch, push, mark the PR ready and merge it into `main` through `main`'s normal merge path (its merge queue, if the repo has one). Start this pass within the hour of the user's OK.

## 7. Close the ticket

- Remove every worktree the thread made (`git worktree remove`, then delete its folder), delete the ticket branch and its fixer branches locally and on the remote, stop any app or engine it started, and confirm the sweep is clean. If the cloud can't delete remote branches, list them for the wave's closing cleanup.
- Reply with the result in one short message: the PR merged into `main`, what verify, review and the full run found and fixed, and the links of any artifact page you couldn't delete.
- Tell the coordinator the ticket has merged into `main`, with those links, so it tells every open ticket thread to pull `main` (`wayfinder-wave-runner` **Pulling main**) and, once the wave's last ticket is in, does the wave's closing cleanup (**After every merge**).
- Resolve the thread.
