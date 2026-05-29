# Regex Decoration — Test File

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
