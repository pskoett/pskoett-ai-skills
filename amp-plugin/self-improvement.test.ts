import { describe, expect, test } from 'bun:test'
import type { PluginAPI } from '@ampcode/plugin'
import registerPlugin, { isToolFailure, shouldRemind } from './self-improvement'

function createHarness() {
  const handlers = new Map<string, (event: any) => any>()
  const amp = {
    on(event: string, handler: (event: any) => any) {
      handlers.set(event, handler)
    },
  } as unknown as PluginAPI
  registerPlugin(amp)
  return handlers
}

describe('self-improvement Amp plugin', () => {
  test('stays silent on routine prompts and canned ship workflows', () => {
    expect(shouldRemind({ message: 'Add a loading spinner to settings' })).toBe(false)
    expect(shouldRemind({ message: '' })).toBe(false)
    expect(shouldRemind({ message: 'Fix the failing test', changesWorkflow: 'ship' })).toBe(false)
    expect(shouldRemind({ message: 'No, wrong branch', changesWorkflow: 'push_branch' })).toBe(false)
  })

  test('reminds on corrections, failures, or explicit learning requests', () => {
    expect(shouldRemind({ message: "No, that's wrong, use pnpm instead" })).toBe(true)
    expect(shouldRemind({ message: 'The build failed with a timeout' })).toBe(true)
    expect(shouldRemind({ message: 'Save this as a skill' })).toBe(true)
  })

  test('detects both tool errors and non-zero shell exit codes without triggering on success or cancel', () => {
    expect(isToolFailure({ status: 'error' })).toBe(true)
    expect(isToolFailure({ status: 'done', output: { output: 'failed', exitCode: 1 } })).toBe(true)
    expect(isToolFailure({ status: 'done', output: '{"output":"err","exitCode":2}' })).toBe(true)
    expect(isToolFailure({ status: 'done', output: { exit_code: 127 } })).toBe(true)
    expect(isToolFailure({ status: 'done', output: { output: 'ok', exitCode: 0 } })).toBe(false)
    expect(isToolFailure({ status: 'done', output: 'plain text' })).toBe(false)
    expect(isToolFailure({ status: 'cancelled', output: { exitCode: 130 } })).toBe(false)
  })

  test('reminds once on the turn after a tool error or non-zero shell exit on the same thread', () => {
    const handlers = createHarness()
    const toolResult = handlers.get('tool.result')!
    const agentStart = handlers.get('agent.start')!

    expect(agentStart({ thread: { id: 'T-1' }, message: 'Add a button' })).toEqual({})

    toolResult({ thread: { id: 'T-1' }, status: 'error' })
    const afterError = agentStart({ thread: { id: 'T-1' }, message: 'Continue' })
    expect(afterError?.message?.display).toBe(false)
    expect(afterError?.message?.content).toContain('<self-improvement-reminder>')

    // Flag is cleared after reminding once; other threads are unaffected.
    expect(agentStart({ thread: { id: 'T-1' }, message: 'Continue' })).toEqual({})
    expect(agentStart({ thread: { id: 'T-2' }, message: 'Continue' })).toEqual({})

    // Non-zero shell_command exit (status: 'done', exitCode: 1) also triggers once.
    toolResult({ thread: { id: 'T-1' }, status: 'done', output: { output: 'fail', exitCode: 1 } })
    const afterNonZero = agentStart({ thread: { id: 'T-1' }, message: 'Continue' })
    expect(afterNonZero?.message?.content).toContain('<self-improvement-reminder>')
    expect(agentStart({ thread: { id: 'T-1' }, message: 'Continue' })).toEqual({})
  })
})
