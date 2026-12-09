# Amp Setup

## Skill Discovery Is Not a Hook

Install using [installation.md](installation.md), then run:

```bash
amp skill info self-improvement
```

In this repository, Amp discovers `.agents/skills/self-improvement/SKILL.md`.
The public `skills/` directory is the distribution source, not the active installed
copy. Keep the full installed directory synchronized, including references and
scripts. Use Amp's `reload_skills` tool after edits, then ask it to load
`self-improvement` to verify the instructions and resources are available.

The skill description and `AGENTS.md` guide when the model should load it.
That is instruction-driven activation, not an automatic shell failure detector.
Claude frontmatter hooks and Copilot hook JSON do not register Amp events.

## Optional Signal-Gated Plugin

A native Amp plugin can listen to `tool.result` and `agent.start` to return a
hidden context message only when a turn is likely to produce a reusable learning
— a user correction, a failure/debugging prompt, an explicit learning/skill
request, or a prior tool failure in the same thread — while staying silent on
routine prompts and Ship/Push workflows. The skill remains a separate
installation.

Use the reference implementation in `amp-plugin/self-improvement.ts` as a single
root `self-improvement.ts` file in a **User Plugins** repository for
cross-machine use. Discover the writable repository with:

```bash
amp plugins repositories
amp plugins show-docs
```

Follow the printed `amp clone` command and place the file at the clone root.
Project-specific plugins can instead live in `.amp/plugins/`; user-local
`~/.config/amp/plugins/` plugins only persist on that machine. Choose one location
to avoid duplicate reminders. Global plugins do not become active until committed
and pushed with the user's approval. New threads load the published version;
existing threads need `reload_plugins`.

The handler listens on `tool.result` (to note tool errors and non-zero shell
`exitCode` results per thread, without mutating tool results) and `agent.start`
(returning `{ message: { content, display: false } }` only when a signal
matches, and returning `{}` on routine prompts). See
`amp-plugin/self-improvement.ts` for the full source.

Return the message from the event handler only when warranted. Do not append
thread messages, start another agent turn, or alter tool results. The plugin
itself needs no filesystem, shell, network, or logging access. It cannot
guarantee that the model records a learning, and it must not silently install a
missing skill or promote guidance.

## Verification

From the plugin clone, smoke-test loading without publishing:

```bash
amp plugins exec ./self-improvement.ts agent.start --data '{"thread":{"id":"T-00000000-0000-0000-0000-000000000000"},"message":"Review a correction","id":"test"}'
```

Do not treat exit 0 alone as proof that the handler ran. The checked Amp CLI
loaded a probe plugin but did not invoke its `agent.start` handler through this
command. Separately test the registered handler's return value: one `message`
with the reminder and `display: false`, with no follow-up turn or tool changes.
After publication, reload plugins and inspect `amp plugins list` and
`amp skill info self-improvement`. Test a relevant correction in a disposable
project and review the resulting learning rather than assuming hidden context
was followed. A normal prompt with no learning should not create a file.

Sources checked 2026-10-17: [Amp skills](https://ampcode.com/docs/customize/skills),
[Amp plugins](https://ampcode.com/docs/customize/plugins), and the installed
`amp plugins show-docs` API. Recheck that API before changing event handling.
