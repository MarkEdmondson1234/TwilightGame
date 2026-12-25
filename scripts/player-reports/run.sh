#!/bin/bash
# The daily look at what players reported: Claude follows the triage-player-reports
# skill once, then stops. Safe to run by hand at any time.
#
# A report is text from outside, so this run gets only what the job needs: read
# the reports and the code, write GitHub issues, close a handled report.
# --setting-sources is empty on purpose: .claude/settings.json allows git, gh,
# curl and rm outright, and this run must not inherit that. Skills are not loaded
# without it, which is why the prompt names the file.
set -euo pipefail
cd "$(dirname "$0")/../.."

MCP_CONFIG="${SENTRY_MCP_CONFIG:-$PWD/.mcp.json}"
if [ ! -f "$MCP_CONFIG" ]; then
  echo "No Sentry connection at $MCP_CONFIG. See the setup-sentry-mcp skill." >&2
  exit 1
fi

# Claude skips a server with no "type" when it is given by --mcp-config. The copy
# holds the Sentry token, so it is private, and gone when the run ends.
RUN_CONFIG="$(mktemp -t twilight-reports)"
# Players' pictures are downloaded into this session's own folder; they go too.
SESSION="$(uuidgen | tr 'A-Z' 'a-z')"
trap 'rm -f "$RUN_CONFIG"; rm -rf "$HOME"/.claude/projects/*/"${SESSION:?}"/tool-results' EXIT
node -e '
  const fs = require("fs");
  const { sentry } = JSON.parse(fs.readFileSync(process.argv[1], "utf8")).mcpServers;
  const config = { mcpServers: { sentry: { type: "http", ...sentry } } };
  fs.writeFileSync(process.argv[2], JSON.stringify(config));
' "$MCP_CONFIG" "$RUN_CONFIG"

PROMPT="${1:-Read .claude/skills/triage-player-reports/SKILL.md and follow it for every open player report. Nobody is here to answer questions. Finish with the summary it asks for.}"

# So "already fixed?" is judged against what is live, not a stale checkout.
git fetch -q origin main || echo "Could not fetch; using the last known main."

echo "== $(date '+%Y-%m-%d %H:%M')"
claude -p "$PROMPT" --session-id "$SESSION" \
  --setting-sources "" \
  --mcp-config "$RUN_CONFIG" --strict-mcp-config \
  --permission-mode dontAsk \
  --tools "Read,Grep,Glob,Bash,ToolSearch" \
  --allowedTools \
  "Read(./**)" ToolSearch \
  mcp__sentry__search_issues mcp__sentry__get_issue_details mcp__sentry__get_event_attachment \
  mcp__sentry__search_errors mcp__sentry__update_issue \
  "Bash(gh issue create:*)" "Bash(gh issue list:*)" "Bash(gh issue view:*)" "Bash(gh issue comment:*)" \
  "Bash(git log:*)" \
  --disallowedTools "Read(./.mcp.json)" "Read(./.env*)" "Read(~/**/.mcp.json)" "Read(~/.claude/**)" \
  "Bash(gh issue *--body-file*)" "Bash(gh issue * -F*)" "Bash(git log *--output*)" \
  </dev/null
