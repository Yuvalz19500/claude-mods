import type { Io } from '../hooks/parse'

/** A small project on a fake disk: one wayfinder map, one spec, and noise to skip. */
export const FILES: Record<string, string> = {
  'R/.scratch/design/map.md': '# Design: from plan to approved design\n\nLabel: wayfinder:map\n\n## Destination\n\nAn approved design.',
  'R/.scratch/design/issues/01-look.md': '# Look of the AI video tools on desktop and on a phone\n\nType: research\nStatus: resolved\n\n## Question\n\nWhat do tools look like?\n\n## Answer\n\nDark and dense.',
  'R/.scratch/design/issues/02-direction.md': '# Visual direction\n\nType: prototype\nStatus: open\nBlocked by: 01\n\n## Question\n\nWhich direction?',
  'R/.scratch/design/issues/03-shell.md': '# App shell\n\nType: grilling\nStatus: open\nBlocked by: 02\n\n## Question\n\nWhat shell? It follows [the direction](02-direction.md).',
  'R/.scratch/design/issues/04-name.md': '# Product name\n\nType: grilling\nStatus: claimed\nAssignee: Yuval\n\n## Question\n\nName?',
  'R/.scratch/design/issues/05-brief.brief.md': '# a design brief, not a ticket',
  'R/.scratch/build/spec.md': '# Build release 0.1\n\nThe spec.',
  'R/.scratch/build/issues/01-scaffold.md': '# 01 — Scaffold\n\n**Status:** done\n\n- [ ] check',
  'R/.scratch/build/issues/02-store.md': '# 02 — Store\n\n**Blocked by:**\n\n- 01 — Scaffold\n\n**Status:** ready-for-agent',
  'R/docs/readme.md': '# not a map',
  'R/node_modules/pkg/issues/01-x.md': '# must be skipped\nStatus: open',
}

/** Every directory implied by `files` (FILES unless given), with its entries. */
export function dirs(files: Record<string, string> = FILES): Record<string, { name: string; kind: string }[]> {
  const out: Record<string, Map<string, string>> = {}
  for (const path of Object.keys(files)) {
    const parts = path.split('/')
    for (let i = 1; i < parts.length; i++) {
      const dir = parts.slice(0, i).join('/')
      out[dir] ??= new Map()
      out[dir]!.set(parts[i]!, i === parts.length - 1 ? 'file' : 'dir')
    }
  }
  return Object.fromEntries(Object.entries(out).map(([d, m]) => [d, [...m].map(([name, kind]) => ({ name, kind }))]))
}

/**
 * The Splitit layout: a map with decision tickets in `issues/`, its spec in `docs/specs/<effort>.md`
 * and the spec's implementation tickets in `implementation/`; plus an effort with only its spec doc.
 */
export const SPEC_FILES: Record<string, string> = {
  'R/.wayfinder/sync/map.md': '# Definitions and their sync\n\n## Destination',
  'R/.wayfinder/sync/issues/01-pick.md': '# 01 — Pick\n\nType: grilling\nStatus: resolved\nBlocked by: none',
  'R/.wayfinder/sync/implementation/01-skeleton.md': '# 01: Walking skeleton\n\n**What to build:** It.\n\n**Blocked by:** None (can start immediately).\n\n**Status:** done',
  'R/.wayfinder/sync/implementation/02-schemas.md': '# 02: Schemas\n\n**Blocked by:** 01, 03. The `exclude` list was added 2026-12-02.\n\n**Status:** claimed',
  'R/.wayfinder/sync/implementation/03-gate.md': '# 03: Gate\n\n**Blocked by:** 01\n\n**Status:** ready-for-agent',
  'R/.wayfinder/sync/implementation/04-dropped.md': '# 04: Dropped\n\n**Status:** out-of-scope',
  'R/.wayfinder/scaffold/map.md': '# SDLC scaffold',
  'R/.wayfinder/scaffold/issues/01-a.md': '# 01 — A\n\nStatus: resolved',
  'R/docs/specs/sync.md': '# Spec: Definitions and their sync\n\nStatus: ready-for-agent, approved 2026-11-26',
  'R/docs/specs/scaffold.md': '# Spec: the SDLC scaffold\n\nStatus: draft',
  'R/docs/specs/unrelated.md': '# Spec with no effort folder',
  'R/app/implementation/01-notes.md': '# not a ticket, no status',
}

export function fakeIo(run: Io['run'] = async () => ({ exitCode: 1, stdout: '', stderr: 'gh: not a repo' }), files: Record<string, string> = FILES): Io {
  const d = dirs(files)
  return {
    list: async path => d[path] ?? [],
    read: async path => {
      if (!(path in files)) throw new Error(`ENOENT ${path}`)
      return files[path]!
    },
    run,
  }
}

/** What `gh api graphql` answers for a repo with one map, three sub-issues and native blocking. */
export const GH_MAPS = {
  data: {
    repository: {
      issues: {
        nodes: [
          {
            number: 1,
            title: 'Pick a database',
            state: 'OPEN',
            url: 'https://github.com/o/r/issues/1',
            body: '## Destination',
            subIssues: {
              nodes: [
                { number: 2, title: 'Expected load', state: 'CLOSED', stateReason: 'COMPLETED', url: 'https://github.com/o/r/issues/2', body: '', assignees: { nodes: [] }, labels: { nodes: [{ name: 'wayfinder:research' }] }, blockedBy: { nodes: [] } },
                { number: 3, title: 'Hosted or not', state: 'OPEN', url: 'https://github.com/o/r/issues/3', body: '', assignees: { nodes: [{ login: 'yuval' }] }, labels: { nodes: [{ name: 'wayfinder:grilling' }] }, blockedBy: { nodes: [] } },
                { number: 4, title: 'Pick the engine', state: 'OPEN', url: 'https://github.com/o/r/issues/4', body: '', assignees: { nodes: [] }, labels: { nodes: [{ name: 'wayfinder:grilling' }] }, blockedBy: { nodes: [{ number: 2 }, { number: 3 }] } },
                { number: 5, title: 'Dropped idea', state: 'CLOSED', stateReason: 'NOT_PLANNED', url: 'https://github.com/o/r/issues/5', body: '', assignees: { nodes: [] }, labels: { nodes: [] }, blockedBy: { nodes: [] } },
              ],
            },
          },
          {
            number: 9,
            title: 'Old map without sub-issues',
            state: 'CLOSED',
            url: 'https://github.com/o/r/issues/9',
            body: '## Tickets\n\n- [x] #10\n- [ ] #11',
            subIssues: { nodes: [] },
          },
        ],
      },
    },
  },
}

export const GH_BY_NUMBER = {
  data: {
    repository: {
      i10: { number: 10, title: 'First', state: 'CLOSED', url: 'https://github.com/o/r/issues/10', body: '', assignees: { nodes: [] }, labels: { nodes: [] }, blockedBy: { nodes: [] } },
      i11: { number: 11, title: 'Second', state: 'OPEN', url: 'https://github.com/o/r/issues/11', body: 'Blocked by: #10\n\n## Question', assignees: { nodes: [] }, labels: { nodes: [] }, blockedBy: { nodes: [] } },
    },
  },
}

const SPEC = {
  number: 30,
  title: 'Spec: Ship it',
  state: 'OPEN',
  url: 'https://github.com/o/r/issues/30',
  body: 'Parent map: #1.\n\n## Problem',
  labels: { nodes: [{ name: 'ready-for-agent' }] },
  subIssues: {
    nodes: [
      { number: 20, title: 'Step 1', state: 'OPEN', url: 'https://github.com/o/r/issues/20', body: '', assignees: { nodes: [] }, labels: { nodes: [] }, blockedBy: { nodes: [] }, subIssues: { totalCount: 2 } },
      { number: 23, title: 'Loose ticket', state: 'OPEN', url: 'https://github.com/o/r/issues/23', body: '', assignees: { nodes: [] }, labels: { nodes: [{ name: 'ready-for-human' }] }, blockedBy: { nodes: [] }, subIssues: { totalCount: 0 } },
    ],
  },
}

/** What the spec search answers: the spec under both searches, and an issue that only mentions specs. */
export const GH_SPECS = {
  data: {
    byTitle: { nodes: [SPEC, { number: 40, title: 'Respec the logo', state: 'OPEN', url: 'https://github.com/o/r/issues/40', body: '', labels: { nodes: [] }, subIssues: { nodes: [] } }] },
    byLabel: { nodes: [SPEC] },
  },
}

/** The spec's build-step group, opened up. */
export const GH_GROUPS = {
  data: {
    repository: {
      g20: {
        subIssues: {
          nodes: [
            { number: 21, title: 'Scaffold', state: 'CLOSED', stateReason: 'COMPLETED', url: 'https://github.com/o/r/issues/21', body: '', assignees: { nodes: [] }, labels: { nodes: [] }, blockedBy: { nodes: [] }, subIssues: { totalCount: 0 } },
            { number: 22, title: 'Store', state: 'OPEN', url: 'https://github.com/o/r/issues/22', body: '## Parent\n\n#20\n\n## Blocked by\n\n- #21 Scaffold\n- #23 Loose ticket\n\n---\n_footer #99_', assignees: { nodes: [] }, labels: { nodes: [] }, blockedBy: { nodes: [] }, subIssues: { totalCount: 0 } },
          ],
        },
      },
    },
  },
}

/** A fake `gh`: repo view, the maps and spec queries, the by-number and group queries and issue view. */
export const fakeGh: Io['run'] = async argv => {
  const args = argv.join(' ')
  if (args.startsWith('gh repo view')) return { exitCode: 0, stdout: 'o/r\n', stderr: '' }
  if (args.includes('wayfinder:map')) return { exitCode: 0, stdout: JSON.stringify(GH_MAPS), stderr: '' }
  if (args.includes('wayfinder:spec')) return { exitCode: 0, stdout: JSON.stringify(GH_SPECS), stderr: '' }
  if (args.includes('g20: issue')) return { exitCode: 0, stdout: JSON.stringify(GH_GROUPS), stderr: '' }
  if (args.includes('i10: issue')) return { exitCode: 0, stdout: JSON.stringify(GH_BY_NUMBER), stderr: '' }
  if (args.startsWith('gh issue view')) return { exitCode: 0, stdout: JSON.stringify({ body: 'Issue body', comments: [{ author: 'yuval', body: 'Answer: 50/s' }] }), stderr: '' }
  return { exitCode: 1, stdout: '', stderr: `unexpected: ${args}` }
}
