---
name: "design-pass"
description: "Use once a ticket's screens work and before its checklist (implement-ticket step 4), or whenever the user asks to polish a screen: an Opus design agent iterates on its own screenshots against the project's taste, a fresh-eyes critic that never saw the code ranks what still feels basic, and the user's verdicts are saved as the project's taste for the next pass."
---

# Design pass

Working screens are not the bar. The bar is a screen the user would be proud to ship, that a first-time user understands without help. This pass gets there by taste and iteration, not by rules: models are strong designers when they know the goal and can see their work, and a fixed checklist of generic rules makes them worse. So this skill adds **no design rules of its own**. The project's own design guidelines win wherever they speak; everything else is the design agent's judgment.

Run it for every screen, dialog, form or card the ticket adds or visibly changes, after the feature works and its own tests pass, before verify and the checklist.

## 1. Gather the taste

Collect, once per pass, what the design agent and the critic will get:
- **The project's design guidelines**: the design system, tokens and component library, conventions in `CLAUDE.md` / `AGENTS.md`, the repo's verify checks, and the UI conventions in the project's memory. Paths and short quotes, not a summary of your own.
- **The taste bar**: two to four screens the user already approved, as screenshots. Take them from the taste log (below) first, preferring ones close in kind to this ticket's screens; if the log is empty, pick the screens of the app the user has praised or that the project treats as its reference, and say which you picked.
- **The taste log**: every past verdict on a design, with what the user said.
- **The intent for each screen**: one or two sentences in the user's terms. What the person is trying to do there, and what they must understand at a glance.

## 2. The design agent

Start one subagent on Opus (effort left at its default), briefed with everything from step 1 and this goal, in these words or close to them:

> Make these screens something the user would be proud to ship: polished, clear to someone seeing them for the first time, and in keeping with the project's own guidelines and the approved screens. The feature already works; keep its behaviour and its tests green. Look at your own screenshots, judge them as a demanding designer would, change what falls short, and repeat until you would show them without excuses.

It works in the thread's checkout on the ticket branch (commits where the thread commits), and:
- Runs the app the way the repo's verify or capture tooling does, and screenshots each screen at the window sizes and themes the project supports, in its real states (empty, typical, full, error, loading) with realistic data.
- Iterates on those screenshots on its own: change, re-shoot, look again. As many rounds as it needs; it stops when satisfied, not after a fixed count.
- Uses the project's shared components and tokens, extending them rather than copying, and leaves the code to the repo's standards.
- Runs only the cheap checks after its changes (type checks, lint, unit tests of what it touched), and updates the end-to-end specs its changes would break, without running them.
- Returns the final screenshots (paths), the intent of each screen, and a few lines on what it changed and why.

## 3. The fresh-eyes critic

Start a second Opus subagent that has **never seen the code** or the design agent's reasoning. Give it only the final screenshots, each screen's intent, the taste bar screenshots, and the project's design guidelines. Ask it:

> You are seeing this product for the first time. Rank the three things that most make these screens feel basic, unpolished or unclear, worst first. For each: what you see, why it costs the user, and what would fix it. Only what matters; no nitpicks, no rules for their own sake.

Hand its three findings to the design agent (continue the same agent, so it keeps its context) to fix once, re-shoot and return. No second critique round unless the user asks.

## 4. Hand over

- Use the final screenshots in the ticket's checklist (`capture-checklist`), so the user judges the polished screens.
- Note in the thread, in a line or two per screen, what the pass changed. Choices the user may disagree with go on the checklist as choices to confirm.

## 5. Keep the taste log

The taste log is how the next pass knows this user. Keep it in the project's memory when the session has one (one document for design taste); otherwise in `docs/design-taste.md` in the repo, committed with the ticket.

- Whenever the user approves, rejects or comments on a design (a checklist card's verdict, a note in the thread, praise or a complaint in passing), add an entry in the same turn: date, screen, verdict, the user's reason in their own words, and a link to the screenshot (the checklist page or an artifact).
- Record why, not just what: "liked the live preview that follows the values" teaches more than "approved".
- Mark one or two entries as the current taste bar when the user singles a screen out as the standard.
- Keep it short: merge entries that say the same thing, and when it grows long, fold old entries into a few lines of what the user consistently likes and dislikes, keeping their words.

A design note on the checklist goes to a design agent (Opus, briefed as in step 2, or the same agent if it is still around) with the taste log entry the note produced, not to a generic fixer, and the fixed screen is re-captured on its card as usual.
