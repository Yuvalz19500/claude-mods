---
name: "implement-ticket"
description: "Use in a wave's ticket thread or ticket session: build one spec ticket test-first, test it in this thread's own container (or this session's worktree), publish its checklist, then after the user's OK run its pre-merge pass and merge it into the wave branch (or hand it to the parent session to merge)."
---

# Implement one wave ticket

A wave gives every frontier ticket its own thread, with its own cloud container (see `wayfinder-wave-runner`). This skill is what one of those threads does, from the first commit to the merge. The thread owns exactly one ticket. It never works another ticket, and it never runs the wave's full suite: that runs once for the whole wave, after every ticket has merged.

The brief that started the thread names the spec, the ticket, the wave number `N` and the wave branch `<map>/wave-N`, where `<map>` is the map's name (`wayfinder-wave-runner` **Branches and PRs**). Never push under a generated branch name such as `claude/project-thread-...`, even if the harness assigned one: rename the branch to the one below before the first push (`wayfinder-wave-runner` **Never a generated branch name**).

**Regular-session mode.** When the brief says so, this is a nested session in its own worktree, started by a parent session outside a Claude project. Follow the steps below with the overrides under **In a ticket session** in `regular-sessions.md` beside the `wayfinder-wave-runner` skill (`find ~/.claude/plugins -path '*wayfinder-maps*/skills/wayfinder-wave-runner/regular-sessions.md'`). In short: step 1 cuts no branch and opens no PR; nothing is committed or pushed; tests run in this worktree; code review and the test audit run before the checklist; the report goes back to the parent, which verifies, commits and merges (steps 6 and 7 are the parent's).

**A wave of one ticket.** When the brief says this is the wave's only ticket, there is no wave branch (`wayfinder-wave-runner` **A wave of one ticket**). Read every `<map>/wave-N` below as `main`, except in the ticket branch's own name. Step 1 checks out the ticket branch the wave start already cut and pushed (`git fetch origin <ticket branch>`), with its draft PR into `main`, instead of cutting one. Step 6 ends with the wave's full run and the merge into `main` (step 6, item 5), and this thread does the wave's cleanup.

## 1. Set up

- Read the spec, the ticket, and every research note or decision the ticket points to. State the ticket's number and title in the thread.
- `git fetch origin <map>/wave-N` and cut the ticket branch from it: `<map>/wave-N--NNN-<short-name>` (the ticket number and two or three words of its title). Push it and open a draft PR from it into `<map>/wave-N`, titled `<map> wave N · NNN: <title>`, closing only this ticket.
- Post a progress checklist with the steps below.

## 2. Implement, test-first

Follow mattpocock-skills' `implement` for this ticket, calling `tdd` at the seams the ticket or spec agrees on. If the Skill tool refuses either one (they are slash commands), read its `SKILL.md` from the installed plugin and follow it. Two of its steps change here: the full test suite is not run at the end (step 3 runs the ticket's own tests instead), and `code-review` waits for the pre-merge pass (step 6).

Rules for the implementation, and for every subagent the thread starts (briefs must say them):
- **Latest versions, no deprecated APIs.** Code against the versions the repo's lockfiles or manifests pin, read the current docs for those versions before using an API, never use anything they mark deprecated, and move code you touch off it.
- **Tests pass the `test-audit` gate.** Each test names the behavior it protects and the bug that would fail it, sits at the cheapest layer that catches that bug, and extends an existing test or kit instead of copying one.
- Follow the repo's `CLAUDE.md` (or `AGENTS.md`) for its own conventions (shared components, file-size limits, scratch folders). Where it describes the old one-thread-per-wave flow, this skill wins.
- Typecheck and run single test files as you go. Commit and push after every meaningful step, so the work survives a lost container.

## 3. Test the ticket, here

This is the ticket's one end-to-end run before the wave's full run, so the build the user checks is sound. Right after implementing, run in this thread's own container the cheap layers the ticket affects (type checks, lint, unit and backend tests) and the ticket's own end-to-end specs: the ones it added or edited and the ones that drive the screens it changed. Take them from the repo's affected-tests command with `<map>/wave-N` as its base (the `lean-tests` skill sets one up if the repo lacks it), but when a change to a shared kit, fixture or config widens its pick to a large share of the suite, run only the ticket's own specs: the wave's full run covers the rest.
- Long runs go detached with a watcher and check-ins (see `wayfinder-wave-runner`, **Long runs**), with failures streamed to a file as they happen.
- Fix every failure, pre-existing and flaky ones included, at its cause; never skip, quarantine or rerun until green. Then rerun only the failed tests until they pass. When several failures share one cause (the pointer, focus, an animation, timing under load), fix it once where all tests get it (the shared kit or fixture), not test by test.
- Tests that only run on an OS the cloud doesn't have are listed in the ticket PR for the repo's pre-release pass; no test here needs a machine of the user's.

## 4. Design pass, then verify, before the checklist

First the **design pass** (the `design-pass` skill beside this one; read its `SKILL.md` if the Skill tool refuses it) over every screen, dialog, form or card the ticket adds or visibly changes: an Opus design agent polishes them against the project's own guidelines and the screens the user already approved, iterating on its own screenshots, then a fresh-eyes critic that never saw the code ranks the three things that still feel basic and the design agent fixes them once. It adds no design rules of its own; the project's guidelines win. A ticket with no user-facing screen skips it.

Then run the repo's verify over every screen the ticket touched (its own verify skill when it has one, with the checks it lists and the rules the user stated). Run it yourself, in the thread, never in a subagent. Fix what it finds (in parallel when there are several findings, see step 6) with the cheap checks only, adding or extending the end-to-end specs that would catch each finding, and verify again only the screens the fixes touched. The wave's full run runs those specs.

## 5. The ticket's checklist

- Publish a **capture checklist** for this ticket only, with the `capture-checklist` skill (read its `SKILL.md` beside this one if the Skill tool refuses it), following `wayfinder-wave-runner`'s **Manual-test checklist**: Claude runs every item in the app itself, records a video or screenshots of it, fixes every error its logs show, and puts the captures on the item's card with Approve, Needs change and a comment box. Only what no capture can show (an OS or check the cloud lacks, feel on the user's hardware, a real device) stays as numbered steps for the user to run. Everything Claude can check without a person is run and kept off the page.
- Mark the PR ready for review, post the checklist link, and walk the user through the checklist in the thread right away (`capture-checklist` step 5): one message per item with its video or screenshots attached, its name and what to check, waiting for their verdict before the next. The page holds the same items for review on a computer.
- If they review on the page instead, read their verdicts and comments from it when they say they're done (`capture-checklist` step 6). Walk the "Run it yourself" items one at a time as `wayfinder-wave-runner` describes, only when they say they're at their computer. The merge question comes last, after every item is approved.
- **Checklist fixes are quick iterations.** Fix what they find right away, one fixer subagent per finding (or per small group sharing a cause or the same files), in parallel, each on its own `<map>/wave-N--NNN-<short-name>--<fix>` branch in its own worktree. Fixers write the fix and the specs that would catch it, run only the cheap checks (type checks, lint and quick stages, the unit or backend tests of what they changed) and merge into the ticket branch. No end-to-end run for them: the wave's full run covers them. Each fix is re-captured on its own card, beside the earlier capture, and sent again in the chat walk, for the user to approve again (`capture-checklist` steps 5 and 6). Rules the user states while testing are saved as conventions and added to the repo's verify checks. Every verdict or comment on a design is added to the project's taste log (`design-pass` step 5), and design notes go to a design agent (`design-pass`, end of step 5).

## 6. Pre-merge pass, after the user's OK

When every item passes and the user OKs the merge:
1. Merge the latest `<map>/wave-N` into the ticket branch, so the pass tests the ticket as it will land beside the tickets already merged.
2. Run, side by side: `code-review` over the ticket's diff against `<map>/wave-N` (the ticket's only review), verify of the screens changed since step 4 (checklist and review fixes), and the `test-audit` skill's audit of the tests the ticket added or changed. Each phase's fixes go to parallel fixer subagents as in step 5, never one agent for the whole list.
3. No end-to-end run here. The fixers write the fix and the specs that would catch it and run only the cheap checks; then the whole ticket branch passes the cheap checks once (type checks, lint and quick stages, the unit and backend tests of what the ticket changed). The wave's one full run, after every ticket has merged, runs every end-to-end spec once, these included. Running them here as well would run them twice and hold the wave for hours.
4. Merge the ticket PR into `<map>/wave-N`. If the wave branch moved meanwhile (another ticket merged), merge it in, resolve the conflicts, and run the cheap checks again; no end-to-end rerun for what came in. Mark the ticket done in the tracker on the wave branch. Do this within the hour of the user's OK: the wave merge waits on the last ticket.
5. **In a wave of one ticket**, instead of item 4: this thread is the wave merge thread too. Mark the ticket done in the tracker on the ticket branch, then run the wave's one full run on the ticket branch in this container, fix its failures, run the closing run, verify the screens its fixes touched, delete this ticket's checklist and screenshot artifacts, mark the PR ready and merge it into `main` through `main`'s normal merge path (`wayfinder-wave-runner` **The full run**, **The wave's artifacts**).

## 7. Close the ticket

- Remove every worktree the thread made (`git worktree remove`, then delete its folder), delete the ticket branch and its fixer branches locally and on the remote, stop any app or engine it started, and confirm the sweep is clean. If the cloud can't delete remote branches, list them for the wave's final cleanup.
- Leave the ticket's checklist and screenshot artifacts in place: the wave merge thread deletes them once the whole wave is approved (`wayfinder-wave-runner` **The wave's artifacts**).
- Reply with the result in one short message (the merged PR, what verify and review found and fixed, the end-to-end specs the pass added or changed, which the wave's full run runs first, the links of the checklist and every other artifact page the ticket published), and tell the coordinator the ticket has merged, with those artifact links, so it can start the wave's merge thread once the last ticket is in and list them in its brief.
- In a wave of one ticket, the artifacts are already deleted (step 6, item 5): do the wave's cleanup (`wayfinder-wave-runner` **After every merge**), reply with the PR merged into `main` and the links of any artifact you couldn't delete, and tell the coordinator the wave has merged, so it starts no merge thread.
- Resolve the thread.
