import type { PluginAPI } from '@ampcode/plugin'

export const description = 'Adds a learning-capture reminder on failure/correction turns without nagging every prompt.'

const SIGNAL_PATTERNS = [
  /\b(no|nope|wrong|incorrect|actually|instead|don't|do not|stop doing|never do|that's outdated|outdated|you missed)\b/i,
  /\b(learnings?|self-improvement|self-healing|log (this|that)|remember this|save (this|that) as a skill|pattern-key|promote)\b/i,
  /\b(failed|failing|error|broken|bug|crash|exception|regression|flake|flaky|timeout|fix (this|the|that))\b/i,
]

const REMINDER = `<self-improvement-reminder>
If a reusable correction, knowledge gap, or recurring fix emerges in this turn,
capture it with self-improvement (or self-healing for an active runtime failure).
Skip logging when nothing reusable came up, keep secrets out, and ask before
promoting rules or editing skills.
</self-improvement-reminder>`

export function shouldRemind(event: {
  message?: string
  changesWorkflow?: string
  thread?: { id?: string }
  hadFailure?: boolean
}): boolean {
  if (event.changesWorkflow) return false
  if (event.hadFailure) return true
  const message = event.message?.trim() ?? ''
  if (!message) return false
  return SIGNAL_PATTERNS.some((pattern) => pattern.test(message))
}

export function isToolFailure(event: {
  status?: string
  output?: unknown
}): boolean {
  if (event.status === 'cancelled') return false
  if (event.status === 'error') return true
  if (event.status !== 'done') return false

  let payload: unknown = event.output
  if (typeof payload === 'string' && payload.trimStart().startsWith('{')) {
    try {
      payload = JSON.parse(payload)
    } catch {
      return false
    }
  }

  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>
    const code = record.exitCode ?? record.exit_code
    if (typeof code === 'number' && code !== 0) return true
  }
  return false
}

export default function (amp: PluginAPI) {
  const failedThreads = new Set<string>()

  amp.on('tool.result', (event) => {
    if (isToolFailure(event) && event.thread?.id) {
      failedThreads.add(event.thread.id)
    }
  })

  amp.on('agent.start', (event) => {
    const threadId = event.thread?.id
    const hadFailure = Boolean(threadId && failedThreads.has(threadId))
    if (threadId) failedThreads.delete(threadId)

    if (!shouldRemind({ ...event, hadFailure })) return {}

    return {
      message: {
        content: REMINDER,
        display: false,
      },
    }
  })
}
