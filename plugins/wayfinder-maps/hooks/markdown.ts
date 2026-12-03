import type { WfMap } from '../types'
import { finishTickets, mapStatus, parseHeadDoc, parseTicketFile } from './parse'
import type { Io } from './parse'
import type { ParsedTicketFile } from './parse'

/** Folders never worth descending into. */
const NEVER = new Set(['node_modules', '.git', '.pnpm-store', '.venv', 'venv', '__pycache__', 'worktrees'])
/** Code and build folders, skipped outside planning folders (an effort may well be named build). */
const CODE = new Set(['dist', 'build', 'out', 'coverage', 'target', 'vendor', '.next', '.turbo', '.cache', 'src', 'assets', 'designs', 'research', 'spikes'])
/** Where efforts live: inside these, every folder name is fair game. */
const PLANNING = /(^|\/)(\.scratch|\.wayfinder|\.planning|docs|planning|wayfinder)(\/|$)/
const TICKET_DIRS = ['issues', 'tickets']
/** A spec's implementation tickets, kept beside the map's decision tickets: `<effort>/implementation/NN-*.md`. */
const SPEC_TICKET_DIR = 'implementation'
/** Where a graduated effort's spec may live instead of `<effort>/spec.md`: `docs/specs/<effort>.md`. */
const SPECS_DIR = ['docs', 'specs']
const MAX_DEPTH = 4

const join = (a: string, b: string) => (a.endsWith('/') || a.endsWith('\\') ? a + b : `${a}/${b}`)

async function list(io: Io, path: string) {
  try {
    return await io.list(path)
  } catch {
    return []
  }
}

async function readText(io: Io, path: string): Promise<string> {
  try {
    return await io.read(path)
  } catch {
    return ''
  }
}

type EffortDir = { dir: string; rel: string; names: Set<string> }

const hasDir = (entries: readonly { name: string; kind: string }[], name: string) => entries.some(e => e.name === name && e.kind === 'dir')

/** Every folder holding an `issues/`, `tickets/` or `implementation/` folder, to MAX_DEPTH. */
async function findEffortDirs(io: Io, root: string): Promise<EffortDir[]> {
  const found: EffortDir[] = []
  let frontier: { dir: string; rel: string }[] = [{ dir: root, rel: '' }]
  for (let depth = 0; depth <= MAX_DEPTH && frontier.length > 0; depth++) {
    const next: { dir: string; rel: string }[] = []
    await Promise.all(
      frontier.map(async ({ dir, rel }) => {
        const entries = await list(io, dir)
        const names = new Set(entries.filter(e => e.kind === 'dir' || e.name.endsWith('.md')).map(e => e.name))
        const isEffort = TICKET_DIRS.some(d => hasDir(entries, d)) || hasDir(entries, SPEC_TICKET_DIR)
        if (isEffort && rel !== '') found.push({ dir, rel, names })
        for (const e of entries) {
          if (e.kind !== 'dir' || NEVER.has(e.name) || TICKET_DIRS.includes(e.name) || e.name === SPEC_TICKET_DIR) continue
          if (CODE.has(e.name) && !PLANNING.test(rel)) continue
          if (e.name.startsWith('.') && !['.scratch', '.wayfinder', '.planning'].includes(e.name)) continue
          next.push({ dir: join(dir, e.name), rel: rel ? `${rel}/${e.name}` : e.name })
        }
      }),
    )
    frontier = next
  }
  return found
}

/** The numbered ticket files in one folder, parsed. */
async function readTickets(io: Io, ticketDir: string): Promise<ParsedTicketFile[]> {
  const files = (await list(io, ticketDir)).filter(e => e.kind === 'file' && /^\d+-.*\.md$/.test(e.name))
  const parsed = await Promise.all(
    files.map(async f => {
      const path = join(ticketDir, f.name)
      return parseTicketFile(f.name, path, await readText(io, path))
    }),
  )
  return parsed.filter((t): t is ParsedTicketFile => t !== null)
}

/** The effort's map (or its older-style spec) from `issues/` / `tickets/`, beside `map.md` or `spec.md`. */
async function loadIssueEffort(io: Io, { dir, rel, names }: EffortDir, hasSpecElsewhere: boolean): Promise<WfMap | null> {
  const ticketDirName = TICKET_DIRS.find(d => names.has(d))
  if (!ticketDirName) return null
  const parsed = await readTickets(io, join(dir, ticketDirName))

  const hasMap = names.has('map.md')
  const hasSpec = names.has('spec.md')
  // A plain issues folder only counts when its files look like tracker tickets.
  if (!hasMap && !hasSpec && !parsed.some(t => t.rawStatus !== '')) return null
  if (parsed.length === 0 && !hasMap) return null

  const kind: WfMap['kind'] = hasMap ? 'map' : 'spec'
  const headPath = join(dir, hasMap ? 'map.md' : hasSpec ? 'spec.md' : '')
  const head = hasMap || hasSpec ? parseHeadDoc(await readText(io, headPath)) : {}
  const tickets = finishTickets(parsed)
  const folder = rel.split('/').pop() ?? rel
  return {
    id: `md:${rel}`,
    kind,
    source: 'md',
    title: head.title ?? folder,
    ref: hasMap || hasSpec ? `${rel}/${hasMap ? 'map.md' : 'spec.md'}` : rel,
    dir: rel,
    path: hasMap || hasSpec ? headPath : dir,
    status: mapStatus(kind, tickets, head.status, hasSpec || hasSpecElsewhere),
    tickets,
  }
}

/**
 * The effort's spec when it keeps implementation tickets in `implementation/`, or its spec
 * in `docs/specs/<effort>.md`: the spec doc is that file, else a `spec.md` beside a map.
 */
async function loadImplementationSpec(io: Io, effort: EffortDir, specDoc: { path: string; ref: string } | null): Promise<WfMap | null> {
  const { dir, rel, names } = effort
  const hasImplementation = names.has(SPEC_TICKET_DIR)
  const parsed = hasImplementation ? await readTickets(io, join(dir, SPEC_TICKET_DIR)) : []
  const doc = specDoc ?? (names.has('spec.md') && names.has('map.md') ? { path: join(dir, 'spec.md'), ref: `${rel}/spec.md` } : null)
  // Without a spec doc, a folder named implementation only counts when its files look like tracker tickets.
  if (!doc && !parsed.some(t => t.rawStatus !== '')) return null

  const head = doc ? parseHeadDoc(await readText(io, doc.path)) : {}
  const tickets = finishTickets(parsed)
  const ticketRel = `${rel}/${SPEC_TICKET_DIR}`
  return {
    id: `md:${rel}#spec`,
    kind: 'spec',
    source: 'md',
    title: head.title ?? rel.split('/').pop() ?? rel,
    ref: doc ? doc.ref : ticketRel,
    dir: hasImplementation ? ticketRel : (doc?.ref ?? rel),
    path: doc ? doc.path : join(dir, SPEC_TICKET_DIR),
    status: mapStatus('spec', tickets, head.status, true),
    tickets,
  }
}

/** Loads every markdown map and spec under the project root. */
export async function loadMarkdownMaps(io: Io, root: string): Promise<WfMap[]> {
  const specsDir = SPECS_DIR.reduce(join, root)
  const [dirs, specFiles] = await Promise.all([findEffortDirs(io, root), list(io, specsDir)])
  const specNames = new Set(specFiles.filter(e => e.kind === 'file').map(e => e.name))
  const maps = await Promise.all(
    dirs.map(async effort => {
      const folder = effort.rel.split('/').pop() ?? effort.rel
      const specDoc = specNames.has(`${folder}.md`) ? { path: join(specsDir, `${folder}.md`), ref: `${SPECS_DIR.join('/')}/${folder}.md` } : null
      const spec = await loadImplementationSpec(io, effort, specDoc)
      return [await loadIssueEffort(io, effort, spec !== null), spec]
    }),
  )
  return maps.flat().filter((m): m is WfMap => m !== null)
}

export { readText }
