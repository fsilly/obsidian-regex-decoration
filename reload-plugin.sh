#!/usr/bin/env bash
set -euo pipefail

VAULT="Here on earth2"
PLUGIN_ID="obsidian-regex-decoration"

echo "=== Step 1: Build ==="
npm run build --silent
echo "Build complete"

echo ""
echo "=== Step 2: Reload plugin in Obsidian ==="
obsidian vault="$VAULT" plugin:reload id="$PLUGIN_ID"
echo "Plugin reloaded"

echo ""
echo "=== Step 3: Verify ==="
sleep 0.5
VERIFY=$(obsidian vault="$VAULT" eval code="
  const p = app.plugins.plugins['$PLUGIN_ID'];
  JSON.stringify({
    loaded: !!p,
    rules: p.settings.decorations.length,
    debug: p.settings.debugMode,
  })
" 2>&1)
echo "  $VERIFY"
echo "Done"
