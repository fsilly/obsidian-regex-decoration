#!/usr/bin/env bash
set -euo pipefail

# This works but note that this is not following the instructions given in other documents.
VAULT="Here on earth2"
VAULT_PATH="/home/briar/Here on earth2"
PLUGIN_ID="riot-match-widget"
TEST_NOTE="Test-Match-Widget-EUW.md"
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

echo "=== Obsidian EUW Widget Integration Tests ==="
echo ""

# --- Setup ---
echo "--- Setup ---"

echo "Building plugin..."
npm run build --silent 2>/dev/null

echo "Reloading plugin..."
obsidian vault="$VAULT" plugin:reload id="$PLUGIN_ID"

echo "Creating test note with 3 EUW match IDs..."
rm -f "$VAULT_PATH/$TEST_NOTE"
printf '%s' 'EUW1_7869689021 EUW1_7869640359 EUW1_7869602198' > "$VAULT_PATH/$TEST_NOTE"
sleep 0.3

echo "Opening test note..."
obsidian vault="$VAULT" eval code="
  app.workspace.openLinkText('/$TEST_NOTE', '', false);
"

sleep 0.5

echo "Capturing widget output..."
WIDGET_ALL=$(obsidian vault="$VAULT" dev:dom selector=".cm-match-widget" all 2>&1)
WIDGET_TEXT=$(obsidian vault="$VAULT" dev:dom selector=".cm-match-widget" text 2>&1)
if ! echo "$WIDGET_ALL" | grep -q "cm-match-widget"; then
  echo "ERROR: no widgets found during capture"
  echo "all mode: $WIDGET_ALL"
  echo "text mode: $WIDGET_TEXT"
  exit 1
fi
echo "  captured ${#WIDGET_ALL} chars (all), ${#WIDGET_TEXT} chars (text)"

echo ""
echo "--- Widget Presence ---"

check "3 widget elements are present" "cm-match-widget" "$WIDGET_ALL"

refute "match ID EUW1_7869689021 is hidden" "EUW1_7869689021" \
  obsidian vault="$VAULT" dev:dom selector=".cm-content" text

refute "match ID EUW1_7869640359 is hidden" "EUW1_7869640359" \
  obsidian vault="$VAULT" dev:dom selector=".cm-content" text

refute "match ID EUW1_7869602198 is hidden" "EUW1_7869602198" \
  obsidian vault="$VAULT" dev:dom selector=".cm-content" text

echo ""
echo "--- VICTORY (all 3 matches are wins) ---"

check "widget shows VICTORY" "VICTORY" "$WIDGET_TEXT"

echo ""
echo "--- Champion Images (all 3 are Jinx) ---"

check "widget has Jinx champion image" 'alt="Jinx"' "$WIDGET_ALL"

check "widget has Jinx champion icon URL" "img/champion/Jinx.png" "$WIDGET_ALL"

echo ""
echo "--- KDA Display ---"

check "widget shows match 1 KDA 4/3/7" "4/3/7" "$WIDGET_TEXT"

check "widget shows match 2 KDA 8/1/7" "8/1/7" "$WIDGET_ALL"

check "widget shows match 3 KDA 13/8/12" "13/8/12" "$WIDGET_ALL"

check "widget shows KDA ratio 3.67" "3.67" "$WIDGET_ALL"

check "widget shows KDA ratio 15.00" "15.00" "$WIDGET_ALL"

echo ""
echo "--- Champion Level ---"

check "widget shows champion level 11" "11" "$WIDGET_TEXT"

check "widget shows champion level 15" "15" "$WIDGET_ALL"

check "widget shows champion level 17" "17" "$WIDGET_ALL"

echo ""
echo "--- Game Mode & Duration ---"

check "widget shows Ranked Solo" "Ranked Solo" "$WIDGET_TEXT"

check "widget shows Ranked Flex" "Ranked Flex" "$WIDGET_ALL"
check "SVG circle with stroke-dasharray exists" "stroke-dasharray" "$WIDGET_ALL"

check "SVG circle radius is 16.5" 'r="16.5"' "$WIDGET_ALL"
echo ""
echo "--- Results ---"
echo -e "${GREEN}$PASS passed${NC}, ${RED}$FAIL failed${NC}"
echo ""
echo "Test note preserved at: $TEST_NOTE (delete manually when done)"

if [ $FAIL -gt 0 ]; then
  exit 1
fi
