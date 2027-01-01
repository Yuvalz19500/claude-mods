# Threads in a project, or sessions without one

The wayfinder-maps skills start work in parallel: one thread per ticket. Where that happens depends on the session you are in. This file is the one place that says how to tell, and what changes outside a Claude project. `wayfinder-map-threads`, `implement-frontier`, `wayfinder-wave-runner` and `implement-ticket` point here; anything this file doesn't mention follows those skills as written.

To read it from another skill: `find ~/.claude/plugins -path '*wayfinder-maps*/skills/wayfinder-wave-runner/regular-sessions.md'`.

## Which path: check first

Before claiming anything, look at the tools this session has. A tool counts when it is loaded or only listed as a deferred tool (load a deferred one with ToolSearch, e.g. `select:mcp__ccd_session__start_session`). Take the first that matches, and say which path in one line:

1. **Project path.** Any of `start_thread_session`, `start_rc_session` or `get_channel_session_id` is there. You are in a Claude project: its coordinator has `start_thread_session`, and a thread has only `get_channel_session_id`. Follow the skills exactly as written: threads, one cloud container per thread, each ticket on its own branch from `main` with its PR into `main`.
2. **Regular-session path.** No project tool, but `mcp__ccd_session__start_session` is there (a regular Claude Code session, e.g. the desktop app's Code tab). Follow **Regular sessions** below.
3. **One session.** Neither is there (e.g. a terminal session with no session tools). Run the flow in this session with one implementer subagent per ticket in the background, each in its own worktree, as `implement-frontier` **Without sessions** describes.

Never stop because the project tools are missing: pick path 2 or 3.

## Regular sessions

The session that ran the skill (the **parent**) is the coordinator. Each ticket gets a nested session of its own, in its own worktree on this machine. The parent claims, starts, receives the reports, verifies, shows each ticket to the user, runs each approved ticket's pre-merge full run, commits it, merges it into `main`, brings `main` into the tickets still open, and cleans up. Ticket sessions never commit.

### Start only from a turn the user drove

The app refuses `start_session` in a turn that another session's message or an automated event started. Start the sessions in the turn where the user ran the skill. If a later event-driven turn finds sessions to start (a map ticket unblocked, a session failed to start), list them and ask the user to say go.

### Claim, then start

1. Claim every ticket of the wave and commit the wave's setup (the claim, an affected-tests command if the repo has none, the `CLAUDE.md` update; `wayfinder-wave-runner` **Wave start**) on `main` in the parent's checkout, through `main`'s normal merge path, and push it, before any worktree is cut. The worktrees then start from a `main` that already shows them claimed, and other sessions skip them.
2. There is no wave branch. Every ticket's worktree is cut from the local `main` (`source_branch` takes only a local branch: `git pull` it first).

### Start one session per ticket

One `mcp__ccd_session__start_session` call per ticket, all in the same turn:

- `initiation: "user_asked"` (the user asked for the wave by running the skill), `context: "fresh"`.
- `use_worktree: true`, `source_branch` `main`, or for a map ticket the map's branch `map/<map>` (cut it from `main` and push it first where it doesn't exist yet; `wayfinder-map-threads` **One branch for the whole map**).
- `name`: short, e.g. `t-007-login-form` or `map-04-pricing`. `branch_name`: the same slug.
- `wake_when_done: true`, so each report reaches the parent.
- `prompt`: the brief from the skill, plus the lines under **The ticket brief** below. `background`: at least 80 characters on the wave and where this ticket fits.
- `model` only to pick a cheaper one; it can't be raised above the parent's.

The app adds its own prefix and suffix to the branch name. Read each session's real branch and worktree path from the tool result or `mcp__ccd_session_mgmt__list_sessions` `{"linked": true}`, and use those everywhere after; the naming rules of `wayfinder-wave-runner` **Branches and PRs** apply to the branches the parent pushes.

A ticket that needs the user's own machine (a desktop app, an OS only that machine has, their sign-in) is just another local session: the sessions already run on their machine. No Remote Control session is needed.

### The ticket brief

Add these lines to the wave brief (`wayfinder-wave-runner` **Wave start**):

> Regular-session mode: follow `implement-ticket` with the overrides in `regular-sessions.md` beside the `wayfinder-wave-runner` skill (In a ticket session). Use the tdd and code-review skills. Never commit or push; the parent commits and merges into main. Run tests locally in this worktree. When the parent says main moved, merge the local main into this worktree (stash, merge, pop, resolve) and run the cheap checks. Publish this ticket's checklist as an Artifact page and end with a report: what changed, the checks you ran and their results, the checklist link and the link of every other artifact page you published (screenshots included). Never delete them; the parent does before it merges this ticket. Ask the user in this session before any live call to an outside service.

For a map ticket, the brief from `wayfinder-map-threads` stays, except that it commits nothing: it writes the answer, the status, the Decisions line and any new tickets in its worktree and reports. The parent commits each answer after the user's OK and merges it into the local `map/<map>` (never into `main`), pushes `map/<map>`, merges it into the worktrees of the map tickets still open, then removes that ticket's worktree and its local branch. The worktree branches stay local and are never pushed: `map/<map>` is the map's only branch, and it merges into `main` once planning, `to-spec` and `to-tickets` are done. The steps below are for spec tickets.

### In a ticket session

What changes in `implement-ticket`:

- **Step 1.** No ticket branch to cut, no push, no ticket PR: the worktree's branch is the ticket branch.
- **Steps 2 and 3.** Never commit or push. Tests run locally in this worktree: the ticket's own tests against `main` (`implement-ticket` step 3). The worktrees share the machine's CPUs, so when several tickets run heavy end-to-end runs at once, queue them one at a time rather than skip them.
- **Code review moves before the checklist.** Run `code-review` over the ticket's diff against `main`, and the `test-audit` audit of the tests it added or changed, before publishing the checklist, since the parent takes the ticket to `main` right after the user's OK. Fix what they find with the cheap checks only; no end-to-end run until the ticket's full run.
- **Step 5.** Publish the capture checklist as an Artifact page (the `capture-checklist` skill: recordings, verdicts and a comment box per card), as `wayfinder-wave-runner` **Manual-test checklist** says, then report and stop. The parent walks it with the user in its own chat (`capture-checklist` step 5), one item per message with the item's files. Captures run on this machine. Fix the user's notes in this session when they come, then report again.
- **Pulling main.** When the parent says another ticket has landed, merge the local `main` into this worktree's uncommitted work (`git stash`, `git merge main`, `git stash pop`), resolve the conflicts, run the cheap checks, and report.
- **Live vendor calls** (anything that reaches an outside service for real): ask the user in this session and wait for their yes, every time.
- **Steps 6 and 7** are the parent's (below). Don't merge, don't delete branches, don't resolve anything.

### Verify, then show the user

When a ticket's report arrives, before showing its checklist to the user:

- Rerun the repo's full checks yourself in that ticket's worktree (`git -C <worktree>`, or the commands from its folder): the type checks, lint, format and tests the repo's `CLAUDE.md` (or `AGENTS.md`) lists, scoped to what the ticket affects where the repo allows.
- Run a secret scan over the ticket's changes (the repo's own scanner, or `gitleaks`/`trufflehog` on the worktree diff when installed, otherwise a grep for keys, tokens and passwords in the diff).
- If anything fails, send it back to the ticket's session (`SendMessage` to its session id) and wait for the next report.
- Then give the user the checklist link with one line on what you verified.

### Approve, full run, merge into main

The user approves each ticket in their own words. Only then, for that ticket, without waiting for the others:

1. Commit in the ticket's worktree: `git -C <worktree> add -A`, then commit with the ticket's number and title. Merge the local `main` into its branch.
2. The ticket's full run, locally in its worktree, detached and watched (`wayfinder-wave-runner` **The full run**, **Long runs**), its fixes proven on this machine, then the closing run. Run one ticket's full run at a time on this machine: queue the next approved ticket behind it rather than share the CPUs.
3. Delete the ticket's checklist and screenshot pages, named in its session's reports (`wayfinder-wave-runner` **The ticket's artifacts**); the user confirms each in this session. If a delete is refused or can't be confirmed, stop, go on with the merge, and list the links that remain.
4. Mark the ticket done in the tracker on its branch, then merge it into `main` through `main`'s normal merge path: where `main` takes changes by PR, push the ticket branch and open and merge its PR into `main`; otherwise, in the parent's checkout on `main`, `git merge --no-ff <ticket branch>`, run the cheap checks, fix what breaks, and push.
5. Conflicts: in docs and trackers keep both sides. When a code conflict is large, ask the ticket's session to resolve it in the parent's checkout, and wait for its report.
6. Tell every ticket session still open that `main` moved (`SendMessage`), so it pulls `main` in (**In a ticket session**).
7. Clean up: with the user's OK, archive the ticket's session (`mcp__ccd_session_mgmt__archive_session`; it asks for approval and refuses a session still working). Archiving removes the worktree but can leave a stray folder behind: run `git worktree remove <path>` if git still lists it, delete the folder if it remains, `git worktree prune`, then `git branch -d <ticket branch>`, and delete it on the remote if it was pushed.

### When the wave is done

Once the last ticket has merged, the parent does the wave's closing cleanup (`wayfinder-wave-runner` **After every merge**) and ends with the links of any artifact page that couldn't be deleted.

What else changes from the project wording:

- **Tests run on the user's machine**, in each worktree, not in cloud containers. "In the cloud" and "the container that ran it" read as "this machine" on this path.
- **Commit and push after every step** applies to the parent's commits only; ticket work lives in its worktree until the parent commits it.
- **Models and effort.** Ticket sessions inherit the parent's model unless you pass a cheaper one; set effort per session only where the skill asks for less.
- **Resolve the thread / tell the coordinator** become the ticket session's final report, which reaches the parent on its own.
