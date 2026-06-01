#!/usr/bin/env bash
set -euo pipefail

VAULT="Here on earth2"
PLUGIN_ID="obsidian-regex-decoration"
RED='\033[0;31m'
GREEN='\033[0;32m'
BOLD='\033[1m'
NC='\033[0m'
PASS=0
FAIL=0

banner() {
  echo ""
  echo "========================================"
  echo " $1"
  echo "========================================"
}

# === Build & Reload ===
banner "Build & Reload"

echo "Building..."
npm run build --silent
echo "Build complete"

echo "Reloading plugin..."
obsidian vault="$VAULT" plugin:reload id="$PLUGIN_ID"
sleep 1
echo "Plugin reloaded"

# === Verify plugin loaded ===
PLUGIN_INFO=$(obsidian vault="$VAULT" eval code="
  const p = app.plugins.plugins['$PLUGIN_ID'];
  JSON.stringify({
    loaded: !!p,
    rules: (p ? p.settings.decorations.length : 0),
    debug: (p ? p.settings.debugMode : false),
  })
" 2>&1)
echo "  Plugin: $PLUGIN_INFO"

if ! echo "$PLUGIN_INFO" | grep -q '"loaded":true'; then
  echo "ERROR: plugin not loaded"
  exit 1
fi

# === Run the bridge test suite via Obsidian CLI ===
banner "Run Bridge Test Suite"

echo "Starting plugin.runTests()..."
obsidian vault="$VAULT" eval code="
  const p = app.plugins.plugins['$PLUGIN_ID'];
  p.runTests();
" 2>&1 || true

echo "Waiting for tests to complete..."
sleep 6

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
  echo "  ERROR: no results from bridge (timeout?)"
  echo "  Raw: $RAW"
  exit 1
fi

# Parse and display results using node
node -e "
  const data = JSON.parse(process.argv[1]);
  for (const t of data.results) {
    const icon = t.passed ? '\x1b[32mPASS\x1b[0m' : '\x1b[31mFAIL\x1b[0m';
    console.log('  ' + icon + ' ' + t.name);
    if (!t.passed) console.log('       ' + t.message);
  }
  const c = data.failed === 0 ? '\x1b[32m' : '\x1b[31m';
  console.log('');
  console.log('  ' + c + data.passed + ' passed\x1b[0m, ' + data.failed + ' failed');
" "$RAW_JSON"

PASS=$(node -e "const d=JSON.parse(process.argv[1]); console.log(d.passed);" "$RAW_JSON")
FAIL=$(node -e "const d=JSON.parse(process.argv[1]); console.log(d.failed);" "$RAW_JSON")

# === Summary ===
echo ""
echo "========================================"
echo -e " ${BOLD}Results${NC}: ${GREEN}$PASS passed${NC}, ${RED}$FAIL failed${NC}"
echo "========================================"
echo ""

if [ "$FAIL" -gt 0 ]; then
  exit 1
fi
