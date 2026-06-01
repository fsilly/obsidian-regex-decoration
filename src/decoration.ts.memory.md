1. Intentions leading to the changes : The debug mode needed to be expanded from a boolean (on/off) to a three-state enum (off/verbose/simple). The old single-pass approach used `/gdm` for everything, but this broke when only `cssClasses` (no group classes) were specified because no groups existed. Two separate passes were required: one for full-match decorations (cssClasses) with `/gm`, one for group decorations (groupClasses) with `/gdm`. Additionally, the verbose mode (formerly debug=true) was refactored to separate outer decorations from group decorations into explicit passes.
2. Type of change : feature (hard to implement because of the interplay between regex flags and the two-pass architecture)
3. Goal of the changes being made : Implement a three-state DebugMode (`off` | `verbose` | `simple`), split regex matching into two passes (Pass 1 for full-match cssClasses, Pass 2 for capture group classes), and add a new "simple" debug mode that highlights capture groups with minimal visual noise (no outer border, no data-regex attributes, no tooltip overlays).
4. major diffs : 
   - `let debugMode = false` → `let debugMode: DebugMode = "off"`
   - `function setDebugMode(v: boolean)` → `setDebugMode(v: DebugMode)`
   - Old single-pass regex loop using `/gdm` for everything replaced with two passes: Pass 1 (`/gm` for cssClasses + verbose outer) and Pass 2 (`/gdm` for groupClasses + debug overlays).
   - Pending array changed from `Array<[number, number, Decoration]>` to `PendingDeco[]` (named interface).
   - Added simple debug mode branch: highlights groups with `regex-simple-group-i` classes and data attributes, no outer decoration.
   - Sorted by `r.from - r.from` instead of `a[0] - a[0]` (same behavior, nicer syntax).
5. Difficulty of implementations encontoured : Medium. The main difficulty was ensuring that regexes without capture groups (only `cssClasses`) still produced decorations. The old code used `/gdm` always, which requires the `d` (indices) flag; if a regex had no groups, there were no indices entries, and no decorations were produced. Splitting into two passes with different flags (`/gm` for full match, `/gdm` for groups) solved this.
6. How you over come those difficulties, what did you use : Analyzed the regex flag requirements: `/gm` gives full match location via `match.index`/`match[0].length`, `/gdm` gives group indices. Separated the loops so each pass uses the appropriate flags.
7. Why do believe you believe your decisions were the right : Two-pass approach correctly handles all decoration sources (cssClasses, groupClasses, verbose debug, simple debug) without interfering with each other. The `PendingDeco` interface improves readability. Simple mode allows users to see group boundaries without the heavy visual noise of verbose mode.
8. Very short exploration of other possibilities : Could have kept a single pass and attempted to build outer decorations from `indices[0]`, but that fails when `d` flag is absent or no groups exist.
9. conclusion : The three-state DebugMode and two-pass architecture correctly separate concerns between full-match and group-based decorations, fixing the cssClasses-without-groups bug and adding a new simple debug visualization mode.
10. TLDR : Two-pass regex decoration, DebugMode tri-state, new simple debug mode.

**Cross-references:**
- Session 006 (angle-bracket-fix): removed `forceDecorationEffect` guards, made `update()` unconditionally rebuild — this approach is retained.
- Session 007 (test-logs-save-restore): full-text `"gdm"` matching for all regexes was attempted and **reverted by user** because it produced zero matches in Obsidian. The current two-pass approach uses full-text too (Pass 1 `/gm`, Pass 2 `/gdm`), which may re-expose the same Obsidian compatibility issue. The dual-mode (per-line for simple regexes, full-text for multi-line) from session 006 was the last known working state.
- Session 008 (overlap-css-fix): pending-array pattern and `cssClasses` field support retained and extended.
