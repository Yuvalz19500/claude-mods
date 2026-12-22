# Threads in a project, or sessions without one

The wayfinder-maps skills start work in parallel: one thread per ticket. Where that happens depends on the session you are in. This file is the one place that says how to tell, and what changes outside a Claude project. `wayfinder-map-threads`, `implement-frontier`, `wayfinder-wave-runner` and `implement-ticket` point here; anything this file doesn't mention follows those skills as written.

To read it from another skill: `find ~/.claude/plugins -path '*wayfinder-maps*/skills/wayfinder-wave-runner/regular-sessions.md'`.

## Which path: check first

Before claiming anything, look at the tools this session has. A tool counts when it is loaded or only listed as a deferred tool (load a deferred one with ToolSearch, e.g. `select:mcp__ccd_session__start_session`). Take the first that matches, and say which path in one line:

1. **Project path.** Any of `start_thread_session`, `start_rc_session` or `get_channel_session_id` is there. You are in a Claude project: its coordinator has `start_thread_session`, and a thread has only `get_channel_session_id`. Follow the skills exactly as written: threads, one cloud container per thread, `<map>/wave-N` with a draft PR.
2. **Regular-session path.** No project tool, but `mcp__ccd_session__start_session` is there (a regular Claude Code session, e.g. the desktop app's Code tab). Follow **Regular sessions** below.
3. **One session.** Neither is there (e.g. a terminal session with no session tools). Run the flow in this session with one implementer subagent per ticket in the background, each in its own worktree, as `implement-frontier` **Without sessions** describes.

Never stop because the project tools are missing: pick path 2 or 3.

## Regular sessions

The session that ran the skill (the **parent**) is the coordinator. Each ticket gets a nested session of its own, in its own worktree on this machine. The parent claims, starts, receives the reports, verifies, shows each ticket to the user, commits, merges and cleans up. Ticket sessions never commit.

### Start only from a turn the user drove

The app refuses `start_session` in a turn that another session's message or an automated event started. Start the sessions in the turn where the user ran the skill. If a later event-driven turn finds sessions to start (a map ticket unblocked, a session failed to start), list them and ask the user to say go.

### Claim, then cut

1. Claim every ticket of the wave in one commit, and push it, before any worktree is cut. The worktrees then start from a branch that already shows them claimed, and other sessions skip them.
2. For a wave: cut `<map>/wave-N` locally, push it and open its draft PR (as `implement-frontier` step 4), all before the first start. `source_branch` takes only a local branch. A wave of one ticket has no wave branch: cut its ticket branch `<map>/wave-N--NNN-<short-name>` from `main` instead, push it and open its draft PR into `main`. It takes the wave branch's place everywhere below (`source_branch`, the merge, the full run), and merges into `main`.

### Start one session per ticket

One `mcp__ccd_session__start_session` call per ticket, all in the same turn:

- `initiation: "user_asked"` (the user asked for the wave by running the skill), `context: "fresh"`.
- `use_worktree: true`, `source_branch` the wave branch (`<map>/wave-N`), or for a map ticket the map's branch (`map/<map>` where it exists, otherwise `main`, or the unmerged branch the map's changes sit on).
- `name`: short, e.g. `t-007-login-form` or `map-04-pricing`. `branch_name`: the same slug.
- `wake_when_done: true`, so each report reaches the parent.
- `prompt`: the brief from the skill, plus the lines under **The ticket brief** below. `background`: at least 80 characters on the wave and where this ticket fits.
- `model` only to pick a cheaper one; it can't be raised above the parent's.

The app adds its own prefix and suffix to the branch name. Read each session's real branch and worktree path from the tool result or `mcp__ccd_session_mgmt__list_sessions` `{"linked": true}`, and use those everywhere after; the naming rules of `wayfinder-wave-runner` **Branches and PRs** apply to the wave branch only.

A ticket that needs the user's own machine (a desktop app, an OS only that machine has, their sign-in) is just another local session: the sessions already run on their machine. No Remote Control session is needed.

### The ticket brief

Add these lines to the wave brief (`wayfinder-wave-runner` **Wave start**):

> Regular-session mode: follow `implement-ticket` with the overrides in `regular-sessions.md` beside the `wayfinder-wave-runner` skill (In a ticket session). Use the tdd and code-review skills. Never commit or push; the parent commits and merges. Run tests locally in this worktree. Publish this ticket's checklist as an Artifact page and end with a report: what changed, the checks you ran and their results, the checklist link and the link of every other artifact page you published (screenshots included). Never delete them; the parent does at the end of the wave. Ask the user in this session before any live call to an outside service.

For a map ticket, the brief from `wayfinder-map-threads` stays, except that it commits nothing: it writes the answer, the status, the Decisions line and any new tickets in its worktree and reports, and the parent commits and merges them as below.

### In a ticket session

What changes in `implement-ticket`:

- **Step 1.** No ticket branch to cut, no push, no ticket PR: the worktree's branch is the ticket branch.
- **Steps 2 and 3.** Never commit or push. Tests run locally in this worktree: the ticket's own tests against the wave branch (`implement-ticket` step 3). The worktrees share the machine's CPUs, so when several tickets run heavy end-to-end runs at once, queue them one at a time rather than skip them.
- **Code review moves before the checklist.** Run `code-review` over the ticket's diff against the wave branch, and the `test-audit` audit of the tests it added or changed, before publishing the checklist, since the parent merges right after the user's OK. Fix what they find with the cheap checks only; no end-to-end run until the wave's full run.
- **Step 5.** Publish the capture checklist as an Artifact page (the `capture-checklist` skill: recordings, verdicts and a comment box per card), as `wayfinder-wave-runner` **Manual-test checklist** says, then report and stop. The parent walks it with the user in its own chat (`capture-checklist` step 5), one item per message with the item's files. Captures run on this machine. Fix the user's notes in this session when they come, then report again.
- **Live vendor calls** (anything that reaches an outside service for real): ask the user in this session and wait for their yes, every time.
- **Steps 6 and 7** are the parent's (below). Don't merge, don't delete branches, don't resolve anything.

### Verify, then show the user

When a ticket's report arrives, before showing its checklist to the user:

- Rerun the repo's full checks yourself in that ticket's worktree (`git -C <worktree>`, or the commands from its folder): the type checks, lint, format and tests the repo's `CLAUDE.md` (or `AGENTS.md`) lists, scoped to what the ticket affects where the repo allows.
- Run a secret scan over the ticket's changes (the repo's own scanner, or `gitleaks`/`trufflehog` on the worktree diff when installed, otherwise a grep for keys, tokens and passwords in the diff).
- If anything fails, send it back to the ticket's session (`SendMessage` to its session id) and wait for the next report.
- Then give the user the checklist link with one line on what you verified.

### Approve, commit, merge

The user approves each ticket in their own words. Only then:

1. Commit in the ticket's worktree: `git -C <worktree> add -A`, then commit with the ticket's number and title.
2. In the parent's checkout, on the wave branch: `git merge --no-ff <ticket branch>`.
3. Conflicts: in docs and trackers keep both sides. When a code conflict is large, ask the ticket's session to resolve it in the parent's checkout, and wait for its report.
4. Run the checks after every merge, fix what breaks, mark the ticket done in the tracker on the wave branch, and push.
5. Clean up: with the user's OK, archive the ticket's session (`mcp__ccd_session_mgmt__archive_session`; it asks for approval and refuses a session still working). Archiving removes the worktree but can leave a stray folder behind: run `git worktree remove <path>` if git still lists it, delete the folder if it remains, `git worktree prune`, then `git branch -d <ticket branch>`.

Ticket branches stay local: there are no ticket PRs and nothing to delete on the remote.

### The wave's full run and merge

Once every ticket has merged, the parent itself does what the wave merge thread does in a project (`wayfinder-wave-runner` **The full run**): the one full run, locally in the parent's checkout on the wave branch, detached and watched (**Long runs**), its fixes proven on this machine, the closing run, deleting the wave's artifacts, the merge into `main` and the cleanup.

The artifacts are the parent's to delete (`wayfinder-wave-runner` **The wave's artifacts**): every checklist and screenshot page the ticket sessions named in their reports, collected as the reports arrived. After the closing run is green and before the wave merges into `main`, delete each with the Artifact tool's `delete` action; the user confirms each in this session. If a delete is refused or can't be confirmed, stop, go on with the merge, and end with the links that remain. "In the cloud" and "the container that ran it" read as "this machine" on this path.

What else changes from the project wording:

- **Tests run on the user's machine**, in each worktree and then in the parent's checkout, not in cloud containers.
- **Commit and push after every step** applies to the parent's wave branch only; ticket work lives in its worktree until the parent commits it.
- **Models and effort.** Ticket sessions inherit the parent's model unless you pass a cheaper one; set effort per session only where the skill asks for less.
- **Resolve the thread / tell the coordinator** become the ticket session's final report, which reaches the parent on its own.
