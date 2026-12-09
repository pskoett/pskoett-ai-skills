#!/bin/bash
# Self-Improvement Activator Hook
# Triggers on UserPromptSubmit only when the prompt signals a correction,
# failure/debugging task, or explicit learning/skill capture request.
# Stays silent on routine prompts to avoid adding a per-turn verification ritual.

set -e

exec python3 -c '
import json
import re
import sys

raw = sys.stdin.read()
if not raw.strip():
    sys.exit(0)

prompt = ""
try:
    event = json.loads(raw)
    if isinstance(event, dict):
        for key in ("prompt", "user_prompt", "message", "text"):
            val = event.get(key)
            if isinstance(val, str) and val.strip():
                prompt = val
                break
except ValueError:
    prompt = raw

if not prompt.strip():
    sys.exit(0)

patterns = (
    r"\b(no|nope|wrong|incorrect|actually|instead|don'\''t|do not|stop doing|never do|outdated|you missed)\b",
    r"\b(learnings?|self-improvement|self-healing|log (this|that)|remember this|save (this|that) as a skill|pattern-key|promote)\b",
    r"\b(failed|failing|error|broken|bug|crash|exception|regression|flake|flaky|timeout|fix (this|the|that))\b",
)

if not any(re.search(p, prompt, re.IGNORECASE) for p in patterns):
    sys.exit(0)

print("""<self-improvement-reminder>
If a reusable correction, knowledge gap, or recurring fix emerges, log it with
self-improvement (or self-healing for an active runtime failure). Skip logging
when nothing reusable came up, keep secrets out, and ask before editing skills.
</self-improvement-reminder>""")
'
