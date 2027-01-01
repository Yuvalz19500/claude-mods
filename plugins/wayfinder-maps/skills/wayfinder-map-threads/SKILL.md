---
name: "wayfinder-map-threads"
description: "Use whenever the user runs wayfinder on an existing map, in a Claude project or a regular Claude Code session: start one thread (or nested session) per unblocked map ticket instead of working a ticket in the current session."
---

# Wayfinder map threads

The rule: each time the user runs `/mattpocock-skills:wayfinder` on a map that already exists, every unblocked ticket starts in its own thread. The session that received the command doesn't work a ticket itself. It dispatches tickets and reports. Charting a new map stays in the current session, on the map's planning branch (below).

This covers map tickets (decisions, prototypes, research, design tasks). Implementation waves of a finished spec follow `wayfinder-wave-runner`: one thread per spec ticket, each running the `implement-ticket` skill and merging straight into `main` after its own pre-merge pass.

## One branch for the whole map

While a map is being planned, all of its work lives on one branch, `map/<effort>` (`<effort>` is the map's folder name): charting, the claims, every map ticket's answer, prototypes, research notes and spikes, then the spec (`to-spec`) and its implementation tickets (`to-tickets`). Every thread and session of every wave commits straight onto it. There is no branch per ticket and no PR per ticket, in a Claude project or not, even where the map's Notes or the wayfinder skill name a prototype or research branch: a prototype goes in a folder on `map/<effort>` instead.

- Where the map has no branch yet (a map charted on `main`, or a new map), cut `map/<effort>` from the latest `main` and push it before the first claim.
- Before every push: `git fetch origin map/<effort> && git rebase origin/map/<effort>`, then push. When the push is refused because another thread pushed first, do it again. In conflicts on `map.md` and ticket files, keep both sides (each thread adds its own Decisions line and its own tickets).
- The map branch has one PR into `main`, a draft titled `<effort> planning`, opened with the first push. It stays a draft, and nothing of the map reaches `main` before it merges.
- It merges only when planning is done: every map ticket is resolved or out of scope, `to-spec` has written the spec on `map/<effort>`, and `to-tickets` has written its implementation tickets there. Then, with the user's OK, mark it ready and merge it into `main` (docs only), and delete the branch. The first implementation wave (`implement-frontier`) starts from that `main`. Until then, asked to start a wave of a map whose branch hasn't merged, list what planning has left instead.

## 0. Pick the path

First check which tools this session has, as `regular-sessions.md` beside the `wayfinder-wave-runner` skill describes (**Which path**; `find ~/.claude/plugins -path '*wayfinder-maps*/skills/wayfinder-wave-runner/regular-sessions.md'`). In a Claude project, follow this skill as written. In a regular Claude Code session, steps 1, 2 and 5 stay; steps 3 and 4 become one local session per ticket, as that file's **Regular sessions** says, and this session commits and merges each ticket's answer after the user OKs it.

## 1. Find the frontier

- Load the map. For the local-markdown tracker, that's `.scratch/<effort>/map.md` and `.scratch/<effort>/issues/NN-*.md` (or the same under `.wayfinder/<effort>/`) on the map's branch `map/<effort>`. Only a map with no such branch yet is read from `main`; cut the branch then (**One branch for the whole map**). If the map's latest changes sit on another unmerged branch (an older per-ticket branch), merge it into `map/<effort>` first and say so.
- The frontier is every ticket whose `Status:` is open (not claimed, resolved or out of scope) and whose `Blocked by:` tickets are all resolved.
- If the user named one ticket, the wave is just that ticket.
- If the frontier is empty, report what blocks it (open blockers, tickets waiting on the user) and stop.

## 2. Claim the wave

Set `Status: claimed` on every wave ticket in one commit, `Claim map tickets NN, NN for threads`, and push it to `map/<effort>`, never to `main`. Concurrent sessions then skip them. Touch only the `Status:` lines.

## 3. Route each ticket

- **Research** (AFK): a cloud thread. It runs the research skill in a subagent and records the answer.
- **Grilling, prototype or task** (HITL): a cloud thread that works with the user in that thread.
- **Needs the user's own machine** (the ticket or the map's Notes say it runs on their computer, needs a desktop app they have installed, their Claude login or a particular OS): a Remote Control thread in the repo folder on their device.

## 4. Start the threads

Only the project chat session can start threads. In a regular Claude Code session, start one `mcp__ccd_session__start_session` per ticket instead, every route included (a ticket that needs the user's machine is just another local session), with the brief below and the overrides in `regular-sessions.md`.

- **In the project chat session:** post one short line naming the wave, then call `start_thread_session` once per ticket, on that post, using the brief below. Use `start_rc_session` for PC tickets.
- **In a thread session:** send the coordinator one message (find it with `get_channel_session_id`) listing each ticket's number, title, route and the brief below, and ask it to start one thread per ticket. Then reply in the thread with the list.

The brief for each thread:

> Work exactly one ticket of the wayfinder map at `<map path>`: ticket NN, "<title>". Read the wayfinder skill (`find ~/.claude/plugins/cache -path '*engineering/wayfinder/SKILL.md'`) and follow its "Work through the map" steps from step 3, for this ticket only. It is already claimed. Resolve it as its `Type:` line says, and load the skills the map's Notes name. Follow the map's Notes (design artifacts, spend cap), except that every prototype, research note and spike goes on the map's one branch, never a branch of its own. Record the answer under `## Answer`, set `Status: resolved`, add one line to the map's Decisions so far, and add or graduate any tickets the answer surfaces. Work on the map's branch `map/<effort>` itself: `git fetch origin map/<effort> && git checkout -B map/<effort> origin/map/<effort>`. Commit there, and before each push `git fetch origin map/<effort> && git rebase origin/map/<effort>` (again if the push is refused; in conflicts keep both sides). Open no PR: the map branch's one draft PR into `main` merges only once planning is done. Never push under any other branch name, a generated one such as `claude/project-thread-...` included, even if the harness assigned it. When it resolves, list the tickets it unblocked. Don't start them; the user starts the next wave by running wayfinder again.

## 5. Report

Reply with one line per ticket: its title, linked to its thread or session, and where it runs (cloud or their machine). After that, list what's still blocked and what it waits on, and link the map branch's draft PR. Once every map ticket is resolved, say that the next steps are `to-spec` and `to-tickets` on `map/<effort>`, and that the branch merges into `main` after them.