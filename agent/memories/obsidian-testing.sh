#!/usr/bin/env bash
set -euo pipefail

VAULT="Here on earth2"
VAULT_PATH="/home/briar/Here on earth2"
PLUGIN_ID="obsidian-regex-decoration"
TEST_NOTE="test-note.md"
RED='\033[0;31m'
GREEN='\033[0;32m'
NC='\033[0m'
PASS=0
FAIL=0

assert() {
  local desc="$1"
  local expected="$2"
  shift 2
  local output
  output=$("$@" 2>&1) || true
  if echo "$output" | grep -q "$expected"; then
    echo -e "  ${GREEN}PASS${NC} $desc"
    PASS=$((PASS + 1))
  else
    echo -e "  ${RED}FAIL${NC} $desc"
    echo "    expected output to contain: $expected"
    echo "    got: $(echo "$output" | head -5)"
    FAIL=$((FAIL + 1))
  fi
}

refute() {
  local desc="$1"
  local unexpected="$2"
  shift 2
  local output
  output=$("$@" 2>&1) || true
  if echo "$output" | grep -q "$unexpected"; then
    echo -e "  ${RED}FAIL${NC} $desc"
    echo "    unexpectedly found: $unexpected"
    FAIL=$((FAIL + 1))
  else
    echo -e "  ${GREEN}PASS${NC} $desc"
    PASS=$((PASS + 1))
  fi
}

check() {
  local desc="$1"
  local expected="$2"
  local output="$3"
  if echo "$output" | grep -q "$expected"; then
    echo -e "  ${GREEN}PASS${NC} $desc"
    PASS=$((PASS + 1))
  else
    echo -e "  ${RED}FAIL${NC} $desc"
    echo "    expected to contain: $expected"
    echo "    got: $(echo "$output" | head -5)"
    FAIL=$((FAIL + 1))
  fi
}

echo "=== Obsidian Regex Decoration Integration Tests ==="
echo ""

# --- Setup ---
echo "--- Setup ---"

echo "Building plugin..."
npm run build --silent 2>/dev/null

echo "Reloading plugin..."
obsidian vault="$VAULT" plugin:reload id="$PLUGIN_ID"

echo "Creating test note with fixture content..."
cp "/home/briar/Desktop/obsidian-regex-decoration/test-note.md" "$VAULT_PATH/$TEST_NOTE"
sleep 0.3

echo "Opening test note..."
obsidian vault="$VAULT" eval code="
  app.workspace.openLinkText('/$TEST_NOTE', '', false);
"

sleep 0.5

# --- Bridge Test Suite ---
echo ""
echo "--- Bridge Test Suite ---"

BRIDGE_RESULT=$(obsidian vault="$VAULT" eval code="window.__regexDecorationTestBridge.runAllTests().then(r => JSON.stringify({passed: r.passed, failed: r.failed}))" 2>&1)

echo "  Bridge result: $BRIDGE_RESULT"

# Check if all tests passed
if echo "$BRIDGE_RESULT" | grep -q '"failed":0'; then
  echo -e "  ${GREEN}ALL BRIDGE TESTS PASSED${NC}"
else
  echo -e "  ${RED}SOME BRIDGE TESTS FAILED${NC}"
fi

# --- DOM Tests ---
echo ""
echo "--- DOM Decoration Tests ---"

echo "Capturing editor DOM..."
CM_CONTENT=$(obsidian vault="$VAULT" dev:dom selector=".cm-content" 2>&1)
CM_TEXT=$(obsidian vault="$VAULT" dev:dom selector=".cm-content" text 2>&1)

echo "  content text: $(echo "$CM_TEXT" | head -1)"

check "editor shows TODO on first line" "TODO" "$CM_TEXT"
check "editor shows Alice_42" "Alice_42" "$CM_TEXT"

echo ""
echo "--- Results ---"
echo -e "${GREEN}$PASS passed${NC}, ${RED}$FAIL failed${NC}"
echo ""
echo "Test note preserved at: $TEST_NOTE (delete manually when done)"

if [ $FAIL -gt 0 ]; then
  exit 1
fi
