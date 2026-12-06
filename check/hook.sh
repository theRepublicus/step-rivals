#!/bin/bash
# After any publish of the Step Rivals artifact, tell Claude to run the regression check
# and, if it passes, refresh the index.html backup on main.
in=$(cat)
echo "$in" | grep -q 'da3b97f5-ff39-4516-8324-13a62a9e1e08' || exit 0
dir="$(cd "$(dirname "$0")" && pwd)"; repo="$(dirname "$dir")"
cat <<J
{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"Step Rivals was just republished. Before replying: (1) call mcp__claude-artifacts__read_file with slug da3b97f5-ff39-4516-8324-13a62a9e1e08 and paths [\"index.html\"]; (2) run: node $dir/check.js <the saved path it returns>; (3) if it FAILS, fix the failures and republish (which reruns this); (4) if it PASSES, copy that saved file to $repo/index.html, update the version and date on the backup line in $repo/check/README.md, commit on main as 'Back up Step Rivals <version>', and push to origin main. Report the PASS/FAIL table and the backup commit to the user."}}
J
