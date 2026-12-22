---
name: implement-frontier
description: "Start one wave of a spec: its frontier tickets, one thread (or nested session) per ticket, then stop."
disable-model-invocation: true
---

You have been given a spec. Its tickets form a **task graph** with blocking relationships, and the tickets ready now are its **frontier**: open, unclaimed, every blocker done, nothing waiting on a human.

Your job is to start one **wave**: every frontier ticket as it stands when you start, each in a thread of its own, all landing on one wave branch. Tickets that unblock during the wave belong to the next wave. The `wayfinder-wave-runner` skill holds the rules for the whole wave (branches, tests, checklists, the full run, models, cleanup); this skill is its first step.

Communicate through **context pointers** to the spec, tickets, research notes and commits, rather than restating them.

## Steps

0. Pick the path: check which tools this session has, as **Which path** in `regular-sessions.md` beside the `wayfinder-wave-runner` skill says (`find ~/.claude/plugins -path '*wayfinder-maps*/skills/wayfinder-wave-runner/regular-sessions.md'`), and say which in one line. In a Claude project, the steps below run as written. In a regular Claude Code session they run with that file's **Regular sessions** overrides: the claim is pushed in step 2, before step 4 cuts anything; step 5 starts one local session per ticket; and this session stays the coordinator to the end of the wave. With neither, see **Without sessions**.

1. Read the spec and its tickets, enough to understand the task graph. Fix the wave: list the frontier tickets by number and title. Done when the list is written down; it does not change for the rest of the wave. With an empty frontier, report what blocks it (blocked tickets, tickets waiting on the user) and stop.

2. Claim the wave: set each wave ticket's status to claimed where the tracker keeps it (the ticket file's `Status:` line, or an assignee on the issue). In a regular session, commit the claim in one commit and push it now.

3. (optional) Use an **exploration subagent** for exploration several tickets share: relevant codebase files or external documentation. It saves its markdown notes where every ticket thread can read them (the project's shared files, or a scratch folder committed on the wave branch), so each thread spends its run implementing.

4. If the map's branch `map/<map>` has changes `main` lacks, merge it into `main` first in its own PR (docs only). Then cut the wave branch `<map>/wave-N` from the latest `main` (`wayfinder-wave-runner` **Branches and PRs**) and open a draft PR for it into `main`, titled `<map> wave N: ...`, closing the wave's tickets and only those. Its first commits, before any thread starts, are what every ticket needs and only one session should write:
   - the claim from step 2;
   - an affected-tests command, if the repo has none (set it up yourself with the `lean-tests` skill, don't hand the user steps);
   - the repo's `CLAUDE.md` (or `AGENTS.md`) brought in line with `wayfinder-wave-runner`, where it still describes one thread or one shared container per wave.
   Push it.

   **A wave of one ticket** gets no wave branch (`wayfinder-wave-runner` **A wave of one ticket**): cut the ticket branch `<map>/wave-N--NNN-<short-name>` from the latest `main` instead, put the same first commits on it, push it and open its draft PR into `main`, titled `<map> wave N · NNN: <title>`, closing the ticket.

5. Start one thread per wave ticket, all at once, with the brief in `wayfinder-wave-runner` (**Wave start**): each runs the `implement-ticket` skill in its own cloud container (or a Remote Control thread on the user's machine for a ticket that needs it). Only the project's coordinator can start threads: if you are running in a thread, send the coordinator the list (number, title, cloud or machine) and the brief, and ask it to start them. In a regular session, start one `mcp__ccd_session__start_session` per ticket instead, in this turn, each in its own worktree cut from `<map>/wave-N`, as `regular-sessions.md` **Start one session per ticket** says. A wave of one ticket starts its one thread (or session) with the one-ticket brief, from the ticket branch.

6. Report and stop: the wave PR, one line per ticket linked to its thread and where it runs, the tickets waiting on the user, and what happens next: each thread publishes its own checklist, merges into the wave branch after the user's OK and resolves; once every ticket thread has merged and resolved, the coordinator starts the wave merge thread for the one full run, deleting the wave's checklist and screenshot artifacts, the merge into `main` and the cleanup. For a wave of one ticket, say instead that its thread runs the wave's full run itself after your OK and merges its PR straight into `main`, with no wave merge thread. In a regular session, say instead that each ticket session reports back here, and that this session verifies it, shows you its checklist, merges it after your OK, and runs the wave's full run and merge itself once every ticket is in.

## Without sessions

Where neither threads nor sessions can be started (no project tools and no `mcp__ccd_session__start_session`, e.g. a terminal session), run the same flow in this session instead: one implementer subagent per ticket in the background, each in its own worktree on `<map>/wave-N--NNN-<short-name>`, each following `implement-ticket` steps 2 to 4 (its own tests run in the subagent; when the machine is too small to run several at once, queue them one at a time rather than skip them). Then publish one checklist per ticket, and after the user's OK on each run its pre-merge pass and merge it into the wave branch, as `implement-ticket` steps 5 to 7 describe. Once every ticket has merged, run the wave's one full run, delete the wave's checklist and screenshot artifacts (**The wave's artifacts**), then the merge and the cleanup, as `wayfinder-wave-runner` describes.
