#!/bin/bash
# After any publish of the Step Rivals artifact, tell Claude to run the regression check.
in=$(cat)
echo "$in" | grep -q 'da3b97f5-ff39-4516-8324-13a62a9e1e08' || exit 0
dir="$(cd "$(dirname "$0")" && pwd)"
cat <<J
{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"Step Rivals was just republished. Before replying, run the regression check: call mcp__claude-artifacts__read_file with slug da3b97f5-ff39-4516-8324-13a62a9e1e08 and paths [\"index.html\"], then run: node $dir/check.js <the saved path it returns>. If it FAILS, fix the failures and republish (which reruns this check). Report the PASS/FAIL table to the user."}}
J
