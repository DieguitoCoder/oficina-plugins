export type AgentStatus = 'run' | 'done' | 'fail'

/** Tone of a verdict: how the row colours it. */
export type VerdictTone = 'good' | 'warn' | 'bad' | 'neutral'

export type LogLine = { at: number; text: string }

export type AgentRow = {
  id: string
  type: string
  title: string
  /** Story id found in the title (`HU-012`), or null. */
  hu: string | null
  startedAt: number
  endedAt: number | null
  tools: number
  /** The last action (kept as a list of one). */
  log: LogLine[]
  /** When the agent last started or finished a tool. */
  lastAt: number
  /** A tool still running: since when and which. */
  busySince: number | null
  busyTool: string
  isVerifying: boolean
  status: AgentStatus
  verdict: string
  verdictTone: VerdictTone
}

/** One rate-limit window as `/usage` shows it. */
export type LimitRow = { kind: string; percentUsed: number; resetsAt: string | null }

/** A pull request opened for a story, seen from `gh pr create`. */
export type PrMark = { hu: string; at: number }

declare module 'claude-code' {
  interface PluginState {
    'agent-radar': {
      agents: Shaped<AgentRow[]>
      prs: Shaped<PrMark[]>
      now: Shaped<number>
      limits: Shaped<LimitRow[]>
    }
  }
}
