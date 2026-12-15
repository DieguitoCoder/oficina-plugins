import { atom, read, update } from 'claude-code'
import type { Hook, Register } from 'claude-code'

import type { AgentRow, LimitRow, LogLine, PrMark, VerdictTone } from '../types'

type Engine = Parameters<Hook<'session.start'>>[0]

const PANE = 'agent-radar'
const TITLE = 'AGENT RADAR'

// Change a tag when its value's fields change: an earlier version's values are declined.
const agents = atom({ plugin: 'agent-radar', key: 'agents' } as const, [] as AgentRow[], {
  shape: 'agents-2',
})
const prs = atom({ plugin: 'agent-radar', key: 'prs' } as const, [] as PrMark[], { shape: 'prs-1' })
const now = atom({ plugin: 'agent-radar', key: 'now' } as const, 0, { shape: 'now-1' })
const limits = atom({ plugin: 'agent-radar', key: 'limits' } as const, [] as LimitRow[], { shape: 'limits-1' })

const SEC = 1000
const MIN = 60 * SEC
const STUCK_MS = 3 * MIN
const HISTORY = 5

// First guess of a run's length per agent type; replaced by the average of its last runs.
const DEFAULT_MS: Record<string, number> = {
  forge: 35 * MIN,
  vera: 35 * MIN,
  lens: 5 * MIN,
  explore: 3 * MIN,
  quartz: 15 * MIN,
  aegis: 15 * MIN,
  clio: 15 * MIN,
  orion: 10 * MIN,
  'general-purpose': 10 * MIN,
}
const FALLBACK_MS = 10 * MIN

/** The stages of a story, in the order the team runs them. */
const FLOW = ['forge', 'lens', 'vera'] as const

// Terminal palette: neon green for what matters, readable grays for the rest.
const C = {
  neon: '#39ff14',
  text: '#e6ffe9',
  border: '#1f9d3a',
  line: '#2f6b3f',
  amber: '#ffb000',
  red: '#ff5c5c',
  cyan: '#00e5ff',
  gray: '#a3adb8',
  muted: '#6b7785',
}

const SPINNER = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']

/* ───────────────────────────── text helpers ───────────────────────────── */

/** `oficina:forge` → `forge`. */
function shortType(type: string): string {
  return (type.split(':').pop() ?? type).toLowerCase()
}

function clip(text: string, max: number): string {
  const one = text.replace(/\s+/g, ' ').trim()
  return one.length > max ? `${one.slice(0, max - 1)}…` : one
}

function base(path: unknown): string {
  return typeof path === 'string' ? (path.split(/[\\/]/).pop() ?? path) : ''
}

function storyOf(text: string): string | null {
  const found = /\bHU-\d{3}[a-z]?\b/i.exec(text)
  return found ? `HU${found[0].slice(2)}` : null
}

/** A shell command in words: known steps by name, the rest without paths or `cd` prefixes. */
function describeShell(command: string): string {
  const cmd = command
    .replace(/^\s*cd\s+("[^"]*"|\S+)\s*(&&|;)\s*/i, '')
    .replace(/[A-Za-z]:[\\/][^\s"']*[\\/]([^\s"'\\/]+)/g, '$1')
    .replace(/\/(?:[\w.-]+\/)+([\w.-]+)/g, '$1')
  if (/Wait-Process|^\s*sleep\b/i.test(cmd)) return 'esperando a que termine un proceso'
  if (/\bpytest\b/.test(cmd)) return isFullSuite(cmd) ? 'tests · suite completa' : `tests · ${clip(cmd.replace(/.*\bpytest\b/, ''), 46) || 'pytest'}`
  if (/\bruff format\b/.test(cmd)) return 'formato · ruff format'
  if (/\bruff\b/.test(cmd)) return 'lint · ruff'
  if (/\bmypy\b/.test(cmd)) return 'tipos · mypy'
  if (/lint-imports/.test(cmd)) return 'imports · lint-imports'
  if (/export_openapi/.test(cmd)) return 'contrato · export_openapi'
  if (/check_breaking/.test(cmd)) return 'contrato · chequeo de breaking'
  if (/check_migration_heads|alembic/.test(cmd)) return 'migraciones · alembic'
  if (/gitleaks/.test(cmd)) return 'secretos · gitleaks'
  if (/^\s*git\s+(\w+)/.test(cmd)) return `git ${/^\s*git\s+(\w+)/.exec(cmd)![1]}`
  if (/\bnpm (run )?(test|build|lint)/.test(cmd)) return `npm ${/(test|build|lint)/.exec(cmd)![1]}`
  return `$ ${clip(cmd, 52)}`
}

/** `pytest` with flags only (no test path): the whole suite. */
function isFullSuite(cmd: string): boolean {
  const after = /\bpytest\b(.*?)(?:[|;&]|$)/.exec(cmd)
  if (!after) return false
  return after[1]!.trim().split(/\s+/).filter(Boolean).every(token => token.startsWith('-') || /^\d+$/.test(token))
}

/** One line for what a tool call does: the command, the file or the pattern. */
function describe(tool: string, args: Record<string, unknown>): string {
  switch (tool) {
    case 'Bash':
    case 'PowerShell':
      return describeShell(String(args.command ?? ''))
    case 'Read':
      return `leer ${base(args.file_path)}`
    case 'Edit':
      return `editar ${base(args.file_path)}`
    case 'Write':
      return `escribir ${base(args.file_path)}`
    case 'Grep':
      return `buscar «${clip(String(args.pattern ?? ''), 40)}»`
    case 'Glob':
      return `listar ${clip(String(args.pattern ?? ''), 40)}`
    default:
      return tool
  }
}

/** The full suite or the final checks: the run is near its end. */
function isVerifyStep(tool: string, args: Record<string, unknown>): boolean {
  if (tool !== 'Bash' && tool !== 'PowerShell') return false
  const cmd = String(args.command ?? '')
  if (/Wait-Process|^\s*sleep\b/i.test(cmd)) return false
  return (
    (/\bpytest\b/.test(cmd) && isFullSuite(cmd)) ||
    /\b(npm run (test|build)|check_breaking|gitleaks)\b/.test(cmd)
  )
}

/** What an agent's final report says, in a word or two, and how it reads. */
function verdictOf(type: string, answer: string): { verdict: string; tone: VerdictTone } {
  const head = answer.slice(0, 800)
  if (type === 'lens') {
    if (/changes required|request changes/i.test(head)) return { verdict: 'CAMBIOS', tone: 'warn' }
    if (/\bapprove/i.test(head)) return { verdict: 'APROBADO', tone: 'good' }
  }
  if (type === 'vera') {
    if (/\bFAIL\b/.test(head) && !/No FAIL/i.test(head)) return { verdict: 'FAIL', tone: 'bad' }
    if (/\bPASS\b/.test(head)) return { verdict: 'PASS', tone: 'good' }
  }
  const passed = /(\d[\d,.]*) passed/.exec(answer)
  if (passed) return { verdict: `${passed[1]} passed`, tone: 'good' }
  return { verdict: 'listo', tone: 'neutral' }
}

function toneColor(tone: VerdictTone): string {
  return tone === 'good' ? C.neon : tone === 'warn' ? C.amber : tone === 'bad' ? C.red : C.gray
}

/* ───────────────────────────── time helpers ───────────────────────────── */

function fmtDuration(ms: number): string {
  const s = Math.max(0, Math.round(ms / SEC))
  const m = Math.floor(s / 60)
  if (m >= 60) return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
  return m > 0 ? `${m}m ${String(s % 60).padStart(2, '0')}s` : `${s}s`
}

function clockOf(at: number): string {
  return new Date(at).toTimeString().slice(0, 8)
}

function bar(fraction: number, width: number): string {
  const full = Math.round(Math.min(1, Math.max(0, fraction)) * width)
  return '━'.repeat(full) + '─'.repeat(width - full)
}

/** Estimated fraction done and time left, from the expected length of the type. */
function estimate(row: AgentRow, at: number, expectedMs: number): { fraction: number; left: string } {
  const elapsed = at - row.startedAt
  let fraction = elapsed / expectedMs
  if (row.isVerifying) fraction = Math.max(fraction, 0.75)
  fraction = Math.min(fraction, 0.95)
  const leftMs = expectedMs - elapsed
  const left =
    leftMs > 0
      ? `quedan ~${Math.max(1, Math.round(leftMs / MIN))} min`
      : row.isVerifying
        ? 'verificando, casi listo'
        : `${Math.round(-leftMs / MIN)} min más de lo previsto`
  return { fraction, left }
}

async function expectedFor($: Engine, type: string): Promise<number> {
  const past = (await $.store.get(`dur:${type}`)) as number[] | undefined
  if (Array.isArray(past) && past.length > 0) return past.reduce((a, b) => a + b, 0) / past.length
  return DEFAULT_MS[type] ?? FALLBACK_MS
}

function newRow(id: string, type: string, title: string, at: number, startedAt: number, first: string): AgentRow {
  return {
    id,
    type,
    title,
    hu: storyOf(title),
    startedAt,
    endedAt: null,
    tools: 0,
    log: [{ at, text: first }],
    lastAt: at,
    busySince: null,
    busyTool: '',
    isVerifying: false,
    status: 'run',
    verdict: '',
    verdictTone: 'neutral',
  }
}

function pushLog(log: LogLine[], line: LogLine): LogLine[] {
  return [...log, line].slice(-1)
}

/* ───────────────────────────── usage limits ───────────────────────────── */

const LIMIT_LABEL: Record<string, string> = {
  five_hour: 'Sesión actual (5 h)',
  seven_day: 'Semana (todos los modelos)',
  seven_day_opus: 'Semana (Opus)',
  seven_day_sonnet: 'Semana (Sonnet)',
  spend_limit: 'Límite de gasto',
}

function limitLabel(kind: string): string {
  return LIMIT_LABEL[kind] ?? kind.replace(/_/g, ' ')
}

/** Short window first, then the weekly ones, as `/usage` lists them. */
function limitOrder(kind: string): number {
  return kind === 'five_hour' ? 0 : kind === 'seven_day' ? 1 : kind.startsWith('seven_day') ? 2 : 3
}

function toLimits(raw: readonly { kind: string; percentUsed: number; resetsAt?: string }[]): LimitRow[] {
  return [...raw]
    .map(l => ({ kind: l.kind, percentUsed: l.percentUsed, resetsAt: l.resetsAt ?? null }))
    .sort((a, b) => limitOrder(a.kind) - limitOrder(b.kind))
}

async function refreshLimits($: Engine): Promise<void> {
  try {
    const usage = await $.session.usage()
    if (usage.rateLimits.length > 0) await update($, limits, () => toLimits(usage.rateLimits))
  } catch {
    // No reading on this host: keep the last one.
  }
}

function usageColor(percent: number): string {
  return percent >= 90 ? C.red : percent >= 70 ? C.amber : C.neon
}

const DAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']

/** `hoy 15:00 · en 2h 14m` or `jue 09:00 · en 3d 4h`. */
function resetText(resetsAt: string | null, at: number): string {
  if (!resetsAt) return 'sin hora de reinicio'
  const when = new Date(resetsAt)
  const ms = when.getTime() - at
  if (Number.isNaN(ms)) return 'sin hora de reinicio'
  if (ms <= 0) return 'reiniciándose'
  const hhmm = when.toTimeString().slice(0, 5)
  const sameDay = new Date(at).toDateString() === when.toDateString()
  const day = sameDay ? 'hoy' : DAYS[when.getDay()]
  const mins = Math.round(ms / MIN)
  const days = Math.floor(mins / 1440)
  const hours = Math.floor((mins % 1440) / 60)
  const left = days > 0 ? `${days}d ${hours}h` : hours > 0 ? `${hours}h ${String(mins % 60).padStart(2, '0')}m` : `${mins} min`
  return `se reinicia ${day} ${hhmm} · en ${left}`
}

/* ───────────────────────────── engine sync ───────────────────────────── */

/**
 * Brings the rows in line with the engine's own list of agents: an agent started before the
 * radar loaded (or missed) is added from its record, and one the engine finished is closed.
 */
async function syncFromEngine($: Engine): Promise<void> {
  let infos: readonly { id: string; description: string; type: string; taskStatus: string; startTime: number }[]
  try {
    infos = await $.agent.list()
  } catch {
    return
  }
  const at = await $.clock.now()
  await update($, agents, list => {
    let rows = list
    for (const info of infos) {
      const row = rows.find(r => r.id === info.id)
      const isRunning = info.taskStatus === 'running' || info.taskStatus === 'pending'
      if (!row && isRunning) {
        const title = clip(info.description || info.type, 60)
        rows = [...rows, newRow(info.id, shortType(info.type), title, at, info.startTime || at, 'en curso')].slice(-40)
      } else if (row && row.status === 'run' && !isRunning) {
        const failed = info.taskStatus === 'failed' || info.taskStatus === 'killed'
        rows = rows.map(r =>
          r.id === info.id
            ? { ...r, status: failed ? ('fail' as const) : ('done' as const), endedAt: at, busySince: null }
            : r,
        )
      }
    }
    return rows
  })
}

async function announce($: Engine, row: AgentRow, failed: boolean, at: number): Promise<void> {
  const mark = failed ? '✗' : '✓'
  const story = row.hu ? ` · ${row.hu}` : ''
  const verdict = row.verdict ? ` · ${row.verdict}` : ''
  $.ui.toast(`${mark} ${row.type.toUpperCase()} terminó${story} · ${fmtDuration(at - row.startedAt)}${verdict}`)
  try {
    await $.audio.play({ asset: failed ? 'sounds/fail.wav' : 'sounds/done.wav' }, { gain: 0.6 })
  } catch {
    // No player on this surface: the toast is enough.
  }
}

/* ───────────────────────────── hooks ───────────────────────────── */

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'radaragents',
      description: 'Abre el radar de agentes: qué hace cada uno, progreso y tiempo restante',
    })
    void $.ui.open({ id: PANE, title: TITLE })
    const startAt = await $.clock.now()
    await update($, now, () => startAt)
    await syncFromEngine($)
    await refreshLimits($)

    let ticks = 0
    $.clock.every(SEC, async () => {
      ticks++
      if (ticks % 3 === 0) await syncFromEngine($)
      if (ticks % 60 === 0) await refreshLimits($)
      const at = await $.clock.now()
      await update($, now, () => at)
      const running = (await read($, agents)).filter(r => r.status === 'run')
      if (running.length === 0) {
        $.ui.status(undefined)
        return
      }
      const lead = running[0]!
      const { fraction, left } = estimate(lead, at, await expectedFor($, lead.type))
      const more = running.length > 1 ? `  +${running.length - 1}` : ''
      const spin = SPINNER[Math.floor(at / SEC) % SPINNER.length]
      $.ui.status(`${spin} ${lead.type.toUpperCase()} ${Math.round(fraction * 100)}% · ${left}${more}`)
    })

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('rateLimits') && e.rateLimits.length > 0) {
      await update($, limits, () => toLimits(e.rateLimits))
    }
    return next(e)
  })

  on('command.run', { command: 'radaragents' }, async $ => {
    await $.ui.open({ id: PANE, title: TITLE })
    return { text: 'Radar de agentes abierto.' }
  })

  on('agent.spawn', async ($, e, next) => {
    const started = await next(e)
    if (started.deny !== undefined || started.agentId === undefined) return started
    const id = started.agentId
    const at = await $.clock.now()
    const title = clip(e.description || e.subagentType, 60)
    const row = newRow(id, shortType(e.subagentType), title, at, at, e.resume ? 'reanudado' : 'arrancando')
    await update($, agents, list => {
      const old = list.find(r => r.id === id)
      const rest = list.filter(r => r.id !== id)
      // A resumed agent keeps its title and story; its new run is timed from now.
      return [...rest, old ? { ...row, title: old.title, hu: old.hu, tools: old.tools } : row].slice(-40)
    })
    return started
  })

  on('tool.call', async ($, e, next) => {
    const agentId = e.agentId
    const args = e as unknown as Record<string, unknown>

    // A pull request opened from the main conversation closes a story's flow.
    if (agentId === undefined) {
      const cmd = e.tool === 'Bash' || e.tool === 'PowerShell' ? String(args.command ?? '') : ''
      const hu = /gh pr create/.test(cmd) ? storyOf(cmd) : null
      const ran = await next(e)
      if (hu && ran.deny === undefined && ran.isError !== true) {
        const at = await $.clock.now()
        await update($, prs, list => [...list.filter(p => p.hu !== hu), { hu, at }].slice(-20))
      }
      return ran
    }

    const at = await $.clock.now()
    const line = describe(e.tool, args)
    const verify = isVerifyStep(e.tool, args)
    await update($, agents, list =>
      list.map(r =>
        r.id === agentId && r.status === 'run'
          ? {
              ...r,
              tools: r.tools + 1,
              log: pushLog(r.log, { at, text: line }),
              lastAt: at,
              busySince: at,
              busyTool: e.tool,
              isVerifying: r.isVerifying || verify,
            }
          : r,
      ),
    )
    try {
      return await next(e)
    } finally {
      const done = await $.clock.now()
      await update($, agents, list =>
        list.map(r => (r.id === agentId && r.busySince === at ? { ...r, busySince: null, lastAt: done } : r)),
      )
    }
  })

  on('turn.complete', async ($, e, next) => {
    const agentId = e.agentId
    if (agentId !== undefined) {
      const at = await $.clock.now()
      const row = (await read($, agents)).find(r => r.id === agentId && r.status === 'run')
      if (row) {
        const failed = e.isAborted || e.reason === 'error'
        const { verdict, tone } = failed
          ? { verdict: 'cancelado', tone: 'bad' as const }
          : verdictOf(row.type, e.answer)
        const closed: AgentRow = {
          ...row,
          status: failed ? 'fail' : 'done',
          endedAt: at,
          busySince: null,
          verdict,
          verdictTone: tone,
        }
        await update($, agents, all => all.map(r => (r.id === agentId ? closed : r)))
        if (!failed) {
          const key = `dur:${row.type}`
          const past = ((await $.store.get(key)) as number[] | undefined) ?? []
          await $.store.set(key, [...past, at - row.startedAt].slice(-HISTORY))
        }
        await announce($, closed, failed, at)
      }
    }
    return next(e)
  })

  /* ───────────────────────────── drawing ───────────────────────────── */

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const list = await read($, agents)
    const opened = await read($, prs)
    const windows = await read($, limits)
    const at = (await read($, now)) || (await $.clock.now())
    const second = Math.floor(at / SEC)
    const spin = SPINNER[second % SPINNER.length]!
    const cursor = second % 2 === 0 ? '▌' : ' '

    const running = list.filter(r => r.status === 'run')
    const finished = list.filter(r => r.status !== 'run').slice(-5).reverse()
    const runRows = await Promise.all(
      running.map(async r => ({ r, ...estimate(r, at, await expectedFor($, r.type)) })),
    )

    // The stories in play: the newest three with an agent.
    const stories: string[] = []
    for (const r of [...list].reverse()) {
      if (r.hu && !stories.includes(r.hu)) stories.push(r.hu)
      if (stories.length === 3) break
    }

    const midnight = new Date(at)
    midnight.setHours(0, 0, 0, 0)
    const today = list.filter(r => r.startedAt >= midnight.getTime())
    const workMs = today.reduce((sum, r) => sum + ((r.endedAt ?? at) - r.startedAt), 0)
    const prsToday = opened.filter(p => p.at >= midnight.getTime()).length

    const section = (label: string) => (
      <Text mono wrap="clip">
        <Text color={C.neon} bold>{`▍${label} `}</Text>
        <Text color={C.line}>{'─'.repeat(60)}</Text>
      </Text>
    )

    // One cell of a story's flow: name and a clear mark.
    const stage = (hu: string, type: string) => {
      const row = [...list].reverse().find(r => r.hu === hu && r.type === type)
      const name = type.toUpperCase()
      if (!row) return <Text color={C.muted}>{`○ ${name}`}</Text>
      if (row.status === 'run') return <Text color={C.cyan} bold>{`● ${name}`}</Text>
      if (row.status === 'fail') return <Text color={C.red} bold>{`✗ ${name}`}</Text>
      if (row.verdictTone === 'warn') return <Text color={C.amber} bold>{`! ${name}`}</Text>
      if (row.verdictTone === 'bad') return <Text color={C.red} bold>{`✗ ${name}`}</Text>
      return <Text color={C.neon} bold>{`✓ ${name}`}</Text>
    }
    const arrow = <Text color={C.line}>{'  →  '}</Text>

    return (
      <Box flexDirection="column" borderStyle="round" borderColor={C.border} paddingX={1}>
        {/* Title */}
        <Box flexDirection="row" justifyContent="space-between">
          <Text color={C.neon} bold mono>
            {`>_ AGENT RADAR${cursor}`}
          </Text>
          <Text color={C.gray} mono>
            {`${running.length} ${running.length === 1 ? 'activo' : 'activos'} · ${clockOf(at)}`}
          </Text>
        </Box>

        {/* Story flow */}
        {stories.length > 0 && (
          <Box flexDirection="column" marginTop={1}>
            {section('FLUJO DE LAS HU')}
            {stories.map(hu => {
              const hasPr = opened.some(p => p.hu === hu)
              return (
                <Text key={hu} mono wrap="truncate-end">
                  <Text color={C.text} bold>{`  ${hu.padEnd(9)}`}</Text>
                  {stage(hu, FLOW[0])}
                  {arrow}
                  {stage(hu, FLOW[1])}
                  {arrow}
                  {stage(hu, FLOW[2])}
                  {arrow}
                  <Text color={hasPr ? C.neon : C.muted} bold={hasPr}>{hasPr ? '✓ PR' : '○ PR'}</Text>
                </Text>
              )
            })}
            <Text color={C.muted} mono>
              {'  ● trabajando   ✓ listo   ! pidió cambios   ✗ falló   ○ pendiente'}
            </Text>
          </Box>
        )}

        {/* Running */}
        <Box flexDirection="column" marginTop={1}>
          {section('EN CURSO')}
          {running.length === 0 && (
            <Text color={C.gray} mono>
              {'  Ningún agente trabajando ahora.'}
            </Text>
          )}
          {runRows.map(({ r, fraction, left }) => {
            const idle = r.busySince === null ? at - r.lastAt : 0
            const isStuck = idle > STUCK_MS
            const busyFor = r.busySince === null ? 0 : at - r.busySince
            return (
              <Box key={r.id} flexDirection="column" marginTop={1} borderStyle="single" borderColor={C.line} paddingX={1}>
                <Text mono wrap="truncate-end">
                  <Text color={C.cyan}>{`${spin} `}</Text>
                  <Text color={C.neon} bold>{`${r.type.toUpperCase()}  `}</Text>
                  <Text color={C.text} bold>{r.title}</Text>
                </Text>
                <Text mono>
                  <Text color={C.neon}>{bar(fraction, 24).slice(0, Math.round(fraction * 24))}</Text>
                  <Text color={C.line}>{bar(fraction, 24).slice(Math.round(fraction * 24))}</Text>
                  <Text color={C.text} bold>{`  ${Math.round(fraction * 100)}%`}</Text>
                </Text>
                <Text color={C.gray} mono>
                  {`${left}  ·  lleva ${fmtDuration(at - r.startedAt)}  ·  ${r.tools} acciones`}
                </Text>
                {r.log.slice(-1).map((entry, i) => (
                  <Text key={`${entry.at}-${i}`} mono wrap="truncate-end">
                    <Text color={C.muted}>{`${clockOf(entry.at).slice(0, 5)}  `}</Text>
                    <Text color={C.text}>{entry.text}</Text>
                    <Text color={C.neon}>{cursor}</Text>
                  </Text>
                ))}
                {busyFor > 30 * SEC && (
                  <Text color={C.gray} mono>
                    {`⏳ en este paso desde hace ${fmtDuration(busyFor)}`}
                  </Text>
                )}
                {isStuck && (
                  <Text color={C.amber} bold mono>
                    {`⚠ sin actividad desde hace ${fmtDuration(idle)}`}
                  </Text>
                )}
              </Box>
            )
          })}
        </Box>

        {/* Finished */}
        {finished.length > 0 && (
          <Box flexDirection="column" marginTop={1}>
            {section('TERMINADOS')}
            {finished.map(r => (
              <Text key={r.id} mono wrap="truncate-end">
                <Text color={r.status === 'done' ? C.neon : C.red} bold>{r.status === 'done' ? '  ✓ ' : '  ✗ '}</Text>
                <Text color={C.text} bold>{r.type.toUpperCase().padEnd(7)}</Text>
                <Text color={toneColor(r.verdictTone)} bold>{(r.verdict || '—').padEnd(13)}</Text>
                <Text color={C.muted}>{fmtDuration((r.endedAt ?? at) - r.startedAt).padEnd(9)}</Text>
                <Text color={C.gray}>{r.title}</Text>
              </Text>
            ))}
          </Box>
        )}

        {/* Plan usage, as /usage shows it */}
        <Box flexDirection="column" marginTop={1}>
          {section('USO DE CLAUDE')}
          {windows.length === 0 && (
            <Text color={C.gray} mono>
              {'  Sin lectura todavía: aparece tras la próxima respuesta.'}
            </Text>
          )}
          {windows.map(w => {
            const used = Math.min(100, Math.max(0, w.percentUsed))
            const left = Math.max(0, 100 - w.percentUsed)
            const filled = Math.round((used / 100) * 30)
            const color = usageColor(w.percentUsed)
            return (
              <Box key={w.kind} flexDirection="column">
                <Text mono wrap="truncate-end">
                  <Text color={C.text} bold>{`  ${limitLabel(w.kind)}`}</Text>
                </Text>
                <Text mono>
                  <Text>{'  '}</Text>
                  <Text color={color}>{'█'.repeat(filled)}</Text>
                  <Text color={C.line}>{'░'.repeat(30 - filled)}</Text>
                  <Text color={color} bold>{`  ${Math.round(w.percentUsed)}% usado`}</Text>
                  <Text color={C.gray}>{`  ·  quedan ${Math.round(left)}%`}</Text>
                </Text>
                <Text color={C.muted} mono wrap="truncate-end">
                  {`  ${resetText(w.resetsAt, at)}`}
                </Text>
              </Box>
            )
          })}
        </Box>

        {/* Today */}
        <Box flexDirection="column" marginTop={1}>
          {section('HOY')}
          <Text mono>
            <Text color={C.text} bold>{`  ${today.length}`}</Text>
            <Text color={C.gray}>{' agentes   '}</Text>
            <Text color={C.text} bold>{fmtDuration(workMs)}</Text>
            <Text color={C.gray}>{' de trabajo   '}</Text>
            <Text color={C.text} bold>{`${prsToday}`}</Text>
            <Text color={C.gray}>{' PR abiertos'}</Text>
          </Text>
          <Text color={C.muted} mono>
            {'  % y tiempo restante son estimados por tipo de agente'}
          </Text>
        </Box>
      </Box>
    )
  })
}
