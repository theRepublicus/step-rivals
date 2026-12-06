# Step Rivals regression check

**Automatic:** `.claude/settings.json` registers a Claude Code hook (`check/hook.sh`). After every publish of the Step Rivals Claude artifact (slug `da3b97f5-…`), Claude downloads the live page and runs `check.js`. If the check fails, Claude fixes it and republishes. If it passes, Claude copies the page to `index.html` and pushes the backup to `main`. Hooks load when a session starts in this repo.

**Manual:** `node check/check.js /path/to/index.html` → exit 0 = PASS, 1 = FAIL. Writes `check/report.md` and screenshots to `check/last-run/` (both git-ignored). Needs Node and Playwright with Chromium.

**16 cases:** iPhone SE, iPhone 15, Android 360px, iPhone landscape, Safari zoom 150% and 200%, Android text 130% and 160%. Each runs in EN (your phone) and 中文 (Grandma's phone).

**Fails on:** a script syntax error, page errors, sideways scrolling, tap targets under 44px (normal text size), overlapping garden numbers, overlapping toy buttons, or Bao not reacting to a thrown ball within 4 s.

Note: the live app is the Claude artifact. `index.html` is a backup of it (artifact version 1796555694-7360, 6 Dec 2026).
