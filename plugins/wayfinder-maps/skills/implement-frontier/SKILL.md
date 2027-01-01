---
name: implement-frontier
description: "Start one wave of a spec: its frontier tickets, one thread (or nested session) per ticket, each merging straight into main, then stop."
disable-model-invocation: true
---

You have been given a spec. Its tickets form a **task graph** with blocking relationships, and the tickets ready now are its **frontier**: open, unclaimed, every blocker done, nothing waiting on a human.

Your job is to start one **wave**: every frontier ticket as it stands when you start, each in a thread of its own, on its own branch cut from `main`. There is no wave branch: each ticket runs its own pre-merge pass and full run and merges straight into `main` once the user OKs it, and the tickets still open pull `main` in as each one lands. Tickets that unblock during the wave belong to the next wave. The `wayfinder-wave-runner` skill holds the rules for the whole wave (branches, tests, checklists, each ticket's full run, pulling `main`, models, cleanup); this skill is its first step.

Communicate through **context pointers** to the spec, tickets, research notes and commits, rather than restating them.

## Steps

0. Pick the path: check which tools this session has, as **Which path** in `regular-sessions.md` beside the `wayfinder-wave-runner` skill says (`find ~/.claude/plugins -path '*wayfinder-maps*/skills/wayfinder-wave-runner/regular-sessions.md'`), and say which in one line. In a Claude project, the steps below run as written. In a regular Claude Code session they run with that file's **Regular sessions** overrides: the claim and the setup are committed to `main` and pushed in steps 2 and 4, before anything is started; step 5 starts one local session per ticket; and this session stays the coordinator to the end of the wave. With neither, see **Without sessions**.

1. Read the spec and its tickets, enough to understand the task graph. Fix the wave: list the frontier tickets by number and title. Done when the list is written down; it does not change for the rest of the wave. With an empty frontier, report what blocks it (blocked tickets, tickets waiting on the user) and stop.

2. Claim the wave: set each wave ticket's status to claimed where the tracker keeps it (the ticket file's `Status:` line, or an assignee on the issue).

3. (optional) Use an **exploration subagent** for exploration several tickets share: relevant codebase files or external documentation. It saves its markdown notes where every ticket thread can read them (the project's shared files, or a scratch folder in the setup PR), so each thread spends its run implementing.

4. If the map's branch `map/<map>` has changes `main` lacks, merge its one planning PR into `main` first (docs only), once its map tickets are resolved and the spec and implementation tickets are on it; if they aren't, report what planning has left and stop. Then land the wave's setup in `main` (`wayfinder-wave-runner` **Wave start**): cut `<map>/wave-N-setup` from the latest `main`, commit what every ticket needs and only one session should write, open its PR into `main` titled `<map> wave N setup`, and merge it through `main`'s normal merge path before any thread starts:
   - the claim from step 2, where the tracker keeps it in the repo;
   - an affected-tests command, if the repo has none (set it up yourself with the `lean-tests` skill, don't hand the user steps);
   - the repo's `CLAUDE.md` (or `AGENTS.md`) brought in line with `wayfinder-wave-runner`, where it still describes a wave branch, one thread or one shared container per wave.
   When there is nothing to commit (claims kept as issue assignees, the repo already set up), skip the setup PR.

   **A wave of one ticket** needs no setup PR: cut its ticket branch `<map>/wave-N--NNN-<short-name>` from the latest `main`, put the same commits on it, push it and open its draft PR into `main`, titled `<map> wave N · NNN: <title>`, closing the ticket.

5. Start one thread per wave ticket, all at once, with the brief in `wayfinder-wave-runner` (**Wave start**): each runs the `implement-ticket` skill in its own cloud container (or a Remote Control thread on the user's machine for a ticket that needs it), cuts its ticket branch from `main` and opens its PR into `main`. Only the project's coordinator can start threads: if you are running in a thread, send the coordinator the list (number, title, cloud or machine) and the brief, and ask it to start them. In a regular session, start one `mcp__ccd_session__start_session` per ticket instead, in this turn, each in its own worktree cut from `main`, as `regular-sessions.md` **Start one session per ticket** says.

6. Report and stop: the setup PR (if any), one line per ticket linked to its thread and where it runs, the tickets waiting on the user, and what happens next: each thread publishes its own checklist, and after your OK runs its own pre-merge pass and full run, deletes its checklist and screenshot pages, merges its PR straight into `main` and resolves; each time a ticket lands, the coordinator has the open tickets pull `main` in; once the last ticket is in, the coordinator does the wave's closing cleanup. In a regular session, say instead that each ticket session reports back here, and that this session verifies it, shows you its checklist, and after your OK runs its pre-merge pass and full run, merges it into `main` and brings `main` into the tickets still open.

## Without sessions

Where neither threads nor sessions can be started (no project tools and no `mcp__ccd_session__start_session`, e.g. a terminal session), run the same flow in this session instead: one implementer subagent per ticket in the background, each in its own worktree on `<map>/wave-N--NNN-<short-name>` cut from `main`, each following `implement-ticket` steps 2 to 4 (its own tests run in the subagent; when the machine is too small to run several at once, queue them one at a time rather than skip them). Then publish one checklist per ticket, and after the user's OK on each run its pre-merge pass and full run, delete its checklist and screenshot artifacts and merge it into `main`, as `implement-ticket` steps 5 to 7 describe. After each merge, merge `main` into every ticket worktree still open (`wayfinder-wave-runner` **Pulling main**). Once the last ticket is in, do the wave's closing cleanup.
