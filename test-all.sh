#!/usr/bin/env bash
set -euo pipefail

VAULT="Here on earth2"
PLUGIN_ID="obsidian-regex-decoration"

# ── Colors ──────────────────────────────────
BOLD='\033[1m'
DIM='\033[2m'
GREEN='\033[0;32m'
RED='\033[0;31m'
CYAN='\033[0;36m'
YELLOW='\033[0;33m'
GRAY='\033[0;90m'
NC='\033[0m'

ok()   { echo -e "  ${GREEN}✓${NC} $1"; }
fail() { echo -e "  ${RED}✗${NC} $1"; }
dim()  { echo -e "   ${DIM}$1${NC}"; }
hr()   { echo -e "  ${GRAY}──────────────────────────────────────────${NC}"; }
banner() {
  echo ""
  echo -e "  ${BOLD}━━━ $1 ━━━${NC}"
}

# ── Step 1: Build ───────────────────────────
banner "Build"
echo -n "  Building... "
npm run build --silent 2>/dev/null
ok "main.js built"

# ── Step 2: Reload ──────────────────────────
banner "Reload"
echo -n "  Reloading plugin... "
obsidian vault="$VAULT" plugin:reload id="$PLUGIN_ID" > /dev/null 2>&1
sleep 1
ok "plugin reloaded"

# ── Step 3: Verify plugin loaded ────────────
PLUGIN_INFO=$(obsidian vault="$VAULT" eval code="
  const p = app.plugins.plugins['$PLUGIN_ID'];
  JSON.stringify({
    loaded: !!p,
    rules: (p ? p.settings.decorations.length : 0),
    debug: (p ? p.settings.debugMode : false),
  })
" 2>&1)

if echo "$PLUGIN_INFO" | grep -q '"loaded":true'; then
  ok "plugin active $(dim $PLUGIN_INFO)"
else
  fail "plugin NOT loaded — $PLUGIN_INFO"
  exit 1
fi

# ── Step 4: Run bridge tests ────────────────
banner "Running Tests"
echo -n "  Starting test suite... "
obsidian vault="$VAULT" eval code="
  const p = app.plugins.plugins['$PLUGIN_ID'];
  p.runTests();
" > /dev/null 2>&1
ok "tests launched (awaiting results)"

echo -n "  Waiting 6s for completion... "
sleep 6
ok "done"

RAW=$(obsidian vault="$VAULT" eval code="
  const p = app.plugins.plugins['$PLUGIN_ID'];
  const r = p.testBridge.getResults();
  if (r) {
    JSON.stringify({passed: r.passed, failed: r.failed, results: r.results});
  } else {
    JSON.stringify({error: 'no results'});
  }
" 2>&1)
RAW_JSON=$(echo "$RAW" | sed 's/^=> //')

if [ -z "$RAW_JSON" ] || echo "$RAW_JSON" | grep -q 'error'; then
  fail "no results from bridge (timeout?)"
  echo "  Raw: $RAW"
  exit 1
fi

# ── Step 5: Display results ─────────────────
banner "Test Results"

node -e "
const data = JSON.parse(process.argv[1]);

// Group by suite prefix
const groups = {};
for (const t of data.results) {
  const prefix = t.name.split(':')[0] || 'other';
  if (!groups[prefix]) groups[prefix] = [];
  groups[prefix].push(t);
}

const suiteNames = {
  'doc-content': 'Document Content',
  'normal-mode': 'Normal Mode',
  'debug-mode': 'Debug Mode',
  'multiple-occurrences': 'Multiple Occurrences',
  'empty-decorations': 'Empty Decorations',
  'invalid-regex': 'Invalid Regex',
  'debug-empty-title': 'Debug — Empty Title',
  'colon-pattern': 'Colon Pattern',
  'multiline-block': 'Multi-line Block',
};

let totalPassed = 0;
let totalFailed = 0;

for (const [key, tests] of Object.entries(groups)) {
  const label = suiteNames[key] || key;
  console.log('');
  console.log('  \x1b[1m' + label + '\x1b[0m');
  for (const t of tests) {
    if (t.passed) {
      console.log('    \x1b[32m✓\x1b[0m ' + t.name.split(':').slice(1).join(':').trim() || t.name);
    } else {
      console.log('    \x1b[31m✗\x1b[0m ' + t.name);
      console.log('      \x1b[31m' + t.message + '\x1b[0m');
    }
    // Show short description prefix (first 90 chars)
    const desc = t.description || '';
    if (desc) {
      const short = desc.length > 110 ? desc.slice(0, 107) + '...' : desc;
      console.log('      \x1b[2m' + short + '\x1b[0m');
    }
    totalPassed += t.passed ? 1 : 0;
    totalFailed += t.passed ? 0 : 1;
  }
}
" "$RAW_JSON"

# ── Summary ─────────────────────────────────
echo ""
echo -e "  ${GRAY}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

PASS=$(node -e "const d=JSON.parse(process.argv[1]); console.log(d.passed);" "$RAW_JSON")
FAIL=$(node -e "const d=JSON.parse(process.argv[1]); console.log(d.failed);" "$RAW_JSON")
TOTAL=$((PASS + FAIL))

if [ "$FAIL" -eq 0 ]; then
  echo -e "  ${GREEN}${BOLD}  $PASS / $TOTAL tests passed${NC}  ${GREEN}✓${NC}"
  echo ""
fi

if [ "$FAIL" -gt 0 ]; then
  echo -e "  ${RED}${BOLD}  $PASS passed, $FAIL failed${NC}"
  echo ""
  exit 1
fi
