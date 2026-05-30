# Regex Decoration — Test File

## Fixture: `^\[(TODO|FIXME|NOTE)\]\((\d{4}-(?:0[1-9]|1[0-2])-\d{2})\)\s<([A-Z][a-zA-Z0-9_-]{2,15})>$`

### Should match (line 1):
[TODO](2025-05-29) @Alice_42

### Should NOT match (lines 2-12):
[TODO](25-05-29) @Alice_42
[TODO](2025/05/29) @Alice_42
[TODO] (2025-05-29) @Alice_42
[TODO](2025-05-29)@Alice_42
[TODO](2025-05-29) @alice_42
[TODO](2025-05-29) @Al
[T0DO](2025-05-29) @Alice_42
[TODO](2025-05-29) @Alice 42
[TODO](2025-05-29) Alice_42
TODO(2025-05-29) @Alice_42
[NOTE](2025-13-29) @Alice_42

---

## Single-line pattern: `^(.*\S:.*)$`

### Should match (colon preceded by non-whitespace):
Status: active
Note: this is a note
Header: some value
Assignee: Alice
Due: 2025-06-01
Priority: high
Labels: bug, feature
Estimate: 3d
URL: https://example.com

### Should NOT match (no colon, or colon at start, or only whitespace before colon):
- bullet item
plain text without any colon
: leading colon fails
trailing colon:
bareword
whitespace before colon :

---

## Multi-line block: `\n{2,}((\s*[^\n-].*?[^:\s])\s*:\n((?:-\s+.+(?:\n|$))+))\n{2,}`

### Block A — standard title + bullets

Important Feature:
- implement login
- add tests
- review PR

Some text between blocks.

### Block B — another block to test multi-match

Bug Fixes:
- fix crash on startup
- patch memory leak
- update dependencies

More text.

### Block C — indented title

   Indented Title:
- item one
- item two

End of blocks.

---

## Mixed content (both patterns should fire)

Single-line note: this has a colon
This line has: a colon too

- a bullet (no colon match)

Project Status:
- design complete
- code review pending

Final note: done

---

## Edge cases for block regex

### Single bullet — should still match

Minimal:
- just one item

### Two bullets — should match

Standard:
- first
- second

### No trailing blank line before EOF — should NOT match (needs `\n{2,}` after)

No Gap After:
- this one
- won't match
