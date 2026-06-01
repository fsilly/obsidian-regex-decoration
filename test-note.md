=== Regex Decoration Test File ===

=== TODO pattern ===

TODO 2025-05-29 Alice_42

TODO 25-05-29 Alice_42
TODO 2025/05/29 Alice_42
TODO 2025-05-29 alice_42
T0DO 2025-05-29 Alice_42
TODO 2025-05-29 Al
NOTE 2025-13-29 Alice_42
TODO 2025-05-29 Alice 42

---

=== Colon pattern ===

Status: active
Note: this is a note
Header: some value
Assignee: Alice
Due: 2025-06-01
Priority: high
Labels: bug, feature
Estimate: 3d
URL: https://example.com

- bullet item
plain text without any colon
: leading colon fails
trailing colon:
bareword
whitespace before colon :

---

=== Multi-line block ===

Important Feature:
- implement login
- add tests
- review PR

Some text between blocks.

Bug Fixes:
- fix crash on startup
- patch memory leak
- update dependencies

More text.

   Indented Title:
- item one
- item two

End of blocks.

---

=== Mixed content ===

Single-line note: this has a colon
This line has: a colon too
- a bullet (no colon match)

Project Status:
- design complete
- code review pending

Final note: done

---

=== Edge cases ===

Minimal:
- just one item

Standard:
- first
- second

No Gap After:
- this one
- won't match
